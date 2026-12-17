import { createHash } from "node:crypto";
import { validateDraft } from "../onboarding-store.mjs";
import { websiteIdentity } from "../website-identity.mjs";
import { websiteCommissionRules } from "../commission-rates.mjs";
import { groupProductOfferings } from "../product-groups.mjs";
import { groupServiceOfferings } from "../service-groups.mjs";
import { SharedAuth } from "./auth.mjs";
const fail = (message, status = 400) =>
  Object.assign(Error(message), { status });
const tokenId = (token) => {
  if (typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token))
    throw fail("Invalid draft session.");
  return createHash("sha256").update(token).digest("hex");
};
const encoded = (value) => {
  const text = JSON.stringify(value);
  if (Buffer.byteLength(text) > 262144)
    throw fail("Supplier draft exceeds its limit.", 413);
  return text;
};
const revision = (value) => {
  if (BigInt(value) > BigInt(Number.MAX_SAFE_INTEGER - 1))
    throw fail("Draft revision requires reconciliation.", 409);
  return Number(value);
};
export const ONBOARDING_SCHEMA = `
CREATE TABLE IF NOT EXISTS agentibe_onboarding_drafts(
 id TEXT PRIMARY KEY,revision BIGINT NOT NULL,data JSON NOT NULL,owner_id TEXT REFERENCES agentibe_users(id),
 updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp());
CREATE TABLE IF NOT EXISTS agentibe_onboarding_websites(
 website_key TEXT PRIMARY KEY,draft_id TEXT NOT NULL REFERENCES agentibe_onboarding_drafts(id),expires_at TIMESTAMPTZ);
CREATE INDEX IF NOT EXISTS agentibe_onboarding_websites_owner ON agentibe_onboarding_websites(draft_id);
`;
export class SharedOnboarding {
  constructor({ store }) {
    this.store = store;
  }
  async migrate() {
    await new SharedAuth({ store: this.store, role: "supplier" }).migrate();
    await this.store.transaction(async (client) => {
      await client.query(
        "SELECT pg_advisory_xact_lock(hashtext('agentibe-onboarding-schema-v1'))",
      );
      await client.query(ONBOARDING_SCHEMA);
    });
  }
  publicDraft(row) {
    if (!row) return null;
    const draft = row.data;
    for (const site of draft.websites) {
      if (site.assessment)
        site.assessment.commissionPreview = websiteCommissionRules(site);
      if (site.assessment?.ai?.status === "completed") {
        site.assessment.ai.serviceGroups = groupServiceOfferings(
          site.assessment.ai.claims || [],
        );
        site.assessment.ai.productGroups = groupProductOfferings(
          site.assessment.ai.claims || [],
        );
      }
    }
    return {
      ...draft,
      revision: revision(row.revision),
      updatedAt: row.updated_at.toISOString(),
    };
  }
  async read(token) {
    return this.publicDraft(
      (
        await this.store.pool.query(
          "SELECT revision,data,updated_at FROM agentibe_onboarding_drafts WHERE id=$1",
          [tokenId(token)],
        )
      ).rows[0],
    );
  }
  async findPreparedConnection(connectionId) {
    if (typeof connectionId !== "string" || !/^[-a-zA-Z0-9_]{1,80}$/.test(connectionId))
      return null;
    const { rows } = await this.store.pool.query(
      "SELECT d.owner_id AS supplier_id,site.value->>'id' AS website_id,site.value->'setup'->'connectionDraft' AS config FROM agentibe_onboarding_drafts d,jsonb_array_elements(d.data->'websites') site WHERE d.owner_id IS NOT NULL AND site.value->'setup'->'connectionDraft'->>'id'=$1 AND site.value->'setup'->'connectionDraft'->>'type'='webhook-catalog'",
      [connectionId],
    );
    const row = rows[0];
    if (!row?.config || row.config.ownerAccountId !== row.supplier_id) return null;
    return { supplierId: row.supplier_id, websiteId: row.website_id, config: row.config };
  }
  async readOwned(token, supplierId) {
    if (typeof supplierId !== 'string' || !supplierId || supplierId.length > 160)
      throw fail('Invalid supplier identity.');
    return this.publicDraft((await this.store.pool.query(
      'SELECT revision,data,updated_at FROM agentibe_onboarding_drafts WHERE id=$1 AND owner_id=$2',
      [tokenId(token), supplierId],
    )).rows[0]);
  }
  async save(token, input, {ownerId=null,unclaimedOnly=false}={}) {
    if (ownerId !== null && (typeof ownerId !== 'string' || !ownerId || ownerId.length > 160) || typeof unclaimedOnly !== 'boolean' || ownerId !== null && unclaimedOnly)
      throw fail('Invalid draft ownership guard.');
    const id = tokenId(token),
      draft = validateDraft(input);
    if (
      !Number.isSafeInteger(input.expectedRevision) ||
      input.expectedRevision < 0
    )
      throw fail("Reload the current supplier draft.", 409);
    return this.store.transaction(async (client) => {
      await client.query(
        "SELECT pg_advisory_xact_lock(hashtextextended($1,0))",
        ["draft:" + id],
      );
      const row = (
        await client.query(
          "SELECT * FROM agentibe_onboarding_drafts WHERE id=$1 FOR UPDATE",
          [id],
        )
      ).rows[0];
      if (ownerId !== null && row?.owner_id !== ownerId)
        throw fail('Supplier draft ownership changed.',403);
      if (unclaimedOnly && row?.owner_id)
        throw fail('Sign in to resume this registered supplier account.',409);
      if ((row ? revision(row.revision) : 0) !== input.expectedRevision)
        throw fail(
          "A newer draft was saved in another tab. Reload before saving.",
          409,
        );
      const previous = row?.data;
      const claimKeys = [
        ...new Set(
          [...draft.websites, ...(previous?.websites || [])]
            .map((site) => site.websiteKey)
            .filter(Boolean),
        ),
      ].sort();
      for (const key of claimKeys)
        await client.query(
          "SELECT pg_advisory_xact_lock(hashtextextended($1,0))",
          ["website-claim:" + key],
        );
      for (const site of draft.websites) {
        const old = previous?.websites.find(
          (value) =>
            value.id === site.id && value.websiteKey === site.websiteKey,
        );
        for (const field of [
          "apiAuthorization",
          "apiAuthorizationHistory",
          "connectionGuidance",
          "identification",
          "assessment",
          "declaration",
          "platformConfirmation",
        ])
          if (old?.[field]) site[field] = old[field];
        if (
          old?.setup &&
          JSON.stringify(draft.business) ===
            JSON.stringify(previous.business) &&
          old.productSystem === site.productSystem &&
          JSON.stringify(old.configurationDraft || {}) ===
            JSON.stringify(site.configurationDraft || {})
        )
          site.setup = old.setup;
      }
      const saved = (
        await client.query(
          "INSERT INTO agentibe_onboarding_drafts(id,revision,data) VALUES($1,1,$2::json) ON CONFLICT(id) DO UPDATE SET revision=agentibe_onboarding_drafts.revision+1,data=excluded.data,updated_at=clock_timestamp() RETURNING *",
          [id, encoded(draft)],
        )
      ).rows[0];
      const keys = draft.websites
        .map((site) => site.websiteKey)
        .filter(Boolean);
      // Cleanup only keys involved in this request, not a global claim-table scan.
      await client.query(
        "DELETE FROM agentibe_onboarding_websites WHERE website_key=ANY($1::text[]) AND expires_at<=clock_timestamp()",
        [keys],
      );
      await client.query(
        "DELETE FROM agentibe_onboarding_websites WHERE draft_id=$1 AND expires_at IS NOT NULL",
        [id],
      );
      for (const site of draft.websites)
        if (site.websiteKey) {
          const result = await client.query(
            "INSERT INTO agentibe_onboarding_websites(website_key,draft_id,expires_at) VALUES($1,$2,CASE WHEN $3::boolean THEN NULL ELSE clock_timestamp()+interval '30 days' END) ON CONFLICT(website_key) DO UPDATE SET expires_at=CASE WHEN $3::boolean THEN NULL ELSE clock_timestamp()+interval '30 days' END WHERE agentibe_onboarding_websites.draft_id=excluded.draft_id RETURNING draft_id",
            [site.websiteKey, id, !!row?.owner_id],
          );
          if (!result.rowCount)
            throw fail(
              "This website already has an onboarding record. Resume the existing registration or verify ownership.",
              409,
            );
        }
      return this.publicDraft(saved);
    });
  }
  async record(token, url, field, value) {
    if (
      ![
        "assessment",
        "setup",
        "identification",
        "connectionGuidance",
        "apiAuthorization",
      ].includes(field)
    )
      throw fail("Unsupported draft result.");
    const id = tokenId(token),
      key = websiteIdentity(url).key;
    return this.store.transaction(async (client) => {
      const row = (
        await client.query(
          "SELECT data FROM agentibe_onboarding_drafts WHERE id=$1 FOR UPDATE",
          [id],
        )
      ).rows[0];
      if (!row) return false;
      const draft = row.data,
        site = draft.websites.find((site) => site.websiteKey === key);
      if (!site) return false;
      if (field === "apiAuthorization" && site.apiAuthorization)
        site.apiAuthorizationHistory = [
          ...(site.apiAuthorizationHistory || []),
          site.apiAuthorization,
        ];
      site[field] = value;
      if (field === "assessment") {
        delete site.setup;
        site.progress = "company_summary";
      } else if (field === "setup") site.progress = "connection_prepared";
      await client.query(
        "UPDATE agentibe_onboarding_drafts SET data=$2::json,updated_at=clock_timestamp() WHERE id=$1",
        [id, encoded(draft)],
      );
      return true;
    });
  }
  async claim(user, { client } = {}) {
    const id = tokenId(user?.draft_token);
    const operation = async (connection) => {
      const row = (
        await connection.query(
          "SELECT * FROM agentibe_onboarding_drafts WHERE id=$1 FOR UPDATE",
          [id],
        )
      ).rows[0];
      if (!row || (row.owner_id && row.owner_id !== user.id))
        throw fail("Supplier draft ownership cannot be established.", 409);
      const registration = user.registration;
      if (
        !registration?.companyWebsite ||
        !row.data.websites.some(
          (site) =>
            site.websiteKey ===
            websiteIdentity(registration.companyWebsite).key,
        )
      )
        throw fail(
          "Registration must match a website in this supplier draft.",
          409,
        );
      const owner = (
        await connection.query(
          "SELECT id FROM agentibe_users WHERE id=$1 AND role='supplier' AND draft_token=$2",
          [user.id, user.draft_token],
        )
      ).rows[0];
      if (!owner)
        throw fail("Supplier draft ownership cannot be established.", 403);
      await connection.query(
        "UPDATE agentibe_onboarding_drafts SET owner_id=$2 WHERE id=$1",
        [id, user.id],
      );
      await connection.query(
        "UPDATE agentibe_onboarding_websites SET expires_at=NULL WHERE draft_id=$1",
        [id],
      );
      return { claimed: true };
    };
    return client ? operation(client) : this.store.transaction(operation);
  }
}
