import test from "node:test";
import assert from "node:assert/strict";
import {
  paginateDashboard,
  dashboardCursors,
} from "../src/dashboard-pages.mjs";
function fixture() {
  return {
    account: { websites: [{ id: "primary", url: "https://a.example.com" }] },
    connections: [
      { id: "site-a", url: "https://a.example.com" },
      { id: "site-b", url: "https://b.example.com" },
    ],
    orders: Array.from({ length: 70 }, (_, i) => ({
      key: "o" + i,
      websiteId: i % 2 ? "primary" : "site-b",
      currency: "USD",
      totalMinor: 100,
      paidAt: new Date().toISOString(),
    })),
    commissionLedger: [
      {
        id: "l1",
        orderKey: "o1",
        currency: "USD",
        amountMinor: 9007199254740990,
      },
      {
        id: "l2",
        orderKey: "o3",
        currency: "USD",
        amountMinor: 9007199254740990,
      },
    ],
    notifications: Array.from({ length: 70 }, (_, i) => ({
      id: "n" + i,
      read: false,
    })),
    supplierInvoices: [],
    growth: { reports: [], competitionJobs: [], competitorReports: [] },
  };
}
test("all dashboard collections are bounded while totals remain global and exact", () => {
  const input = fixture(),
    result = paginateDashboard(input);
  assert.equal(result.orders.length, 25);
  assert.equal(result.notifications.length, 25);
  assert.equal(result.dashboardSummary.unreadNotifications, 70);
  assert.equal(result.dashboardSummary.sales[0].minor, "7000");
  assert.equal(
    result.dashboardSummary.commission[0].minor,
    "18014398509481980",
  );
  assert.equal(input.orders.length, 70);
  assert.ok(result.collectionPages.orders.hasMore);
});
test("website pagination scopes order and commission records before computing totals", () => {
  const result = paginateDashboard(fixture(), { websiteId: "site-a" });
  assert.ok(result.orders.every((o) => o.websiteId === "primary"));
  assert.equal(result.collectionPages.orders.total, 35);
  assert.equal(result.dashboardSummary.sales[0].minor, "3500");
  assert.equal(
    result.dashboardSummary.commission[0].minor,
    "18014398509481980",
  );
  assert.equal(result.collectionPages.notifications.total, 70);
});
test("collection cursors remain independent and new records do not duplicate older pages", () => {
  const input = fixture(),
    first = paginateDashboard(input),
    cursors = { orders: first.collectionPages.orders.nextCursor };
  input.orders.push({ key: "new", currency: "USD", totalMinor: 100 });
  const next = paginateDashboard(input, { cursors });
  assert.ok(
    next.orders.every(
      (o) => !first.orders.some((first) => first.key === o.key),
    ),
  );
  assert.ok(!next.orders.some((o) => o.key === "new"));
  assert.equal(next.notifications[0].id, first.notifications[0].id);
  assert.deepEqual(
    dashboardCursors(
      new URLSearchParams({
        page_orders: cursors.orders,
        not_a_collection: "no",
      }),
    ),
    cursors,
  );
});
test("invalid and stale cursors fail explicitly rather than returning misleading pages", () => {
  assert.throws(
    () => paginateDashboard(fixture(), { websiteId: "unknown" }),
    /Unknown website/,
  );
  assert.throws(
    () => paginateDashboard(fixture(), { cursors: { orders: "!invalid" } }),
    /cursor/,
  );
  const cursor = Buffer.from(JSON.stringify({ id: "deleted" })).toString(
    "base64url",
  );
  assert.throws(
    () => paginateDashboard(fixture(), { cursors: { orders: cursor } }),
    (e) => e.status === 409,
  );
});
