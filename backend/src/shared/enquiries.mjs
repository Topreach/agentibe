import { createHash, randomUUID } from "node:crypto";
import { SharedNotifications } from "./notifications.mjs";
import {normalizeRfq,enquiryReference,rfqFingerprint} from '../bulk-rfq.mjs';
const fail = (message, status = 400) =>
  Object.assign(Error(message), { status });
const id = (value) => {
  if (
    typeof value !== "string" ||
    !value ||
    value.length > 160 ||
    /[\u0000-\u001f]/.test(value)
  )
    throw fail("Invalid conversation identity.");
  return value;
};
const message = (value) => {
  if (
    typeof value !== "string" ||
    !value.trim() ||
    value.length > 3000 ||
    /\u0000/.test(value)
  )
    throw fail("Write a message of 1–3,000 characters.");
  return value.trim();
};
const inputKey = (value) => {
  if (typeof value !== "string" || !/^[-a-zA-Z0-9_]{16,100}$/.test(value))
    throw fail("A message request identifier is required.");
  return value;
};
const hash = (value) => createHash("sha256").update(value).digest("hex");
const projected = (row) => ({
  id: row.id,
  reference: row.data.reference||enquiryReference(row.id),
  rfq: row.data.rfq||null,
  introducedAt: row.data.introducedAt||row.created_at.toISOString(),
  websiteId: row.website_id,
  canReply: true,
  quantity: row.data.requestSnapshot?.quantity ?? null,
  supplierName: row.data.supplierName || "Supplier",
  offerTitle: row.data.offerTitle || "Selected offer",
  description: row.data.description,
  status: row.status,
  messages: row.messages,
  at: row.created_at.toISOString(),
  updatedAt: row.updated_at.toISOString(),
});
export const ENQUIRY_SCHEMA = `
CREATE TABLE IF NOT EXISTS agentibe_enquiries(
 sequence BIGSERIAL UNIQUE,id UUID PRIMARY KEY,supplier_id TEXT NOT NULL,buyer_id TEXT NOT NULL,
 website_id TEXT NOT NULL,offer_key TEXT NOT NULL,status TEXT NOT NULL,
 data JSONB NOT NULL,messages JSONB NOT NULL,created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
 updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
 UNIQUE(supplier_id,buyer_id,website_id,offer_key),CHECK(jsonb_array_length(messages)<=100));
CREATE INDEX IF NOT EXISTS agentibe_enquiries_supplier_page ON agentibe_enquiries(supplier_id,sequence DESC);
CREATE INDEX IF NOT EXISTS agentibe_enquiries_supplier_website_page ON agentibe_enquiries(supplier_id,website_id,sequence DESC);
CREATE INDEX IF NOT EXISTS agentibe_enquiries_buyer_page ON agentibe_enquiries(buyer_id,sequence DESC);
CREATE INDEX IF NOT EXISTS agentibe_enquiries_buyer_recent ON agentibe_enquiries(buyer_id,created_at DESC);
CREATE TABLE IF NOT EXISTS agentibe_enquiry_commands(
 scope TEXT NOT NULL,request_id TEXT NOT NULL,fingerprint TEXT NOT NULL,
 enquiry_id UUID NOT NULL REFERENCES agentibe_enquiries(id),PRIMARY KEY(scope,request_id));
`;
export class SharedEnquiries {
  constructor({ store, resolveOffer }) {
    Object.assign(this, { store, resolveOffer });
    this.supplierNotices = new SharedNotifications(store);
    this.buyerNotices = new SharedNotifications(store, { role: "buyer" });
  }
  async migrate() {
    await this.store.migrate();
    await this.store.transaction(async (client) => {
      await client.query(
        "SELECT pg_advisory_xact_lock(hashtext('agentibe-enquiry-schema-v1'))",
      );
      await client.query(ENQUIRY_SCHEMA);
    });
  }
  async command(scope, input, operation) {
    const requestId = inputKey(input?.requestId),
      fingerprint = hash(
        JSON.stringify([
          input.action || "enquiry_reply",
          input.id || input.enquiryId || null,
          input.offerToken || null,
          message(input.message),
          input.confirm === true,
          ...rfqFingerprint(input),
        ]),
      );
    if (input.confirm !== true) throw fail("Confirm sending this message.");
    return this.store.transaction(async (client) => {
      await client.query(
        "SELECT pg_advisory_xact_lock(hashtextextended($1,0))",
        [scope + ":" + requestId],
      );
      const receipt = (
        await client.query(
          "SELECT fingerprint,enquiry_id FROM agentibe_enquiry_commands WHERE scope=$1 AND request_id=$2",
          [scope, requestId],
        )
      ).rows[0];
      if (receipt) {
        if (receipt.fingerprint !== fingerprint)
          throw fail(
            "This request identifier was already used for a different message.",
            409,
          );
        const row = (
          await client.query("SELECT * FROM agentibe_enquiries WHERE id=$1", [
            receipt.enquiry_id,
          ])
        ).rows[0];
        if (!row) throw fail("Conversation not found.", 404);
        return projected(row);
      }
      const row = await operation(client, requestId);
      await client.query(
        "INSERT INTO agentibe_enquiry_commands(scope,request_id,fingerprint,enquiry_id) VALUES($1,$2,$3,$4)",
        [scope, requestId, fingerprint, row.id],
      );
      return projected(row);
    });
  }
  async buyerAction(buyerId, input, { owner } = {}) {
    id(buyerId);
    return this.command(
      "buyer:" + buyerId,
      input,
      async (client, requestId) => {
        if (input.action === "reply")
          return this.append(
            client,
            "buyer",
            buyerId,
            input.id,
            message(input.message),
            requestId,
          );
        if (
          input.action !== "create" ||
          typeof this.resolveOffer !== "function"
        )
          throw fail("Unsupported enquiry action.");
        // Resolver reads an already retrieved, session-bound offer and checks the
        // supplier's current approval. It must not run a new supplier search.
        const evidence = await this.resolveOffer(input.offerToken, owner);
        if (
          !evidence ||
          evidence.live !== true ||
          evidence.mode === "pilot_read_only"
        )
          throw fail("Supplier connection is no longer available.", 409);
        const supplierId = id(evidence.supplierId),
          websiteId = id(evidence.websiteId),
          offerKey = id(evidence.offer?.id);
        const snapshot = {
          supplierName: evidence.offer.supplier?.name || "Supplier",
          offerTitle: evidence.offer.title || "Selected offer",
          description: message(input.message),
          offerSnapshot: evidence.offer,
          requestSnapshot: evidence.request || {},
          connectionId: evidence.connectionId || null,
          rfq: normalizeRfq(input.rfq,evidence.request||{}),
          agreementFingerprintAtIntroduction: evidence.agreementFingerprint||null,
        };
        const encoded = JSON.stringify(snapshot);
        if (Buffer.byteLength(encoded) > 65536)
          throw fail("Offer evidence exceeds its limit.", 413);
        await client.query(
          "SELECT pg_advisory_xact_lock(hashtextextended($1,0))",
          ["enquiry-buyer:" + buyerId],
        );
        const existing = (
          await client.query(
            "SELECT * FROM agentibe_enquiries WHERE supplier_id=$1 AND buyer_id=$2 AND website_id=$3 AND offer_key=$4",
            [supplierId, buyerId, websiteId, offerKey],
          )
        ).rows[0];
        if (existing) {
          if(snapshot.rfq&&JSON.stringify(existing.data.rfq)!==JSON.stringify(snapshot.rfq))throw fail('A conversation already exists for this offer. Send revised requirements in that conversation.',409);
          return existing;
        }
        const recent = (
          await client.query(
            "SELECT count(*)::integer AS count FROM agentibe_enquiries WHERE buyer_id=$1 AND created_at>clock_timestamp()-interval '1 hour'",
            [buyerId],
          )
        ).rows[0].count;
        if (recent >= 10)
          throw fail("Please wait before creating more enquiries.", 429);
        const now = new Date().toISOString(),
          enquiryId = randomUUID();
        snapshot.reference=enquiryReference(enquiryId);snapshot.introducedAt=now;
        const row = (
          await client.query(
            "INSERT INTO agentibe_enquiries(id,supplier_id,buyer_id,website_id,offer_key,status,data,messages) VALUES($1,$2,$3,$4,$5,'awaiting_supplier',$6::jsonb,$7::jsonb) RETURNING *",
            [
              enquiryId,
              supplierId,
              buyerId,
              websiteId,
              offerKey,
              JSON.stringify(snapshot),
              JSON.stringify([
                { role: "buyer", message: snapshot.description, at: now },
              ]),
            ],
          )
        ).rows[0];
        await this.supplierNotices.schedule(
          supplierId,
          "enquiry-" + enquiryId,
          {
            title: "New buyer enquiry",
            message: snapshot.description.slice(0, 180),
            websiteId,
          },
          { client },
        );
        if (snapshot.connectionId)
          await this.store.enqueue(
            supplierId,
            "supplier_notify",
            "enquiry:" + enquiryId,
            {
              connectionId: snapshot.connectionId,
              type: "enquiry.created",
              data: { enquiryId, offerId: offerKey, websiteId },
            },
            { client },
          );
        return row;
      },
    );
  }
  async supplierReply(supplierId, input, actor) {
    if (actor?.role !== "supplier" || actor.accountId !== supplierId)
      throw fail("Supplier account access denied.", 403);
    id(supplierId);
    id(actor.id);
    return this.command(
      "supplier:" + supplierId + ":" + actor.id,
      input,
      (client, requestId) =>
        this.append(
          client,
          "supplier",
          supplierId,
          input.enquiryId,
          message(input.message),
          requestId,
        ),
    );
  }
  async append(client, role, ownerId, enquiryId, text, requestId) {
    if (typeof enquiryId !== "string" || !/^[a-f0-9-]{36}$/.test(enquiryId))
      throw fail("Conversation not found.", 404);
    const column = role === "buyer" ? "buyer_id" : "supplier_id";
    const row = (
      await client.query(
        "SELECT * FROM agentibe_enquiries WHERE id=$1 AND " +
          column +
          "=$2 FOR UPDATE",
        [enquiryId, ownerId],
      )
    ).rows[0];
    if (!row) throw fail("Conversation not found.", 404);
    if (row.messages.length >= 100)
      throw fail("This conversation has reached its message limit.", 409);
    const entry = { role, message: text, at: new Date().toISOString() },
      status = role === "buyer" ? "awaiting_supplier" : "awaiting_buyer";
    const updated = (
      await client.query(
        "UPDATE agentibe_enquiries SET messages=messages||$2::jsonb,status=$3,updated_at=clock_timestamp() WHERE id=$1 RETURNING *",
        [enquiryId, JSON.stringify([entry]), status],
      )
    ).rows[0];
    const notices = role === "buyer" ? this.supplierNotices : this.buyerNotices,
      recipient = role === "buyer" ? row.supplier_id : row.buyer_id;
    await notices.schedule(
      recipient,
      "reply-" + hash(role + ":" + ownerId + ":" + requestId),
      {
        title: role === "buyer" ? "Buyer replied" : "Supplier replied",
        message: text.slice(0, 180),
        websiteId: row.website_id,
      },
      { client },
    );
    return updated;
  }
  async page(
    role,
    ownerId,
    { cursor = null, websiteId = null, limit = 25 } = {},
  ) {
    if (!["buyer", "supplier"].includes(role))
      throw fail("Choose a conversation role.");
    id(ownerId);
    if (
      !Number.isInteger(limit) ||
      limit < 1 ||
      limit > 50 ||
      (cursor !== null &&
        (!/^[1-9]\d{0,18}$/.test(cursor) ||
          BigInt(cursor) > 9223372036854775807n))
    )
      throw fail("Invalid conversation page.");
    if (websiteId !== null) id(websiteId);
    const column = role === "buyer" ? "buyer_id" : "supplier_id";
    const { rows } = await this.store.pool.query(
      "SELECT * FROM agentibe_enquiries WHERE " +
        column +
        "=$1 AND ($2::bigint IS NULL OR sequence<$2) AND ($3::text IS NULL OR website_id=$3) ORDER BY sequence DESC LIMIT $4",
      [ownerId, cursor, websiteId, limit + 1],
    );
    return {
      enquiries: rows.slice(0, limit).map(projected),
      page: {
        hasMore: rows.length > limit,
        nextCursor: rows.length > limit ? rows[limit - 1].sequence : null,
      },
    };
  }
}
