import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { SharedPostgres } from "../src/shared/postgres.mjs";
import { SharedEnquiries } from "../src/shared/enquiries.mjs";
import { SharedNotifications } from "../src/shared/notifications.mjs";
import { SharedWorker } from "../src/shared/worker.mjs";
if (!process.env.AGENTIBE_TEST_PG_URL)
  throw Error("Isolated test PostgreSQL required.");
const a = new SharedPostgres({
    connectionString: process.env.AGENTIBE_TEST_PG_URL,
  }),
  b = new SharedPostgres({
    connectionString: process.env.AGENTIBE_TEST_PG_URL,
  });
let lookups = 0;
const evidence = {
  live: true,
  supplierId: "supplier-" + randomUUID(),
  websiteId: "site-" + randomUUID(),
  mode: "live",
  offer: {
    id: "offer-1",
    title: "Test service",
    supplier: { name: "Fixture company" },
  },
  request: { quantity: 1 },
};
const resolveOffer = async (token, owner) => {
  lookups++;
  if (token !== "offer-token" || owner !== "owner")
    throw Error("Offer expired.");
  return evidence;
};
const first = new SharedEnquiries({ store: a, resolveOffer }),
  second = new SharedEnquiries({ store: b, resolveOffer });
await first.migrate();
test.after(async () => {
  await a.close();
  await b.close();
});
const createInput = () => ({
  action: "create",
  requestId: randomUUID(),
  offerToken: "offer-token",
  confirm: true,
  message: "Please confirm the service scope.",
});

test("shared enquiry retries reuse one conversation and atomically enqueue a supplier alert", async () => {
  const buyer = "buyer-" + randomUUID(),
    input = createInput(),
    before = lookups;
  const created = await first.buyerAction(buyer, input, { owner: "owner" });
  const repeated = await second.buyerAction(buyer, input, {
    owner: "now-expired-owner",
  });
  assert.equal(created.id, repeated.id);
  assert.equal(lookups, before + 1);
  await assert.rejects(
    second.buyerAction(
      buyer,
      { ...input, message: "Changed" },
      { owner: "owner" },
    ),
    (e) => e.status === 409,
  );
  assert.equal((await first.page("buyer", buyer)).enquiries.length, 1);
  const jobs = await a.pool.query(
    "SELECT * FROM agentibe_shared_jobs WHERE tenant_id=$1 AND request_id=$2",
    [evidence.supplierId, "enquiry-" + created.id],
  );
  assert.equal(jobs.rowCount, 1);
  assert.equal(jobs.rows[0].queue, "supplier_notification");
  const worker = new SharedWorker({
    store: a,
    handlers: {
      supplier_notification: new SharedNotifications(a).handler(),
      buyer_notification: new SharedNotifications(a, {
        role: "buyer",
      }).handler(),
    },
    concurrency: 16,
  });
  for (let i = 0; i < 100; i++) {
    const pending = (
      await a.pool.query("SELECT state FROM agentibe_shared_jobs WHERE id=$1", [
        jobs.rows[0].id,
      ])
    ).rows[0];
    if (pending.state === "completed") break;
    await worker.once();
  }
  assert.equal(
    (
      await a.pool.query("SELECT state FROM agentibe_shared_jobs WHERE id=$1", [
        jobs.rows[0].id,
      ])
    ).rows[0].state,
    "completed",
  );
});

test('structured quotation scope and introduction reference persist across shared workers and retries',async()=>{
 const buyer='rfq-buyer-'+randomUUID(),input={...createInput(),rfq:{quantity:1,specifications:'Confirm service scope and warranty',deliveryLocation:'Manama, Bahrain',requiredBy:null}};
 const created=await first.buyerAction(buyer,input,{owner:'owner'});
 assert.match(created.reference,/^AGB-[A-F0-9]{32}$/);assert.deepEqual(created.rfq,input.rfq);
 assert.equal((await second.buyerAction(buyer,input,{owner:'expired-owner'})).reference,created.reference);
 assert.deepEqual((await second.page('buyer',buyer)).enquiries[0].rfq,input.rfq);
 await assert.rejects(second.buyerAction(buyer,{...input,rfq:{...input.rfq,specifications:'Changed requirements'}},{owner:'owner'}),e=>e.status===409);
 await assert.rejects(second.buyerAction('invalid-rfq-'+randomUUID(),{...createInput(),rfq:{...input.rfq,quantity:99}},{owner:'owner'}),/reviewed search/);
});

test("concurrent buyer and supplier replies never overwrite messages and enforce ownership and caps", async () => {
  const buyer = "buyer-" + randomUUID(),
    created = await first.buyerAction(buyer, createInput(), { owner: "owner" }),
    actor = {
      role: "supplier",
      accountId: evidence.supplierId,
      id: evidence.supplierId,
    };
  await Promise.all(
    Array.from({ length: 80 }, (_, i) =>
      i % 2
        ? first.supplierReply(
            evidence.supplierId,
            {
              enquiryId: created.id,
              requestId: "reply-request-" + String(i).padStart(4, "0"),
              message: "supplier-" + i,
              confirm: true,
            },
            actor,
          )
        : second.buyerAction(buyer, {
            action: "reply",
            id: created.id,
            requestId: "reply-request-" + String(i).padStart(4, "0"),
            message: "buyer-" + i,
            confirm: true,
          }),
    ),
  );
  let row = (await first.page("buyer", buyer)).enquiries[0];
  assert.equal(row.messages.length, 81);
  assert.equal(new Set(row.messages.map((m) => m.message)).size, 81);
  assert.equal((await second.page("buyer", "unrelated")).enquiries.length, 0);
  await assert.rejects(
    first.buyerAction("unrelated", {
      action: "reply",
      id: created.id,
      requestId: randomUUID(),
      confirm: true,
      message: "No access",
    }),
    (e) => e.status === 404,
  );
  await assert.rejects(
    first.supplierReply(
      "other",
      {
        enquiryId: created.id,
        requestId: randomUUID(),
        confirm: true,
        message: "No access",
      },
      actor,
    ),
    (e) => e.status === 403,
  );
  for (let i = 0; i < 19; i++)
    await first.supplierReply(
      evidence.supplierId,
      {
        enquiryId: created.id,
        requestId: randomUUID(),
        confirm: true,
        message: "cap-" + i,
      },
      actor,
    );
  row = (await first.page("buyer", buyer)).enquiries[0];
  assert.equal(row.messages.length, 100);
  await assert.rejects(
    second.buyerAction(buyer, {
      action: "reply",
      id: created.id,
      requestId: randomUUID(),
      confirm: true,
      message: "Overflow",
    }),
    (e) => e.status === 409,
  );
  const alerts = await a.pool.query(
    "SELECT count(*) AS count FROM agentibe_shared_jobs WHERE tenant_id=$1 AND queue='buyer_notification'",
    [buyer],
  );
  assert.equal(alerts.rows[0].count, "59");
});

test("database pages isolate supplier websites and use stable bounded cursors", async () => {
  const supplierId = "page-" + randomUUID(),
    service = new SharedEnquiries({
      store: a,
      resolveOffer: async () => ({ ...evidence, supplierId }),
    });
  for (let i = 0; i < 31; i++)
    await service.buyerAction("page-buyer-" + randomUUID(), createInput());
  const page = await service.page("supplier", supplierId);
  assert.equal(page.enquiries.length, 25);
  assert.equal(page.page.hasMore, true);
  const next = await service.page("supplier", supplierId, {
    cursor: page.page.nextCursor,
  });
  assert.equal(next.enquiries.length, 6);
  assert.equal(next.page.hasMore, false);
  assert.equal(
    new Set([...page.enquiries, ...next.enquiries].map((e) => e.id)).size,
    31,
  );
  assert.equal(
    (await service.page("supplier", supplierId, { websiteId: "another-site" }))
      .enquiries.length,
    0,
  );
  await assert.rejects(
    service.page("supplier", supplierId, { cursor: "9999999999999999999" }),
    /Invalid conversation page/,
  );
  await assert.rejects(
    service.page("supplier", supplierId, { limit: 100000 }),
    /Invalid conversation page/,
  );
});

test("pilot-only or unapproved supplier evidence cannot create conversations", async () => {
  for (const changes of [{ live: false }, { mode: "pilot_read_only" }]) {
    const service = new SharedEnquiries({
      store: a,
      resolveOffer: async () => ({ ...evidence, ...changes }),
    });
    await assert.rejects(
      service.buyerAction("blocked-" + randomUUID(), createInput()),
      (e) => e.status === 409,
    );
  }
});
