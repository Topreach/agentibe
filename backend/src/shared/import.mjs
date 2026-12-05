import { verifyBackup } from "../../../scripts/data-backup.mjs";
import { DatabaseSync } from "node:sqlite";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { createHash } from "node:crypto";
const databases = new Set([
  "supplier-auth.sqlite",
  "buyer-accounts.sqlite",
  "supplier-dashboard.sqlite",
  "supplier-onboarding.sqlite",
  "commerce.sqlite",
  "admin-auth.sqlite",
  "admin-operations.sqlite",
  "admin-settings.sqlite",
]);
const accountKinds = {
  accounts: "account",
  orders: "order",
  events: "event",
  reviews: "review",
  cases: "case",
  ledger: "ledger",
  audit: "audit",
  commissionPayments: "commission_payment",
  commissionInvoices: "commission_invoice",
};
const stable = (value) =>
  Array.isArray(value)
    ? value.map(stable)
    : value && typeof value === "object" && !ArrayBuffer.isView(value)
      ? Object.fromEntries(
          Object.keys(value)
            .sort()
            .map((k) => [k, stable(value[k])]),
        )
      : typeof value === "bigint"
        ? value <= BigInt(Number.MAX_SAFE_INTEGER) &&
          value >= BigInt(Number.MIN_SAFE_INTEGER)
          ? Number(value)
          : { $bigint: String(value) }
        : ArrayBuffer.isView(value)
          ? {
              $binary: Buffer.from(
                value.buffer,
                value.byteOffset,
                value.byteLength,
              ).toString("base64"),
            }
          : value;
const hash = (value) =>
  createHash("sha256")
    .update(JSON.stringify(stable(value)))
    .digest("hex");
const safeId = (value) =>
  typeof value === "string" && /^[-a-zA-Z0-9_:.]{1,160}$/.test(value)
    ? value
    : hash(String(value));
export async function importSharedSnapshot(
  store,
  directory,
  { batchSize = 250 } = {},
) {
  if (!Number.isInteger(batchSize) || batchSize < 1 || batchSize > 1000)
    throw Error("Invalid migration batch size.");
  const manifest = await verifyBackup(directory),
    migrationId = hash(manifest),
    counts = {},
    skipped = [];
  let batch = [];
  const flush = async () => {
    if (!batch.length) return;
    const current = batch;
    batch = [];
    await store.transaction(async (client) => {
      for (const item of current) {
        const result = await client.query(
          "INSERT INTO agentibe_shared_documents(domain,tenant_id,id,data) VALUES($1,$2,$3,$4::jsonb) ON CONFLICT(domain,tenant_id,id) DO UPDATE SET id=excluded.id WHERE agentibe_shared_documents.data=excluded.data RETURNING id",
          [
            item.domain,
            item.tenant,
            item.id,
            JSON.stringify(stable(item.data)),
          ],
        );
        if (!result.rows.length)
          throw Error(
            "Migration conflicts with existing shared data. No record was overwritten.",
          );
      }
    });
  };
  const add = async (domain, tenant, id, data) => {
    counts[domain] = (counts[domain] || 0) + 1;
    batch.push({ domain, tenant: safeId(tenant), id: safeId(id), data });
    if (batch.length >= batchSize) await flush();
  };
  for (const entry of manifest.files) {
    if (databases.has(entry.path) && entry.database) {
      const db = new DatabaseSync(join(directory, entry.path), {
        readOnly: true,
      });
      try {
        const tables = db
          .prepare(
            "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'",
          )
          .all();
        for (const { name } of tables) {
          if (!/^[a-z][a-z0-9_]{0,62}$/.test(name))
            throw Error("Unsupported source table name.");
          const statement = db.prepare(
            'SELECT rowid AS __migration_rowid,* FROM "' + name + '"',
          );
          statement.setReadBigInts(true);
          for (const row of statement.iterate()) {
            const identity = row.id ?? row.token_hash ?? row.__migration_rowid,
              tenant =
                row.account_id ??
                row.supplier_account_id ??
                row.buyer_id ??
                row.user_id ??
                (name.endsWith("_users") ? row.id : "system");
            delete row.__migration_rowid;
            await add(
              "legacy." + entry.path.replace(".sqlite", "") + "." + name,
              tenant,
              String(identity),
              { sourceSchema: "sqlite-row/1", row },
            );
          }
        }
      } finally {
        db.close();
      }
    } else if (entry.path === "supplier-accounts.json") {
      const state = JSON.parse(
        await readFile(join(directory, entry.path), "utf8"),
      );
      if (state.version !== 1)
        throw Error("Unsupported legacy account snapshot.");
      for (const [field, kind] of Object.entries(accountKinds)) {
        for (const [key, row] of Object.entries(state[field] || {})) {
          const id = row.id ?? row.key ?? key,
            tenant =
              row.supplierAccountId ??
              row.accountId ??
              (field === "accounts"
                ? key
                : field === "events"
                  ? key.split(":")[0]
                  : "system");
          await add("legacy.accounts." + kind, tenant, String(id), {
            sourceSchema: "account-record/1",
            row,
          });
        }
      }
    } else
      skipped.push(
        entry.path.endsWith(".key")
          ? "key_material_not_imported"
          : "unmapped_source_not_imported",
      );
  }
  await flush();
  await store.pool.query(
    "INSERT INTO agentibe_shared_documents(domain,tenant_id,id,data) VALUES($1,$2,$3,$4::jsonb) ON CONFLICT DO NOTHING",
    [
      "migration",
      "system",
      migrationId,
      JSON.stringify({
        status: "import_verified",
        counts,
        skipped,
        sourceFormat: manifest.method,
        runtimeCutover: false,
      }),
    ],
  );
  return { migrationId, counts, skipped, runtimeCutover: false };
}
