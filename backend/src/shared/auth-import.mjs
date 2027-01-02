import { verifyBackup } from "../../../scripts/data-backup.mjs";
import { DatabaseSync } from "node:sqlite";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { SharedAuth } from "./auth.mjs";

const conflict = () =>
  Error(
    "Account migration conflicts with existing data. No existing account was overwritten.",
  );
const json = (value) => JSON.stringify(value);
const timestamp = (value) => {
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number < 0 || number > 8640000000000000)
    throw Error("Invalid account snapshot timestamp.");
  return new Date(number).toISOString();
};
const text = (value, max = 254) => {
  if (typeof value !== "string" || !value || value.length > max)
    throw Error("Invalid account snapshot field.");
  return value;
};

// Offline verified sources only. No session, reset token or filesystem key is
// activated by this conversion; all users must sign in again after cutover.
export async function importSharedAuth(
  store,
  directory,
  { batchSize = 100 } = {},
) {
  if (!Number.isInteger(batchSize) || batchSize < 1 || batchSize > 500)
    throw Error("Invalid migration batch size.");
  const manifest = await verifyBackup(directory),
    migrationId = createHash("sha256").update(json(manifest)).digest("hex");
  await store.migrate();
  await new SharedAuth({ store, role: "buyer" }).migrate();
  const counts = { users: 0, history: 0, guests: 0, favourites: 0, recommendations: 0 };
  let batch = [];
  const flush = async () => {
    if (!batch.length) return;
    const current = batch;
    batch = [];
    await store
      .transaction(async (client) => {
        for (const item of current) {
          let result;
          if (item.kind === "user") {
            const u = item.data;
            result = await client.query(
              `INSERT INTO agentibe_users(id,role,email,salt,password_hash,google_sub,email_verified,draft_token,registration,created_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10) ON CONFLICT(id) DO UPDATE SET id=excluded.id WHERE (agentibe_users.role,agentibe_users.email,agentibe_users.salt,agentibe_users.password_hash,agentibe_users.google_sub,agentibe_users.email_verified,agentibe_users.draft_token,agentibe_users.registration,agentibe_users.created_at) IS NOT DISTINCT FROM (excluded.role,excluded.email,excluded.salt,excluded.password_hash,excluded.google_sub,excluded.email_verified,excluded.draft_token,excluded.registration,excluded.created_at) RETURNING id`,
              [
                u.id,
                u.role,
                u.email,
                u.salt,
                u.password_hash,
                u.google_sub,
                u.email_verified,
                u.draft_token,
                u.registration ? json(u.registration) : null,
                u.created_at,
              ],
            );
          } else if (item.kind === "recommendations") {
            const p=item.data;result=await client.query("INSERT INTO buyer_recommendation_preferences(buyer_id,enabled,data,revision,next_at,last_notice) VALUES($1,0,$2,1,0,0) ON CONFLICT(buyer_id) DO UPDATE SET buyer_id=excluded.buyer_id WHERE buyer_recommendation_preferences.data=excluded.data AND buyer_recommendation_preferences.enabled=0 RETURNING buyer_id",[p.buyer_id,p.data]);
          } else if (item.kind === "favourite") {
            const f=item.data;result=await client.query("INSERT INTO buyer_favourites(buyer_id,supplier_id,name,website,nickname) VALUES($1,$2,$3,$4,$5) ON CONFLICT(buyer_id,supplier_id) DO UPDATE SET buyer_id=excluded.buyer_id WHERE (buyer_favourites.name,buyer_favourites.website,buyer_favourites.nickname) IS NOT DISTINCT FROM (excluded.name,excluded.website,excluded.nickname) RETURNING buyer_id",[f.buyer_id,f.supplier_id,f.name,f.website,f.nickname]);
          } else if (item.kind === "history") {
            const h = item.data;
            result = await client.query(
              "INSERT INTO agentibe_buyer_history(id,user_id,request,created_at) VALUES($1,$2,$3::jsonb,$4) ON CONFLICT(id) DO UPDATE SET id=excluded.id WHERE (agentibe_buyer_history.user_id,agentibe_buyer_history.request,agentibe_buyer_history.created_at) IS NOT DISTINCT FROM (excluded.user_id,excluded.request,excluded.created_at) RETURNING id",
              [h.id, h.user_id, json(h.request), h.created_at],
            );
          } else {
            const g = item.data;
            result = await client.query(
              "INSERT INTO agentibe_buyer_guests(token_hash,request,claimed,created_at) VALUES($1,$2::jsonb,$3,$4) ON CONFLICT(token_hash) DO UPDATE SET token_hash=excluded.token_hash WHERE (agentibe_buyer_guests.request,agentibe_buyer_guests.claimed,agentibe_buyer_guests.created_at) IS NOT DISTINCT FROM (excluded.request,excluded.claimed,excluded.created_at) RETURNING token_hash",
              [g.token_hash, json(g.request), g.claimed, g.created_at],
            );
          }
          if (!result.rowCount) throw conflict();
        }
      })
      .catch((error) => {
        if (error.code === "23505") throw conflict();
        throw error;
      });
  };
  const add = async (kind, data) => {
    batch.push({ kind, data });
    if (batch.length >= batchSize) await flush();
  };
  for (const role of ["buyer", "supplier"]) {
    const filename =
      role === "buyer" ? "buyer-accounts.sqlite" : "supplier-auth.sqlite";
    if (
      !manifest.files.some((entry) => entry.path === filename && entry.database)
    )
      continue;
    const db = new DatabaseSync(join(directory, filename), { readOnly: true });
    try {
      const tables = new Set(
        db
          .prepare("SELECT name FROM sqlite_master WHERE type='table'")
          .all()
          .map((row) => row.name),
      );
      if (!tables.has(role + "_users"))
        throw Error("Expected account table is missing.");
      for (const row of db
        .prepare("SELECT * FROM " + role + "_users ORDER BY id")
        .iterate()) {
        const email = text(row.email);
        if (
          email !== email.trim().toLowerCase() ||
          !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
        )
          throw Error("Invalid account snapshot email.");
        if (
          typeof row.salt !== "string" ||
          typeof row.password_hash !== "string" ||
          (row.password_hash !== "" &&
            !/^[a-f0-9]{128}$/.test(row.password_hash)) ||
          (row.salt !== "" && !/^[a-f0-9]{32}$/.test(row.salt))
        )
          throw Error("Invalid password record in account snapshot.");
        let registration = null,
          verified = role === "buyer" ? !!row.email_verified : false;
        if(role==='buyer'&&tables.has('buyer_account_introductions')){
          const introduction=db.prepare('SELECT claim_json FROM buyer_account_introductions WHERE user_id=?').get(row.id);
          if(introduction)registration={accountReferral:JSON.parse(introduction.claim_json)};
        }
        if (role === "supplier") {
          if (!/^[a-f0-9]{64}$/.test(row.draft_token || ""))
            throw Error("Invalid supplier draft identity in snapshot.");
          const saved = tables.has("supplier_registration")
            ? db
                .prepare("SELECT * FROM supplier_registration WHERE user_id=?")
                .get(row.id)
            : null;
          if (saved)
            registration = {
              ...JSON.parse(saved.profile_json),
              termsVersion: saved.terms_version,
              termsAcceptedAt: timestamp(saved.accepted_at),
            };
          verified =
            tables.has("supplier_email_verifications") &&
            !!db
              .prepare(
                "SELECT 1 FROM supplier_email_verifications WHERE user_id=? AND email=?",
              )
              .get(row.id, email);
        }
        await add("user", {
          id: text(row.id, 160),
          role,
          email,
          salt: row.salt,
          password_hash: row.password_hash,
          google_sub: role === "buyer" ? row.google_sub || null : null,
          email_verified: verified,
          draft_token: role === "supplier" ? row.draft_token : null,
          registration,
          created_at: timestamp(row.created_at),
        });
        counts.users++;
      }
      await flush();
      if (role === "buyer") {
        if(tables.has('buyer_recommendation_preferences'))for(const row of db.prepare('SELECT buyer_id,data FROM buyer_recommendation_preferences ORDER BY buyer_id').iterate()){const saved=JSON.parse(row.data);saved.enabled=false;await add('recommendations',{buyer_id:text(row.buyer_id,160),data:JSON.stringify(saved)});counts.recommendations++;}
        if(tables.has('buyer_favourites'))for(const row of db.prepare('SELECT * FROM buyer_favourites ORDER BY buyer_id,supplier_id').iterate()){
          const url=new URL(row.website);if(url.protocol!=='https:'||url.username||url.password||typeof row.nickname!=='string'||row.nickname.length>80)throw Error('Invalid favourite snapshot.');
          await add('favourite',{buyer_id:text(row.buyer_id,160),supplier_id:text(row.supplier_id,160),name:text(row.name,300),website:url.origin,nickname:row.nickname});counts.favourites++;
        }
        if (tables.has("buyer_history"))
          for (const row of db
            .prepare("SELECT * FROM buyer_history ORDER BY created_at,id")
            .iterate()) {
            await add("history", {
              id: text(row.id, 160),
              user_id: text(row.user_id, 160),
              request: JSON.parse(row.request),
              created_at: timestamp(row.created_at),
            });
            counts.history++;
          }
        if (tables.has("buyer_guest_searches"))
          for (const row of db
            .prepare("SELECT * FROM buyer_guest_searches ORDER BY token_hash")
            .iterate()) {
            if (!/^[a-f0-9]{64}$/.test(row.token_hash))
              throw Error("Invalid guest token digest in snapshot.");
            const request = JSON.parse(row.request);
            await add("guest", {
              token_hash: row.token_hash,
              request,
              claimed: row.request === "{}",
              created_at: timestamp(row.created_at),
            });
            counts.guests++;
          }
      }
      await flush();
    } finally {
      db.close();
    }
  }
  const receipt = {
    migrationId,
    counts,
    sessionsImported: 0,
    resetTokensImported: 0,
    runtimeCutover: false,
  };
  await store.pool.query(
    "INSERT INTO agentibe_shared_documents(domain,tenant_id,id,data) VALUES('auth_migration','system',$1,$2::jsonb) ON CONFLICT(domain,tenant_id,id) DO NOTHING",
    [migrationId, json(receipt)],
  );
  return receipt;
}
