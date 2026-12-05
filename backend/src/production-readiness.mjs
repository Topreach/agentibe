import { googleConfiguration } from "./google-login.mjs";
import { credentials } from "./ai.mjs";
/** Configuration checks only; never substitutes for external service or device acceptance. */
export async function productionReadiness(
  ops,
  {
    env = process.env,
    keyProvider = credentials,
    googleProvider = googleConfiguration,
  } = {},
) {
  const checks = [],
    add = (id, label, status, detail) =>
      checks.push({ id, label, status, detail });
  let origin = null;
  try {
    const u = new URL(
      env.AGENTIBE_PUBLIC_ORIGIN ||
        ops.configuration.read("general").data.publicUrl,
    );
    if (
      u.protocol === "https:" &&
      !u.username &&
      !u.password &&
      u.pathname === "/" &&
      !u.search &&
      !u.hash
    )
      origin = u.origin;
  } catch {}
  add(
    "public_origin",
    "HTTPS application origin",
    origin ? "configured" : "configuration_required",
    origin
      ? "Configured. Validate Cloudflare, proxy headers and sign-in callbacks on the public domain."
      : "Set the public HTTPS origin before sending recovery or verification links.",
  );
  let ai = false;
  try {
    ai = !!(await keyProvider());
  } catch {}
  add(
    "openai",
    "OpenAI access",
    ai ? "configured" : "configuration_required",
    ai
      ? "Credential available; model access, quota and response accuracy still require a live check."
      : "Configure the existing authorised OpenAI credential securely.",
  );
  const mail = ops.configuration.mailStatus(),
    smtp = ops.configuration.read("smtp").data;
  add(
    "outgoing_email",
    "Outgoing email and account links",
    mail.outboundEnabled && smtp?.verification?.status === "verified"
      ? "configured"
      : "configuration_required",
    "Verified SMTP and outgoing permission are required. Confirm a real message arrives and reset/verification links work.",
  );
  add(
    "incoming_email",
    "Incoming support email",
    mail.inboundEnabled ? "configured" : "configuration_required",
    "Connect the signed receiving relay and test authenticated replies, unknown-sender triage and bounce events.",
  );
  let googleConfigured = false;
  try {
    googleConfigured = (await googleProvider()).configured === true;
  } catch {}
  add(
    "google",
    "Buyer Google sign-in",
    googleConfigured ? "configured" : "configuration_required",
    "Buyer only. Confirm the live authorised redirect URI and account linking; admin and supplier sign-in remain separate.",
  );
  const providers = Object.keys(ops.collection?.providers || {});
  add(
    "commission_provider",
    "Supplier commission provider",
    providers.length ? "configured" : "configuration_required",
    providers.length
      ? "Provider loaded; collection still requires admin enablement, eligible business account, supplier mandate and sandbox validation."
      : "No provider loaded. Collection remains disabled until a provider is selected and configured.",
  );
  const collection = ops.collection;
  add(
    "commission_collection",
    "Automatic commission collection",
    collection?.enabled ? "enabled" : "disabled",
    collection?.enabled
      ? "Enabled for eligible mandates. Reconcile provider confirmations, refunds and dispute holds."
      : "Disabled. Buyer checkout remains on the supplier website.",
  );
  const orderSources=ops.merchantOperations?.db.prepare('SELECT COUNT(*) AS n FROM merchant_order_sources s JOIN merchant_integrations i ON i.id=s.integration_id WHERE s.enabled=1 AND i.enabled=1').get().n||0;
  add('supplier_checkout','Supplier-site order confirmation',orderSources?'configured':'configuration_required',orderSources+' approved reporting/order-source connections. Test each supplier checkout, paid-order report, refund and fulfilment evidence. No buyer payment is processed here.');
  const push = ops.push;
  add(
    "push",
    "Opt-in device notifications",
    push?.configured && push?.enabled ? "configured" : "configuration_required",
    "Set VAPID keys and subject, explicitly enable delivery, then test buyer and seller devices, logout and expired sessions.",
  );
  const count = ops.suppliers.db
      .prepare("SELECT COUNT(*) AS n FROM supplier_users")
      .get().n,
    verified = ops.suppliers.db
      .prepare(
        "SELECT COUNT(*) AS n FROM supplier_users u JOIN supplier_email_verifications v ON v.user_id=u.id AND v.email=u.email",
      )
      .get().n;
  add(
    "supplier_email",
    "Supplier company-email verification",
    count === verified ? "verified" : "action_required",
    verified +
      " of " +
      count +
      " registered supplier inboxes verified. Website authority is a separate approval.",
  );
  const adminAuth=ops.adminAuth,adminCount=adminAuth?.db.prepare('SELECT COUNT(*) AS n FROM admin_identity WHERE active=1').get().n||0,mfaCount=adminAuth?.db.prepare('SELECT COUNT(*) AS n FROM admin_identity i JOIN admin_factors f ON f.user_id=i.user_id WHERE i.active=1').get().n||0;
  add('admin_access','Private administrator security',adminAuth?.requireMfa&&adminCount>0&&adminCount===mfaCount?'configured':'configuration_required',adminCount+' active operators; '+mfaCount+' authenticators enrolled. Production requires NODE_ENV=production, first-login authenticator setup and safely stored recovery codes. Role restrictions and one-use recovery are implemented; verify NTP, recovery email and operator permissions before release.');
  add(
    "storage",
    "Data storage and deployment concurrency",
    "limited",
    "PostgreSQL shared-record and leased-worker components, a verified snapshot importer and local component load/failover tests are available. The active application still uses SQLite and the account JSON store with one writer. Runtime cutover, business-handler integration and full authenticated multi-server load/failover remain unfinished; component test results do not certify the active application.",
  );
  add(
    "backup",
    "Backup and recovery",
    "validation_required",
    "Use the offline backup/verify/restore tools. Store copies on encrypted restricted storage and prove a restoration on a separate instance.",
  );
  add(
    "pilot",
    "Real supplier and checkout acceptance",
    "validation_required",
    "Run an authorised ecommerce supplier and service supplier through search, media, grounded answers, handoff, paid order, partial refund and outage recovery.",
  );
  add(
    "releases",
    "Native apps and store releases",
    "development_required",
    "Web/PWA and extension packages exist. Native desktop/mobile binaries, platform signing, real-device acceptance and Chrome/Edge/App Store/Play approvals are separate deliverables.",
  );
  add(
    "social",
    "Authorised social platform integrations",
    "development_required",
    "Current social profiles are links. Review import and account integrations require platform APIs, permissions and provider approval.",
  );
  return {
    checkedAt: new Date().toISOString(),
    scope: "Configuration inspection; no external requests or payment attempts",
    checks,
    configurationReady: !checks.some(
      (c) => c.status === "configuration_required",
    ),
    productionCertified: false,
  };
}
