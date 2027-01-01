import {
  randomBytes,
  createHash,
  createCipheriv,
  createDecipheriv,
} from "node:crypto";
import { approvedUrl } from "./connections/transport.mjs";
const hash = (value) => createHash("sha256").update(value).digest("hex"),
  fail = (message, status = 400) => Object.assign(Error(message), { status });
const version = (quote) =>
  hash(
    JSON.stringify([
      quote.id,
      quote.enquiryId,
      quote.amountMinor,
      quote.currency,
      quote.terms,
      quote.validUntil,
      quote.checkoutUrl,
      quote.agreementFingerprint,
    ]),
  );
export function buyerQuotations(dashboard, buyerId, pageIds=null) {
 if(pageIds!==null&&(!Array.isArray(pageIds)||pageIds.length>50))throw Error('Invalid conversation page.');
 if(pageIds?.length===0)return [];
 return dashboard.db.prepare("SELECT q.data FROM dashboard_records q JOIN dashboard_records e ON e.id=json_extract(q.data,'$.enquiryId') AND e.kind='enquiry' AND e.account_id=q.account_id WHERE q.kind='quotation' AND json_extract(q.data,'$.buyerAccountId')=? AND json_extract(e.data,'$.buyerAccountId')=?"+(pageIds?" AND e.id IN ("+pageIds.map(()=>'?').join(',')+")":"")+" AND json_extract(q.data,'$.status')!='draft_not_sent' ORDER BY q.rowid DESC LIMIT 100").all(buyerId,buyerId,...(pageIds||[])).map(row=>JSON.parse(row.data))
    .map((q) => ({
      id: q.id,
      enquiryId: q.enquiryId,
      amountMinor: q.amountMinor,
      currency: q.currency,
      terms: q.terms,
      validUntil: q.validUntil,
      status: q.status,
      version: q.version,
      sentAt: q.sentAt,
      acceptedAt: q.acceptedAt || null,
    }));
}
export function sendQuotation(
  dashboard,
  id,
  input,
  actor,
  { runtime, accounts } = {},
) {
  dashboard.owner(id, actor);
  if (input.confirm !== true)
    throw fail("Confirm sending this quotation to the buyer");
  const quote = dashboard
      .rows(id, "quotation")
      .find((q) => q.id === input.quoteId),
    enquiry =
      quote &&
      dashboard.rows(id, "enquiry").find((e) => e.id === quote.enquiryId);
  if (
    !quote ||
    !enquiry?.buyerAccountId ||
    !enquiry.offerSnapshot ||
    !enquiry.connectionId
  )
    throw fail("Quotation requires a linked live buyer enquiry");
  if (quote.status === "sent") {
    if (input.checkoutUrl !== quote.checkoutUrl)
      throw fail("A sent quotation cannot be edited. Create a new draft.");
    return quote;
  }
  if (
    quote.status !== "draft_not_sent" ||
    Date.parse(quote.validUntil) <= Date.parse(dashboard.clock())
  )
    throw fail("Only a current quotation draft can be sent");
  if (!Number.isSafeInteger(quote.amountMinor) || quote.amountMinor < 1)
    throw fail("A payable quotation must have a positive subtotal");
  const connection = runtime.db
    .prepare(
      "SELECT * FROM commerce_connections WHERE id=? AND account_id=? AND enabled=1",
    )
    .get(enquiry.connectionId, id);
  if (!connection || !runtime.current(connection))
    throw fail("Supplier connection is no longer available");
  const config = JSON.parse(connection.config);
  if (config.mode === "pilot_read_only" || !config.trackingApproved)
    throw fail(
      "Quotation checkout requires an approved commercial connection and attribution",
    );
  const destination = approvedUrl(input.checkoutUrl);
  if (destination.origin !== new URL(config.baseUrl).origin)
    throw fail(
      "Use a quotation checkout page on this website’s approved origin",
    );
  if (!accounts.commissionPolicy(id, connection.website_id).agreementAccepted)
    throw fail("Accept current website commission terms first");
  const agreement = accounts.agreementForWebsite(id, connection.website_id);
  if (agreement?.currency && agreement.currency !== quote.currency)
    throw fail(
      "Quotation currency must match this website commission agreement",
    );
  quote.checkoutUrl = destination.href;
  quote.buyerAccountId = enquiry.buyerAccountId;
  quote.websiteId = connection.website_id;
  quote.connectionId = connection.id;
  quote.agreement = structuredClone(
    accounts.agreementForWebsite(id, connection.website_id),
  );
  quote.agreementFingerprint = accounts.agreementFingerprint(
    id,
    connection.website_id,
  );
  quote.status = "sent";
  quote.sentAt = dashboard.clock();
  quote.version = version(quote);
  dashboard.put(id, "quotation", quote);
  dashboard.notice(
    id,
    "Quotation sent",
    "The buyer can review and accept it in Supplier replies.",
    "quotation-sent:" + quote.id,
  );
  return quote;
}
export function withdrawQuotation(dashboard, id, input, actor) {
  dashboard.owner(id, actor);
  if (input.confirm !== true) throw fail("Confirm withdrawing this quotation");
  const quote = dashboard
    .rows(id, "quotation")
    .find((q) => q.id === input.quoteId);
  if (!quote || !["sent", "draft_not_sent", "withdrawn"].includes(quote.status))
    throw fail("This quotation cannot be withdrawn after acceptance");
  quote.status = "withdrawn";
  quote.withdrawnAt = dashboard.clock();
  return dashboard.put(id, "quotation", quote);
}
function seal(key, id, url) {
  const iv = randomBytes(12),
    cipher = createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(Buffer.from("quote-handoff:" + id));
  const bytes = Buffer.concat([cipher.update(url, "utf8"), cipher.final()]);
  return {
    iv: iv.toString("hex"),
    tag: cipher.getAuthTag().toString("hex"),
    cipher: bytes.toString("hex"),
  };
}
function unseal(key, id, sealed) {
  const decipher = createDecipheriv(
    "aes-256-gcm",
    key,
    Buffer.from(sealed.iv, "hex"),
  );
  decipher.setAAD(Buffer.from("quote-handoff:" + id));
  decipher.setAuthTag(Buffer.from(sealed.tag, "hex"));
  return Buffer.concat([
    decipher.update(Buffer.from(sealed.cipher, "hex")),
    decipher.final(),
  ]).toString("utf8");
}
export function acceptQuotation(
  dashboard,
  buyerId,
  input,
  { runtime, owner } = {},
) {
  if (input.confirm !== true)
    throw fail(
      "Confirm the quotation scope, subtotal and supplier-site checkout",
    );
  const row = dashboard.db
    .prepare(
      "SELECT account_id,data FROM dashboard_records WHERE kind='quotation' AND id=? AND json_extract(data,'$.buyerAccountId')=?",
    )
    .get(input.quoteId, buyerId);
  if (!row) throw fail("Quotation not found", 404);
  const quote = JSON.parse(row.data),
    enquiry = dashboard
      .rows(row.account_id, "enquiry")
      .find((e) => e.id === quote.enquiryId && e.buyerAccountId === buyerId);
  if (
    !enquiry ||
    input.version !== quote.version ||
    version(quote) !== quote.version
  )
    throw fail("Quotation changed. Review the current version.", 409);
  if (
    !["sent", "accepted"].includes(quote.status) ||
    Date.parse(quote.validUntil) <= Date.parse(dashboard.clock())
  )
    throw fail("Quotation expired or was withdrawn", 409);
  const connection = runtime.db
    .prepare(
      "SELECT * FROM commerce_connections WHERE id=? AND account_id=? AND enabled=1",
    )
    .get(quote.connectionId, row.account_id);
  if (!connection || !runtime.current(connection))
    throw fail("Supplier connection is no longer available", 409);
  const config = JSON.parse(connection.config);
  if (config.mode === "pilot_read_only" || !config.trackingApproved)
    throw fail("Commercial attribution is unavailable", 409);
  if (
    quote.agreementFingerprint !==
    runtime.accounts.agreementFingerprint(row.account_id, quote.websiteId)
  )
    throw fail("Supplier terms changed. Request a new quotation.", 409);
  const destination = approvedUrl(quote.checkoutUrl);
  if (destination.origin !== new URL(config.baseUrl).origin)
    throw fail("Quotation checkout origin changed", 409);
  if (
    quote.status === "accepted" &&
    quote.handoff &&
    (!quote.handoffExpiresAt || quote.handoffExpiresAt <= runtime.clock())
  )
    throw fail(
      "Quotation checkout link expired. Request a new quotation.",
      409,
    );
  if (quote.status === "accepted" && quote.handoff)
    return {
      accepted: true,
      url: unseal(dashboard.key, quote.id, quote.handoff),
      notice: "Supplier checkout only; payment has not been recorded.",
    };
  const reference = randomBytes(32).toString("hex"),
    offer = structuredClone(enquiry.offerSnapshot);
  offer.price = { ...offer.price, currency: quote.currency };
  const context = {
    accountId: row.account_id,
    connectionId: connection.id,
    websiteId: quote.websiteId,
    buyerAccountId: buyerId,
    offer,
    request: enquiry.requestSnapshot,
    agreement: quote.agreement,
    fingerprint: quote.agreementFingerprint,
    enquiryId: enquiry.id,
    introductionReference: enquiry.reference||null,
    quotationId: quote.id,
    quotationVersion: quote.version,
    expectedEligibleMinor: quote.amountMinor,
    issuedAt: runtime.clock(),
    destination: destination.href,
  };
  runtime.db
    .prepare("INSERT INTO commerce_referrals VALUES(?,?,?,?,?)")
    .run(
      hash(reference),
      owner,
      row.account_id,
      JSON.stringify(context),
      runtime.clock() + 30 * 86400000,
    );
  destination.searchParams.set("agentibe_ref", reference);
  quote.handoffExpiresAt = runtime.clock() + 30 * 86400000;
  quote.handoff = seal(dashboard.key, quote.id, destination.href);
  quote.status = "accepted";
  quote.acceptedAt = dashboard.clock();
  dashboard.put(row.account_id, "quotation", quote);
  dashboard.notice(
    row.account_id,
    "Buyer accepted your quotation",
    "The buyer continued to supplier checkout. Payment is not yet confirmed.",
    "quotation-accepted:" + quote.id,
  );
  return {
    accepted: true,
    url: destination.href,
    notice:
      "Review final charges on the supplier website. Acceptance is not payment.",
  };
}
