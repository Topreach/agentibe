import { Pool } from "pg";
import { createHash } from "node:crypto";
const failure = (message, status = 409) =>
  Object.assign(Error(message), { status });
const identifier = (value) => {
  if (typeof value !== "string" || !/^[-a-zA-Z0-9_:.]{1,160}$/.test(value))
    throw failure("Invalid shared-state identifier.", 400);
  return value;
};
const bounded = (value, max) => {
  let text;
  try {
    text = JSON.stringify(value, (_key, item) =>
      item && typeof item === "object" && !Array.isArray(item)
        ? Object.fromEntries(
            Object.entries(item).sort(([a], [b]) => a.localeCompare(b)),
          )
        : item,
    );
  } catch {
    throw failure("Invalid shared-state JSON payload.", 400);
  }
  if (typeof text !== "string" || Buffer.byteLength(text) > max)
    throw failure("Shared-state payload exceeds its limit.", 413);
  return text;
};
const integer = (value, min, max) => {
  if (!Number.isInteger(value) || value < min || value > max)
    throw failure("Invalid shared-state limit.", 400);
  return value;
};
export const SHARED_SCHEMA = `
 CREATE TABLE IF NOT EXISTS agentibe_shared_documents(
  sequence BIGSERIAL UNIQUE, domain TEXT NOT NULL,tenant_id TEXT NOT NULL,id TEXT NOT NULL,
  revision BIGINT NOT NULL DEFAULT 1,data JSONB NOT NULL,updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY(domain,tenant_id,id));
 CREATE INDEX IF NOT EXISTS agentibe_shared_documents_page ON agentibe_shared_documents(domain,tenant_id,sequence DESC);
 CREATE TABLE IF NOT EXISTS agentibe_shared_jobs(
  sequence BIGSERIAL UNIQUE,id UUID PRIMARY KEY DEFAULT gen_random_uuid(),tenant_id TEXT NOT NULL,queue TEXT NOT NULL,
  request_id TEXT NOT NULL,fingerprint TEXT NOT NULL,payload JSONB NOT NULL,state TEXT NOT NULL DEFAULT 'queued',
  attempts INTEGER NOT NULL DEFAULT 0,max_attempts INTEGER NOT NULL,ready_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  lease_owner TEXT,lease_token UUID,lease_until TIMESTAMPTZ,result JSONB,error_code TEXT,
  UNIQUE(tenant_id,queue,request_id),CHECK(state IN ('queued','running','completed','dead')));
 CREATE INDEX IF NOT EXISTS agentibe_shared_jobs_expired ON agentibe_shared_jobs(queue,lease_until,sequence) WHERE state='running';
 CREATE INDEX IF NOT EXISTS agentibe_shared_jobs_due ON agentibe_shared_jobs(queue,ready_at,sequence) WHERE state IN ('queued','running');
`;
export class SharedPostgres {
  constructor({
    connectionString,
    max = 10,
    ssl,
    applicationName = "agentibe-shared",
  } = {}) {
    let url;
    try {
      url = new URL(connectionString);
    } catch {
      throw failure("Invalid PostgreSQL configuration.", 400);
    }
    if (!["postgres:", "postgresql:"].includes(url.protocol))
      throw failure("PostgreSQL connection required.", 400);
    const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
    if (!local && ssl?.rejectUnauthorized !== true)
      throw failure("Verified TLS is required for remote PostgreSQL.", 400);
    // URL ssl parameters must not override the explicit TLS policy.
    for (const key of ["sslmode", "sslcert", "sslkey", "sslrootcert"])
      url.searchParams.delete(key);
    this.pool = new Pool({
      connectionString: url.href,
      max: integer(max, 1, 100),
      ssl: local ? (ssl ?? false) : ssl,
      application_name: applicationName,
      connectionTimeoutMillis: 3000,
      idleTimeoutMillis: 10000,
      statement_timeout: 10000,
      query_timeout: 12000,
    });
    this.pool.on("error", () => {});
  }
  async close() {
    await this.pool.end();
  }
  async transaction(fn) {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const result = await fn(client);
      await client.query("COMMIT");
      return result;
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {});
      throw error;
    } finally {
      client.release();
    }
  }
  async migrate() {
    return this.transaction(async (client) => {
      await client.query(
        "SELECT pg_advisory_xact_lock(hashtext('agentibe-shared-schema-v1'))",
      );
      await client.query(SHARED_SCHEMA);
    });
  }
  async health() {
    const { rows } = await this.pool.query(
      "SELECT pg_is_in_recovery() AS standby,current_setting('transaction_read_only') AS read_only",
    );
    return {
      connected: true,
      writable: rows[0].standby === false && rows[0].read_only === "off",
    };
  }
  async get(domain, tenantId, id) {
    const { rows } = await this.pool.query(
      "SELECT id,revision,data FROM agentibe_shared_documents WHERE domain=$1 AND tenant_id=$2 AND id=$3",
      [identifier(domain), identifier(tenantId), identifier(id)],
    );
    return rows[0] || null;
  }
  async put(
    domain,
    tenantId,
    id,
    data,
    { revision = "0", client = this.pool } = {},
  ) {
    identifier(domain);
    identifier(tenantId);
    identifier(id);
    if (!/^\d{1,18}$/.test(String(revision)))
      throw failure("Invalid document revision.", 400);
    const json = bounded(data, 262144);
    const result =
      String(revision) === "0"
        ? await client.query(
            "INSERT INTO agentibe_shared_documents(domain,tenant_id,id,data) VALUES($1,$2,$3,$4::jsonb) ON CONFLICT DO NOTHING RETURNING id,revision,data",
            [domain, tenantId, id, json],
          )
        : await client.query(
            "UPDATE agentibe_shared_documents SET data=$4::jsonb,revision=revision+1,updated_at=clock_timestamp() WHERE domain=$1 AND tenant_id=$2 AND id=$3 AND revision=$5 RETURNING id,revision,data",
            [domain, tenantId, id, json, String(revision)],
          );
    if (!result.rows.length)
      throw failure("Shared record changed. Reload before saving.");
    return result.rows[0];
  }
  async page(domain, tenantId, { cursor = null, limit = 25 } = {}) {
    identifier(domain);
    identifier(tenantId);
    integer(limit, 1, 100);
    if (
      cursor !== null &&
      (!/^[1-9]\d{0,18}$/.test(cursor) || BigInt(cursor) > 9223372036854775807n)
    )
      throw failure("Invalid shared-state cursor.", 400);
    const { rows } = await this.pool.query(
      "SELECT sequence,id,revision,data FROM agentibe_shared_documents WHERE domain=$1 AND tenant_id=$2 AND ($3::bigint IS NULL OR sequence<$3::bigint) ORDER BY sequence DESC LIMIT $4",
      [domain, tenantId, cursor, limit + 1],
    );
    const items = rows.slice(0, limit);
    return {
      items,
      page: {
        hasMore: rows.length > limit,
        nextCursor: rows.length > limit ? items.at(-1).sequence : null,
      },
    };
  }
  async enqueue(
    tenantId,
    queue,
    requestId,
    payload,
    { maxAttempts = 5, client } = {},
  ) {
    identifier(tenantId);
    identifier(queue);
    identifier(requestId);
    integer(maxAttempts, 1, 20);
    const json = bounded(payload, 65536),
      fingerprint = createHash("sha256")
        .update(json + ":" + maxAttempts)
        .digest("hex");
    const write = async (c) => {
      const inserted = await c.query(
        "INSERT INTO agentibe_shared_jobs(tenant_id,queue,request_id,fingerprint,payload,max_attempts) VALUES($1,$2,$3,$4,$5::jsonb,$6) ON CONFLICT DO NOTHING RETURNING id,state",
        [tenantId, queue, requestId, fingerprint, json, maxAttempts],
      );
      if (inserted.rows.length) return inserted.rows[0];
      const { rows } = await c.query(
        "SELECT id,state,fingerprint FROM agentibe_shared_jobs WHERE tenant_id=$1 AND queue=$2 AND request_id=$3",
        [tenantId, queue, requestId],
      );
      if (rows[0]?.fingerprint !== fingerprint)
        throw failure(
          "Job request identifier conflicts with an earlier request.",
        );
      return { id: rows[0].id, state: rows[0].state };
    };
    return client ? write(client) : this.transaction(write);
  }
  async claim(worker, queues, { limit = 4, leaseMs = 30000 } = {}) {
    identifier(worker);
    integer(limit, 1, 100);
    integer(leaseMs, 100, 300000);
    if (!Array.isArray(queues) || !queues.length || queues.length > 20)
      throw failure("Choose worker queues.", 400);
    queues.forEach(identifier);
    return this.transaction(async (c) => {
      await c.query(
        `WITH expired AS (SELECT id FROM agentibe_shared_jobs WHERE queue=ANY($1::text[]) AND state='running' AND lease_until<clock_timestamp() AND attempts>=max_attempts ORDER BY lease_until,sequence FOR UPDATE SKIP LOCKED LIMIT $2) UPDATE agentibe_shared_jobs j SET state='dead',error_code='lease_exhausted',lease_owner=NULL,lease_token=NULL,lease_until=NULL FROM expired WHERE j.id=expired.id`,
        [queues, limit],
      );
      const { rows } = await c.query(
        `WITH due AS (SELECT id FROM agentibe_shared_jobs WHERE queue=ANY($1::text[]) AND ready_at<=clock_timestamp() AND attempts<max_attempts AND (state='queued' OR (state='running' AND lease_until<clock_timestamp())) ORDER BY ready_at,sequence FOR UPDATE SKIP LOCKED LIMIT $2) UPDATE agentibe_shared_jobs j SET state='running',attempts=j.attempts+1,lease_owner=$3,lease_token=gen_random_uuid(),lease_until=clock_timestamp()+($4::integer*interval '1 millisecond') FROM due WHERE j.id=due.id RETURNING j.id,j.tenant_id,j.queue,j.request_id,j.payload,j.lease_token,j.attempts`,
        [queues, limit, worker, leaseMs],
      );
      return rows;
    });
  }
  async acknowledge(id, token, result = {}) {
    const { rowCount } = await this.pool.query(
      "UPDATE agentibe_shared_jobs SET state='completed',result=$3::jsonb,lease_until=NULL,lease_owner=NULL WHERE id=$1 AND lease_token=$2 AND state='running' AND lease_until>clock_timestamp()",
      [id, token, bounded(result, 8192)],
    );
    return rowCount === 1;
  }
  // The callback may only write through this transaction client. External calls
  // belong outside this transaction and need their own provider idempotency key.
  async completeTransaction(id, token, operation) {
    if (typeof operation !== "function")
      throw failure("Job operation required.", 400);
    return this.transaction(async (client) => {
      const locked = await client.query(
        "SELECT id,tenant_id,queue,request_id,payload FROM agentibe_shared_jobs WHERE id=$1 AND lease_token=$2 AND state='running' AND lease_until>clock_timestamp() FOR UPDATE",
        [id, token],
      );
      if (!locked.rows.length) return false;
      const result = bounded(
        (await operation(client, locked.rows[0])) ?? {},
        8192,
      );
      const completed = await client.query(
        "UPDATE agentibe_shared_jobs SET state='completed',result=$3::jsonb,lease_until=NULL,lease_owner=NULL,lease_token=NULL WHERE id=$1 AND lease_token=$2 AND state='running' AND lease_until>clock_timestamp()",
        [id, token, result],
      );
      // Expiry during the callback rolls back its writes as well as completion.
      if (completed.rowCount !== 1)
        throw failure("Job lease expired during transaction.");
      return true;
    });
  }
  async heartbeat(id, token, leaseMs) {
    integer(leaseMs, 100, 300000);
    const { rowCount } = await this.pool.query(
      "UPDATE agentibe_shared_jobs SET lease_until=clock_timestamp()+($3::integer*interval '1 millisecond') WHERE id=$1 AND lease_token=$2 AND state='running' AND lease_until>clock_timestamp()",
      [id, token, leaseMs],
    );
    return rowCount === 1;
  }
  async retry(id, token, code = "worker_failed", delayMs = 1000) {
    identifier(code);
    integer(delayMs, 0, 3600000);
    const { rowCount } = await this.pool.query(
      "UPDATE agentibe_shared_jobs SET state=CASE WHEN attempts>=max_attempts THEN 'dead' ELSE 'queued' END,error_code=$3,ready_at=clock_timestamp()+($4::integer*interval '1 millisecond'),lease_until=NULL,lease_owner=NULL,lease_token=NULL WHERE id=$1 AND lease_token=$2 AND state='running' AND lease_until>clock_timestamp()",
      [id, token, code, delayMs],
    );
    return rowCount === 1;
  }
}
