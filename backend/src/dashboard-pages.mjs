import { createHash } from "node:crypto";
const collections = {
  orders: "Orders",
  reviews: "Reviews",
  commissionLedger: "Commission entries",
  commissionPayments: "Commission collections",
  supplierInvoices: "Commission invoices",
  cases: "Admin queries",
  supportTickets: "Support cases",
  notifications: "Notifications",
  deliveryUpdates: "Fulfilment updates",
  reviewResponses: "Review responses",
};
const key = (row) =>
  String(
    row.id ??
      row.key ??
      createHash("sha256").update(JSON.stringify(row)).digest("hex"),
  );
const fail = (message) => {
  throw Object.assign(Error(message), { status: 400 });
};
function page(rows, cursor, limit) {
  const ordered = [...rows].reverse();
  let start = 0;
  if (cursor) {
    if (
      typeof cursor !== "string" ||
      cursor.length > 1000 ||
      !/^[A-Za-z0-9_-]+$/.test(cursor)
    )
      fail("Invalid dashboard page cursor.");
    let id;
    try {
      id = JSON.parse(Buffer.from(cursor, "base64url").toString()).id;
    } catch {
      fail("Invalid dashboard page cursor.");
    }
    if (typeof id !== "string") fail("Invalid dashboard page cursor.");
    const index = ordered.findIndex((row) => key(row) === id);
    if (index < 0)
      throw Object.assign(
        Error("This page changed. Return to the newest page."),
        { status: 409, code: "stale_dashboard_cursor" },
      );
    start = index + 1;
  }
  const items = ordered.slice(start, start + limit),
    hasMore = start + items.length < ordered.length;
  return {
    items,
    meta: {
      total: rows.length,
      returned: items.length,
      hasMore,
      nextCursor: hasMore
        ? Buffer.from(JSON.stringify({ id: key(items.at(-1)) })).toString(
            "base64url",
          )
        : null,
    },
  };
}
const totals = (rows, field) => {
  const values = new Map();
  for (const row of rows) {
    if (
      !/^[A-Z]{3}$/.test(row.currency || "") ||
      !Number.isSafeInteger(row[field])
    )
      continue;
    values.set(
      row.currency,
      (values.get(row.currency) || 0n) + BigInt(row[field]),
    );
  }
  return [...values].map(([currency, minor]) => ({
    currency,
    minor: minor.toString(),
  }));
};
export function paginateDashboard(
  input,
  { cursors = {}, websiteId = null, limit = 25, now = Date.now() } = {},
) {
  if (
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > 100 ||
    !cursors ||
    typeof cursors !== "object" ||
    Array.isArray(cursors) ||
    Object.keys(cursors).some(
      (k) =>
        !(k in collections) &&
        !["growthReports", "competitionJobs", "competitionReports"].includes(k),
    )
  )
    fail("Invalid dashboard pagination options.");
  let data = { ...input, growth: { ...input.growth } };
  if (websiteId) {
    const connection = (data.connections || []).find((c) => c.id === websiteId);
    if (!connection) fail("Unknown website.");
    const ids = new Set([websiteId]);
    for (const site of data.account?.websites || []) {
      try {
        if (new URL(site.url).origin === new URL(connection.url).origin)
          ids.add(site.id);
      } catch {}
    }
    const orders = (data.orders || []).filter(
        (o) =>
          ids.has(o.websiteId) ||
          o.lines?.some((line) => ids.has(line.websiteId)),
      ),
      keys = new Set(orders.map((o) => o.key));
    data = {
      ...data,
      orders,
      reviews: (data.reviews || []).filter(
        (r) =>
          keys.has(r.orderKey) ||
          orders.some((o) => o.supplierOrderId === r.orderId),
      ),
      commissionLedger: (data.commissionLedger || []).filter((r) =>
        keys.has(r.orderKey),
      ),
      commissionPayments: (data.commissionPayments || []).filter((r) =>
        keys.has(r.orderKey),
      ),
    };
  }
  const recent = (data.orders || []).filter(
    (o) => Date.parse(o.paidAt) >= now - 30 * 86400000,
  );
  data.dashboardSummary = {
    websiteId,
    sales: totals(data.orders || [], "totalMinor"),
    commission: totals(data.commissionLedger || [], "amountMinor"),
    revenue30: totals(recent, "totalMinor"),
    activeOrders: (data.orders || []).filter(
      (o) =>
        o.status !== "refunded" &&
        o.status !== "completed" &&
        o.fulfillment !== "confirmed",
    ).length,
    unreadNotifications: (data.notifications || []).filter((n) => !n.read)
      .length,
  };
  data.collectionPages = {};
  for (const [name, label] of Object.entries(collections)) {
    let result;
    try {
      result = page(data[name] || [], cursors[name], limit);
    } catch (error) {
      error.collection = name;
      throw error;
    }
    data[name] = result.items;
    data.collectionPages[name] = { ...result.meta, label };
  }
  for (const [name, field, label] of [
    ["growthReports", "reports", "Business reports"],
    ["competitionJobs", "competitionJobs", "Comparison jobs"],
    ["competitionReports", "competitorReports", "Comparison reports"],
  ]) {
    let result;
    try {
      result = page(data.growth[field] || [], cursors[name], limit);
    } catch (error) {
      error.collection = name;
      throw error;
    }
    data.growth[field] = result.items;
    data.collectionPages[name] = { ...result.meta, label };
  }
  return data;
}
export function dashboardCursors(params) {
  const cursors = {};
  for (const name of [
    ...Object.keys(collections),
    "growthReports",
    "competitionJobs",
    "competitionReports",
  ]) {
    const value = params.get("page_" + name);
    if (value) cursors[name] = value;
  }
  return cursors;
}
