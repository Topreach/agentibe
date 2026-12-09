import {
  createCipheriv,
  createDecipheriv,
  randomBytes,
  randomUUID,
} from "node:crypto";
const fail = (message, status = 400) =>
  Object.assign(Error(message), { status });
const identity = (value) => {
  if (typeof value !== "string" || !/^[-a-zA-Z0-9_:.]{1,160}$/.test(value))
    throw fail("Invalid credential identity.");
  return value;
};
const versionOf = (value) => {
  if (
    value !== null &&
    (typeof value !== "string" ||
      !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(
        value,
      ))
  )
    throw fail("Invalid credential revision.");
  return value;
};
const kidOf = (value) => {
  if (typeof value !== "string" || !/^[-a-zA-Z0-9_]{1,40}$/.test(value))
    throw fail("Invalid credential key version.");
  return value;
};
export const CREDENTIAL_SCHEMA = `
CREATE TABLE IF NOT EXISTS agentibe_supplier_credentials(
 supplier_id TEXT NOT NULL,website_id TEXT NOT NULL,version UUID NOT NULL,kid TEXT,
 iv BYTEA NOT NULL,tag BYTEA NOT NULL,cipher BYTEA NOT NULL,
 updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),rewrapped_at TIMESTAMPTZ,
 PRIMARY KEY(supplier_id,website_id),
 CHECK((kid IS NULL AND octet_length(iv)=0 AND octet_length(tag)=0 AND octet_length(cipher)=0) OR (kid IS NOT NULL AND octet_length(iv)=12 AND octet_length(tag)=16 AND octet_length(cipher)>0)));
CREATE INDEX IF NOT EXISTS agentibe_supplier_credentials_rotation ON agentibe_supplier_credentials(kid,supplier_id,website_id) WHERE kid IS NOT NULL;
`;
export async function migrateSharedCredentials(store) {
  await store.migrate();
  return store.transaction(async (client) => {
    await client.query(
      "SELECT pg_advisory_xact_lock(hashtext('agentibe-credentials-schema-v1'))",
    );
    await client.query(CREDENTIAL_SCHEMA);
  });
}
export class SharedCredentials {
  constructor({ store, keyRing }) {
    if (!store || !keyRing || !keyRing.keys)
      throw fail("An explicit credential key ring is required.");
    this.store = store;
    this.current = kidOf(keyRing.current);
    this.keys = new Map();
    for (const [kid, key] of Object.entries(keyRing.keys)) {
      kidOf(kid);
      if (!Buffer.isBuffer(key) || key.length !== 32)
        throw fail("Credential encryption keys must contain 32 bytes.");
      this.keys.set(kid, Buffer.from(key));
    }
    if (!this.keys.has(this.current))
      throw fail("Current credential key is unavailable.");
  }
  async migrate() {
    return migrateSharedCredentials(this.store);
  }
  authorize(supplierId, actor, { read = false, admin = false } = {}) {
    identity(supplierId);
    if (admin) {
      if (actor?.role !== "admin" || !actor.id)
        throw fail("Administrator permission required.", 403);
      return;
    }
    if (
      !actor?.id ||
      actor.accountId !== supplierId ||
      !(read ? ["integration"] : ["supplier", "integration"]).includes(
        actor.role,
      )
    )
      throw fail("Supplier credential access denied.", 403);
  }
  aad(row) {
    return Buffer.from(
      JSON.stringify([
        "agentibe-credential/1",
        row.supplier_id,
        row.website_id,
        row.kid,
        row.version,
      ]),
    );
  }
  encrypt(secret, row) {
    const iv = randomBytes(12),
      cipher = createCipheriv("aes-256-gcm", this.keys.get(row.kid), iv);
    cipher.setAAD(this.aad(row));
    const bytes = Buffer.concat([
      cipher.update(secret, "utf8"),
      cipher.final(),
    ]);
    return { iv, tag: cipher.getAuthTag(), cipher: bytes };
  }
  decrypt(row) {
    try {
      const key = this.keys.get(row.kid);
      if (!key) throw Error();
      const decipher = createDecipheriv("aes-256-gcm", key, row.iv);
      decipher.setAAD(this.aad(row));
      decipher.setAuthTag(row.tag);
      return Buffer.concat([
        decipher.update(row.cipher),
        decipher.final(),
      ]).toString("utf8");
    } catch {
      throw fail(
        "Credential is unavailable. Check the configured encryption key ring.",
        503,
      );
    }
  }
  metadata(row) {
    return row
      ? {
          stored: row.kid !== null,
          version: row.version,
          updatedAt: row.updated_at.toISOString(),
        }
      : { stored: false, version: null, updatedAt: null };
  }
  async save(
    supplierId,
    websiteId,
    secret,
    actor,
    { expectedVersion = null, client = this.store.pool } = {},
  ) {
    this.authorize(supplierId, actor);
    identity(websiteId);
    versionOf(expectedVersion);
    if(client===this.store.pool)return this.store.transaction(client=>this.save(supplierId,websiteId,secret,actor,{expectedVersion,client}));
    await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',['supplier-access:'+supplierId]);
    if((await client.query("SELECT 1 FROM agentibe_shared_documents WHERE domain='supplier_lifecycle' AND tenant_id=$1 AND data->>'status' IN('closed','blocked')",[supplierId])).rowCount)throw fail('Supplier account is restricted.',403);
    if (typeof secret !== "string" || !/^[\x21-\x7e]{16,4096}$/.test(secret))
      throw fail(
        "Use a dedicated search-only credential of 16–4,096 printable characters.",
      );
    const row = {
        supplier_id: supplierId,
        website_id: websiteId,
        version: randomUUID(),
        kid: this.current,
      },
      sealed = this.encrypt(secret, row);
    const result =
      expectedVersion === null
        ? await client.query(
            "INSERT INTO agentibe_supplier_credentials(supplier_id,website_id,version,kid,iv,tag,cipher) VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT DO NOTHING RETURNING version,kid,updated_at",
            [
              supplierId,
              websiteId,
              row.version,
              row.kid,
              sealed.iv,
              sealed.tag,
              sealed.cipher,
            ],
          )
        : await client.query(
            "UPDATE agentibe_supplier_credentials SET version=$3,kid=$4,iv=$5,tag=$6,cipher=$7,updated_at=clock_timestamp(),rewrapped_at=NULL WHERE supplier_id=$1 AND website_id=$2 AND version=$8 RETURNING version,kid,updated_at",
            [
              supplierId,
              websiteId,
              row.version,
              row.kid,
              sealed.iv,
              sealed.tag,
              sealed.cipher,
              expectedVersion,
            ],
          );
    if (!result.rowCount)
      throw fail("Credential changed. Reload before saving.", 409);
    return this.metadata(result.rows[0]);
  }
  async meta(supplierId, websiteId, actor, {client=this.store.pool}={}) {
    this.authorize(supplierId, actor);
    identity(websiteId);
    const row = (
      await client.query(
        "SELECT version,kid,updated_at FROM agentibe_supplier_credentials WHERE supplier_id=$1 AND website_id=$2",
        [supplierId, websiteId],
      )
    ).rows[0];
    return this.metadata(row);
  }
  async read(supplierId, websiteId, actor, { expectedVersion = null } = {}) {
    this.authorize(supplierId, actor, { read: true });
    identity(websiteId);
    const row = (
      await this.store.pool.query(
        "SELECT * FROM agentibe_supplier_credentials WHERE supplier_id=$1 AND website_id=$2",
        [supplierId, websiteId],
      )
    ).rows[0];
    versionOf(expectedVersion);
    if (expectedVersion !== null && row?.version !== expectedVersion)
      throw fail(
        "Credential version changed. Recheck the website connection.",
        409,
      );
    return row?.kid ? this.decrypt(row) : null;
  }
  async revoke(supplierId, websiteId, actor, { expectedVersion = null, client = this.store.pool } = {}) {
    this.authorize(supplierId, actor);
    identity(websiteId);
    versionOf(expectedVersion);
    const version = randomUUID();
    const result =
      expectedVersion === null
        ? await client.query(
            "INSERT INTO agentibe_supplier_credentials(supplier_id,website_id,version,kid,iv,tag,cipher) VALUES($1,$2,$3,NULL,''::bytea,''::bytea,''::bytea) ON CONFLICT DO NOTHING RETURNING version,kid,updated_at",
            [supplierId, websiteId, version],
          )
        : await client.query(
            "UPDATE agentibe_supplier_credentials SET version=$3,kid=NULL,iv=''::bytea,tag=''::bytea,cipher=''::bytea,updated_at=clock_timestamp(),rewrapped_at=NULL WHERE supplier_id=$1 AND website_id=$2 AND version=$4 RETURNING version,kid,updated_at",
            [supplierId, websiteId, version, expectedVersion],
          );
    if (!result.rowCount)
      throw fail("Credential changed. Reload before revoking it.", 409);
    return this.metadata(result.rows[0]);
  }
  async rewrap(fromKid, { limit = 25 } = {}, actor) {
    this.authorize("system", actor, { admin: true });
    kidOf(fromKid);
    if (
      fromKid === this.current ||
      !this.keys.has(fromKid) ||
      !Number.isInteger(limit) ||
      limit < 1 ||
      limit > 100
    )
      throw fail(
        "Choose an available previous key and a bounded rotation batch.",
      );
    return this.store.transaction(async (client) => {
      const rows = (
        await client.query(
          "SELECT * FROM agentibe_supplier_credentials WHERE kid=$1 ORDER BY supplier_id,website_id FOR UPDATE SKIP LOCKED LIMIT $2",
          [fromKid, limit],
        )
      ).rows;
      for (const row of rows) {
        const secret = this.decrypt(row),
          updated = { ...row, kid: this.current },
          sealed = this.encrypt(secret, updated);
        await client.query(
          "UPDATE agentibe_supplier_credentials SET kid=$3,iv=$4,tag=$5,cipher=$6,rewrapped_at=clock_timestamp() WHERE supplier_id=$1 AND website_id=$2",
          [
            row.supplier_id,
            row.website_id,
            this.current,
            sealed.iv,
            sealed.tag,
            sealed.cipher,
          ],
        );
      }
      return { processed: rows.length };
    });
  }
}
