import { adminRoles } from "./admin-auth.mjs";
const deny = () => {
  throw Object.assign(
    Error("Your operator role does not permit this action."),
    { status: 403 },
  );
};
export function authorizeAdminRequest(user, path, method, input = {}) {
  const role = user.operatorRole || "owner",
    permissions = adminRoles[role] || [];
  const require = (area) => {
    if (!permissions.includes(area)) deny();
  };
  if (path === "/api/admin/dashboard") return require("overview");
  if (
    path === "/api/admin/security" ||
    path === "/api/admin/activity" ||
    path === "/api/admin/reauth"
  )
    return;
  if (path === "/api/admin/operators") {
    if (role !== "owner") deny();
    return;
  }
  if (method === "GET") {
    const area = {
      "/api/admin/suppliers": "suppliers",
      "/api/admin/interests": "support",
      "/api/admin/configuration": "configuration",
      "/api/admin/readiness": "configuration",
      "/api/admin/monitoring": "configuration",
      "/api/admin/collection": "finance",
      "/api/admin/commission-rates": "finance",
      "/api/admin/email": "email",
      "/api/admin/merchant-attribution": "attribution",
    }[path];
    if (!area) deny();
    return require(area);
  }
  if (
    method === "POST" &&
    path === "/api/admin/configuration" &&
    input.action === "preview_template"
  ) {
    require("configuration");
    return;
  }
  if (method !== "POST" || role === "auditor") deny();
  if (path === "/api/admin/interests") return require("support");
  if (path === "/api/admin/configuration") {
    require("configuration");
    if (input.action !== "preview_template" && role !== "owner") deny();
    return;
  }
  if (["/api/admin/collection","/api/admin/commission-rates"].includes(path)) return require("finance");
  if (path === "/api/admin/email") {
    require("email");
    if (
      !["queue_case_reply", "reply_inbound"].includes(input.action) &&
      role !== "owner"
    )
      deny();
    return;
  }
  if (path === "/api/admin/merchant-attribution") {
    if (["verify", "confirm_manual", "retry"].includes(input.action))
      return require("finance");
    return require("connections");
  }
  if (path === "/api/admin/action") {
    const area = {
      reply: "support",
      query_supplier: "queries",
      supplier_status: "connections",
      resolve_query: "connections",
      pilot_approve: "connections",
      pilot_activate: "connections",
      pilot_pause: "connections",
      review_moderate: "reviews",
      receipt: "finance",
    }[input.action];
    if (!area) deny();
    return require(area);
  }
  deny();
}
export function scopedAdminSnapshot(snapshot, user) {
  const can = (area) =>
    (adminRoles[user.operatorRole || "owner"] || []).includes(area);
  return {
    ...snapshot,
    reviewReplies: can("reviews") ? snapshot.reviewReplies : [],
    buyers: can("buyers") ? snapshot.buyers : [],
    support: can("support") ? snapshot.support : [],
    supplierQueries: can("queries") ? snapshot.supplierQueries : [],
    pilotReviews: can("connections") ? snapshot.pilotReviews : [],
    reviews: can("reviews") ? snapshot.reviews : [],
    audit: can("audit") ? snapshot.audit : [],
    finance: can("finance")
      ? snapshot.finance
      : { totals: [], orders: [], payments: [], invoices: [] },
  };
}
