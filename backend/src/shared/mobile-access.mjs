import { createHash, randomBytes } from "node:crypto";
const hash = (value) => createHash("sha256").update(value).digest("hex");
const fail = (message, status = 400) =>
  Object.assign(Error(message), { status });
const idValid = (value) =>
  typeof value === "string" && /^[a-f0-9]{32}$/.test(value);
const secretValid = (value) =>
  typeof value === "string" && /^[a-f0-9]{64}$/.test(value);
export const MOBILE_SCHEMA = `
CREATE TABLE IF NOT EXISTS agentibe_mobile_authorizations(
 id TEXT PRIMARY KEY,secret_hash TEXT NOT NULL,code_hash TEXT UNIQUE NOT NULL,
 role TEXT NOT NULL CHECK(role IN ('buyer','supplier')),expires_at TIMESTAMPTZ NOT NULL,
 user_id TEXT REFERENCES agentibe_users(id),session_hash TEXT);
CREATE INDEX IF NOT EXISTS agentibe_mobile_authorizations_expiry ON agentibe_mobile_authorizations(expires_at);
`;
export class SharedMobileAccess {
  constructor({ store, buyers, suppliers }) {
    Object.assign(this, { store, buyers, suppliers });
  }
  async migrate() {
    await this.buyers.migrate();
    await this.store.transaction(async (client) => {
      await client.query(
        "SELECT pg_advisory_xact_lock(hashtext('agentibe-mobile-schema-v1'))",
      );
      await client.query(MOBILE_SCHEMA);
    });
  }
  accountStore(role) {
    if (!["buyer", "supplier"].includes(role))
      throw fail("Choose Buyer Bot or Seller Bot.");
    return role === "buyer" ? this.buyers : this.suppliers;
  }
  async start(role, address = "local") {
    this.accountStore(role);
    const result = await this.store.pool.query(
      `INSERT INTO agentibe_auth_limits(id,count,until_at) VALUES($1,1,clock_timestamp()+interval '1 minute') ON CONFLICT(id) DO UPDATE SET count=CASE WHEN agentibe_auth_limits.until_at<=clock_timestamp() THEN 1 ELSE LEAST(agentibe_auth_limits.count+1,1000000) END,until_at=CASE WHEN agentibe_auth_limits.until_at<=clock_timestamp() THEN clock_timestamp()+interval '1 minute' ELSE agentibe_auth_limits.until_at END RETURNING count`,
      [hash("device-start:" + String(address))],
    );
    if (result.rows[0].count > 10)
      throw fail("Too many device sign-in requests. Wait a minute.", 429);
    const id = randomBytes(16).toString("hex"),
      secret = randomBytes(32).toString("hex"),
      code = randomBytes(16).toString("hex");
    const { rows } = await this.store.pool.query(
      "INSERT INTO agentibe_mobile_authorizations(id,secret_hash,code_hash,role,expires_at) VALUES($1,$2,$3,$4,clock_timestamp()+interval '5 minutes') RETURNING expires_at",
      [id, hash(secret), hash(code), role],
    );
    return {
      id,
      secret,
      code,
      role,
      expiresAt: rows[0].expires_at.toISOString(),
    };
  }
  async inspect(code) {
    if (!idValid(code))
      throw fail("Device request expired. Start again in the app.", 404);
    const row = (
      await this.store.pool.query(
        "SELECT role,user_id,expires_at FROM agentibe_mobile_authorizations WHERE code_hash=$1 AND expires_at>clock_timestamp()",
        [hash(code)],
      )
    ).rows[0];
    if (!row)
      throw fail("Device request expired. Start again in the app.", 404);
    return {
      role: row.role,
      approved: !!row.user_id,
      expiresAt: row.expires_at.toISOString(),
    };
  }
  async approve(code, role, session) {
    const auth = this.accountStore(role);
    if (!idValid(code) || !secretValid(session))
      throw fail("Sign in to approve this device.", 401);
    return this.store.transaction(async (client) => {
      const initial = (
        await client.query(
          "SELECT * FROM agentibe_mobile_authorizations WHERE code_hash=$1 AND expires_at>clock_timestamp()",
          [hash(code)],
        )
      ).rows[0];
      if (!initial)
        throw fail("Device request expired. Start again in the app.", 404);
      if (initial.role !== role)
        throw fail("Account role does not match this app.", 403);
      if (initial.user_id)
        throw fail("This device request was already approved.", 409);
      const current = (
        await client.query(
          "SELECT u.* FROM agentibe_users u JOIN agentibe_sessions s ON s.user_id=u.id WHERE s.token_hash=$1 AND u.role=$2 AND s.expires_at>clock_timestamp()",
          [hash(session), role],
        )
      ).rows[0];
      if (!current) throw fail("Sign in to approve this device.", 401);
      const user = await auth.user(current.id, { client, lock: true });
      const row=(await client.query('SELECT * FROM agentibe_mobile_authorizations WHERE code_hash=$1 AND expires_at>clock_timestamp() FOR UPDATE',[hash(code)])).rows[0];
      if(!row||row.id!==initial.id||row.role!==role)throw fail('Device request changed. Start again.',401);
      if(row.user_id)throw fail('This device request was already approved.',409);
      const active = await client.query(
        "SELECT 1 FROM agentibe_sessions WHERE token_hash=$1 AND user_id=$2 AND expires_at>clock_timestamp()",
        [hash(session), user?.id],
      );
      if (!user || !active.rowCount)
        throw fail("Sign in to approve this device.", 401);
      await client.query(
        "UPDATE agentibe_mobile_authorizations SET user_id=$2,session_hash=$3 WHERE id=$1",
        [row.id, user.id, hash(session)],
      );
      return { approved: true };
    });
  }
  async cancel({ id, secret, role }) {
    this.accountStore(role);
    if (!idValid(id) || !secretValid(secret))
      throw fail("Invalid device request.");
    await this.store.pool.query(
      "DELETE FROM agentibe_mobile_authorizations WHERE id=$1 AND secret_hash=$2 AND role=$3",
      [id, hash(secret), role],
    );
    return { cancelled: true };
  }
  async exchange({ id, secret, role }) {
    const auth = this.accountStore(role);
    if (!idValid(id) || !secretValid(secret))
      throw fail("Invalid device exchange.", 401);
    return this.store.transaction(async (client) => {
      const initial = (
        await client.query(
          "SELECT * FROM agentibe_mobile_authorizations WHERE id=$1 AND secret_hash=$2 AND role=$3 AND expires_at>clock_timestamp()",
          [id, hash(secret), role],
        )
      ).rows[0];
      if (!initial) throw fail("Device sign-in expired or already used.", 401);
      if (!initial.user_id) return { pending: true };
      // Match security-change lock order: user before device authorization.
      const user = await auth.user(initial.user_id, { client, lock: true });
      const row=(await client.query('SELECT * FROM agentibe_mobile_authorizations WHERE id=$1 AND secret_hash=$2 AND role=$3 AND expires_at>clock_timestamp() FOR UPDATE',[id,hash(secret),role])).rows[0];
      if(!row||row.user_id!==initial.user_id)throw fail('Device sign-in changed. Start again.',401);
      const active = await client.query(
        "SELECT 1 FROM agentibe_sessions WHERE token_hash=$1 AND user_id=$2 AND expires_at>clock_timestamp()",
        [row.session_hash, row.user_id],
      );
      if (!user || !active.rowCount)
        throw fail("The approving session ended. Start again in the app.", 401);
      const account = await auth.issueLocked(user, client, {sourceSessionHash:row.session_hash});
      await client.query(
        "DELETE FROM agentibe_mobile_authorizations WHERE id=$1",
        [row.id],
      );
      return account;
    });
  }
}
