import { readNativeOrder, shopifyOrderQuery } from "./native-order-source.mjs";
import { randomBytes, createHash } from "node:crypto";
import { approvedUrl, createTransport } from "./connections/transport.mjs";
const fail = (message, status = 400) =>
  Object.assign(Error(message), { status });
const text = (v, label, max = 1000) => {
  if (typeof v !== "string" || !v.trim() || v.length > max || /[\r\n]/.test(v))
    throw fail(label + " required");
  return v.trim();
};
export class MerchantOperations {
  constructor({
    runtime,
    attribution,
    http,
    collection,
    production = false,
    clock = () => Date.now(),
  } = {}) {
    Object.assign(this, {
      runtime,
      attribution,
      http,
      collection,
      production,
      clock,
    });
    runtime.saleAttributionCheck = (row) => this.commercialCurrent(row);
    this.db = runtime.db;
    this.running = false;
    this.inFlight = new Set();
    this.db.exec(
      `CREATE INDEX IF NOT EXISTS merchant_pending_status ON merchant_events(status,integration_id,lease_until);CREATE TABLE IF NOT EXISTS merchant_order_sources(integration_id TEXT PRIMARY KEY,enabled INTEGER NOT NULL,data TEXT NOT NULL);CREATE TABLE IF NOT EXISTS merchant_order_checks(event_id TEXT PRIMARY KEY,attempts INTEGER NOT NULL DEFAULT 0,next_at INTEGER NOT NULL DEFAULT 0,status TEXT NOT NULL,code TEXT);CREATE TABLE IF NOT EXISTS merchant_order_cursor(id INTEGER PRIMARY KEY,cursor INTEGER NOT NULL);`,
    );
  }
  commercialCurrent(row) {
    try {
      const config = JSON.parse(row.config),
        binding = config.orderVerification;
      if (!binding) return false;
      const integration = this.attribution.integration(binding.integrationId),
        source = this.db
          .prepare(
            "SELECT data FROM merchant_order_sources WHERE integration_id=? AND enabled=1",
          )
          .get(integration.id);
      if (
        !source ||
        integration.account_id !== row.account_id ||
        integration.connection_id !== row.id
      )
        return false;
      const data = JSON.parse(
        this.attribution.open(source.data, "order-source:" + integration.id),
      );
      return (
        data.revision === binding.revision &&
        new URL(data.endpoint).origin === new URL(config.baseUrl).origin
      );
    } catch {
      return false;
    }
  }
  async checkSource(input, actor) {
    this.runtime.accounts.admin(actor);
    const key = "source:" + input.integrationId;
    if (this.inFlight.has(key) || this.inFlight.size >= 2)
      throw fail("Order confirmation checks are busy. Retry shortly.", 429);
    this.inFlight.add(key);
    try {
      return await this.readSourceProbe(input, actor);
    } finally {
      this.inFlight.delete(key);
    }
  }
  async readSourceProbe(input, actor) {
    this.runtime.accounts.admin(actor);
    if (input.confirm !== true)
      throw fail("Confirm this read-only known-order connection check");
    const integration = this.attribution.integration(input.integrationId),
      row = this.db
        .prepare(
          "SELECT data FROM merchant_order_sources WHERE integration_id=? AND enabled=1",
        )
        .get(integration.id);
    if (!row) throw fail("Configure an order source first");
    const config = JSON.parse(
        this.attribution.open(row.data, "order-source:" + integration.id),
      ),
      orderId = text(input.orderId, "Known order ID", 160),
      signal = AbortSignal.timeout(6000),
      send =
        this.http ||
        createTransport({
          origin: integration.origin,
          maxBytes: 65536,
          timeoutMs: 6000,
        });
    let result;
    if (config.kind === "shopify_admin") {
      const gid = /^\d{1,30}$/.test(orderId)
        ? "gid://shopify/Order/" + orderId
        : /^gid:\/\/shopify\/Order\/\d{1,30}$/.test(orderId)
          ? orderId
          : null;
      if (!gid) throw fail("Use a Shopify order ID");
      const response = await send(config.endpoint, {
        method: "POST",
        headers: { "X-Shopify-Access-Token": config.token },
        body: { query: shopifyOrderQuery, variables: { id: gid } },
        signal,
      });
      if (
        response.data?.errors?.length ||
        response.data?.data?.order?.id !== gid
      )
        throw fail("Shopify order read was not confirmed");
      result = { orderId, scope: "read_only_order_lookup" };
    } else {
      if (
        !/^[A-Za-z0-9_-]{1,160}$/.test(orderId) ||
        (config.kind === "woocommerce" && !/^\d{1,30}$/.test(orderId))
      )
        throw fail("Use a supported known order ID");
      const headers =
          config.kind === "woocommerce"
            ? {
                Authorization:
                  "Basic " +
                  Buffer.from(config.username + ":" + config.token).toString(
                    "base64",
                  ),
              }
            : {
                Authorization: "Bearer " + config.token,
                "X-Agentibe-Integration": integration.id,
              },
        url = new URL(config.endpoint + "/" + encodeURIComponent(orderId));
      if (config.kind === "woocommerce") url.searchParams.set("_fields", "id");
      else url.searchParams.set("event_type", "sale.paid");
      const response = await send(url.href, { method: "GET", headers, signal });
      if (
        config.kind === "woocommerce"
          ? String(response.data?.id) !== orderId
          : response.data?.schemaVersion !== "agentibe-order-confirmation-v1" ||
            response.data?.order?.orderId !== orderId
      )
        throw fail("The known order lookup did not match");
      result = { orderId, scope: "read_only_order_lookup" };
    }
    const current = this.db
      .prepare(
        "SELECT data FROM merchant_order_sources WHERE integration_id=? AND enabled=1",
      )
      .get(integration.id);
    if (current?.data !== row.data)
      throw fail("Order source changed during connection check");
    config.test = {
      status: "reachable",
      revision: config.revision,
      checkedAt: new Date(this.clock()).toISOString(),
      orderIdHash: createHash("sha256").update(orderId).digest("hex"),
    };
    this.db
      .prepare(
        "UPDATE merchant_order_sources SET data=? WHERE integration_id=? AND data=?",
      )
      .run(
        this.attribution.seal(
          JSON.stringify(config),
          "order-source:" + integration.id,
        ),
        integration.id,
        row.data,
      );
    return {
      ...result,
      status: "reachable",
      notice:
        "Read-only access confirmed. This check records no sale, commission or delivery.",
    };
  }
  async activate(input, actor) {
    this.runtime.accounts.admin(actor);
    if (input.confirm !== true)
      throw fail(
        "Confirm commercial referral activation. Buyers will pay on the supplier website.",
      );
    const integration = this.attribution.integration(input.integrationId),
      source = this.db
        .prepare(
          "SELECT data FROM merchant_order_sources WHERE integration_id=? AND enabled=1",
        )
        .get(integration.id);
    if (!source)
      throw fail("Approve a read-only order confirmation source first");
    const configuration = JSON.parse(
      this.attribution.open(source.data, "order-source:" + integration.id),
    );
    if (
      !this.collection?.enabled ||
      !this.collection.isCurrent(integration.account_id)
    )
      throw fail(
        "Supplier must authorise current automatic commission billing before commercial activation",
      );
    if (
      this.production &&
      this.collection.mandate(integration.account_id)?.mode !== "live"
    )
      throw fail(
        "Production commercial referrals require a live supplier commission mandate",
      );
    if (
      configuration.test?.status !== "reachable" ||
      configuration.test.revision !== configuration.revision ||
      Date.parse(configuration.test.checkedAt) < this.clock() - 86400000
    )
      throw fail(
        "Run a current read-only known-order source check before commercial activation",
      );
    const row = this.db
      .prepare("SELECT * FROM commerce_connections WHERE id=? AND account_id=?")
      .get(integration.connection_id, integration.account_id);
    if (!row) throw fail("Supplier connection not found");
    const site = this.runtime.siteReader(row.account_id, row.website_id),
      test =
        site &&
        this.runtime.dashboard.connectionSites(row.account_id, {
          websites: [site],
        })[0].test;
    if (test?.status !== "search_reachable" || test.sampleCount < 1)
      throw fail("A current matching product or service test is required");
    const authorityRef = text(input.authorityRef, "Website authority evidence"),
      acceptanceRef = text(
        input.acceptanceRef,
        "Connection and attribution acceptance evidence",
      ),
      account = this.runtime.accounts.account(row.account_id);
    if (!account.connections.some((c) => c.id === row.id))
      await this.runtime.accounts.attachConnection(
        row.account_id,
        row.id,
        { id: actor.id, role: "supplier", accountId: row.account_id },
        { websiteId: row.account_website_id },
      );
    await this.runtime.accounts.approve(
      row.account_id,
      { authorityRef, connectionId: row.id, acceptanceRef },
      actor,
    );
    this.runtime.publish(
      row.account_id,
      row.website_id,
      {
        evidenceRef: authorityRef,
        mediaDisplayApproved: input.mediaDisplayApproved === true,
        trackingApproved: true,
        orderVerification: {
          integrationId: integration.id,
          revision: configuration.revision,
        },
      },
      actor,
    );
    this.runtime.dashboard.notice(
      row.account_id,
      "Supplier referrals activated",
      "Eligible buyers can review offers and continue to checkout on your website. Commission follows confirmed attributed sales.",
      "commercial-activation:" + integration.id + ":" + configuration.revision,
    );
    return {
      active: true,
      checkout: "supplier_website",
      buyerPaymentsProcessed: false,
    };
  }
  snapshot(actor) {
    this.runtime.accounts.admin(actor);
    const connections = this.db
      .prepare(
        "SELECT id,account_id,website_id,config FROM commerce_connections ORDER BY rowid DESC LIMIT 200",
      )
      .all()
      .map((r) => ({
        id: r.id,
        supplierId: r.account_id,
        websiteId: r.website_id,
        origin: new URL(JSON.parse(r.config).baseUrl).origin,
      }));
    const integrations = this.db
      .prepare(
        "SELECT id,account_id,connection_id,origin,enabled FROM merchant_integrations ORDER BY rowid DESC LIMIT 200",
      )
      .all()
      .map((r) => {
        const source = this.db
          .prepare(
            "SELECT enabled,data FROM merchant_order_sources WHERE integration_id=?",
          )
          .get(r.id);
        let configuration = null;
        if (source) {
          const d = JSON.parse(
            this.attribution.open(source.data, "order-source:" + r.id),
          );
          configuration = {
            kind: d.kind || "universal_order_v1",
            enabled: source.enabled === 1,
            endpoint: d.endpoint,
            approvedAt: d.approvedAt,
            revision: d.revision,
            test: d.test
              ? { status: d.test.status, checkedAt: d.test.checkedAt }
              : null,
          };
        }
        return {
          id: r.id,
          supplierId: r.account_id,
          connectionId: r.connection_id,
          origin: r.origin,
          enabled: r.enabled === 1,
          orderSource: configuration,
        };
      });
    const events = this.db
      .prepare(
        "SELECT e.*,i.account_id,i.connection_id,j.attempts,j.next_at,j.status AS check_status,j.code FROM merchant_events e JOIN merchant_integrations i ON i.id=e.integration_id LEFT JOIN merchant_order_checks j ON j.event_id=e.id ORDER BY e.rowid DESC LIMIT 200",
      )
      .all()
      .map((r) => {
        const e = JSON.parse(this.attribution.open(r.data, r.id));
        return {
          id: r.id,
          integrationId: r.integration_id,
          supplierId: r.account_id,
          connectionId: r.connection_id,
          type: e.type,
          orderId: e.orderId || null,
          transactionId: e.transactionId || null,
          currency: e.currency || null,
          totalMinor: e.totalMinor ?? null,
          eligibleMinor: e.eligibleMinor ?? e.eligibleRefundMinor ?? null,
          status: r.status,
          checkStatus: r.check_status || "not_checked",
          attempts: r.attempts || 0,
          nextCheckAt: r.next_at ? new Date(r.next_at).toISOString() : null,
          code: r.code || null,
          evidenceRef: r.evidence || null,
        };
      });
    return {
      connections,
      integrations,
      events,
      limits: { connections: 200, events: 200 },
      buyerPaymentsProcessed: false,
    };
  }
  provision(input, actor) {
    this.runtime.accounts.admin(actor);
    if (input.confirm !== true)
      throw fail("Confirm creating a supplier sale-reporting integration");
    const secret = randomBytes(32).toString("hex"),
      result = this.attribution.provision(
        {
          accountId: input.supplierId,
          connectionId: input.connectionId,
          secret,
          evidenceRef: text(input.evidenceRef, "Website authority evidence"),
        },
        actor,
      );
    return {
      ...result,
      signingSecret: secret,
      notice:
        "Copy once into the supplier server secret configuration. This authenticates reports; it does not confirm a sale.",
    };
  }
  configureSource(input, actor) {
    this.runtime.accounts.admin(actor);
    if (input.confirm !== true)
      throw fail(
        "Confirm approval of this read-only order confirmation source",
      );
    const integration = this.attribution.integration(input.integrationId),
      kind = input.kind || "universal_order_v1";
    if (!["universal_order_v1", "woocommerce", "shopify_admin"].includes(kind))
      throw fail("Select a supported order confirmation source");
    if (
      kind === "shopify_admin" &&
      !new URL(integration.origin).hostname.endsWith(".myshopify.com")
    )
      throw fail(
        "Shopify Admin verification requires the registered myshopify.com store origin",
      );
    const endpoint = approvedUrl(
      kind === "shopify_admin"
        ? integration.origin + "/admin/api/2026-10/graphql.json"
        : text(input.endpoint, "Read-only order lookup endpoint", 2000),
    );
    if (
      endpoint.origin !== integration.origin ||
      endpoint.search ||
      endpoint.hash
    )
      throw fail(
        "Use an order lookup endpoint on this supplier website origin",
      );
    const token = text(
      input.token,
      "Dedicated read-only order lookup token",
      512,
    );
    if (token.length < 32)
      throw fail("Use a dedicated read-only token of at least 32 characters");
    const previous = this.db
        .prepare(
          "SELECT data FROM merchant_order_sources WHERE integration_id=?",
        )
        .get(integration.id),
      old =
        previous &&
        JSON.parse(
          this.attribution.open(
            previous.data,
            "order-source:" + integration.id,
          ),
        ),
      data = {
        kind,
        ...(kind === "woocommerce"
          ? {
              username: text(
                input.username,
                "WooCommerce read-only consumer key",
                200,
              ),
            }
          : {}),
        endpoint: endpoint.href.replace(/\/$/, ""),
        token,
        evidenceRef: text(input.evidenceRef, "Order-source approval evidence"),
        approvedBy: actor.id,
        approvedAt: new Date(this.clock()).toISOString(),
        revision: (old?.revision || 0) + 1,
      };
    this.db
      .prepare(
        "INSERT INTO merchant_order_sources VALUES(?,1,?) ON CONFLICT(integration_id) DO UPDATE SET enabled=1,data=excluded.data",
      )
      .run(
        integration.id,
        this.attribution.seal(
          JSON.stringify(data),
          "order-source:" + integration.id,
        ),
      );
    this.db
      .prepare(
        "UPDATE merchant_order_checks SET attempts=0,next_at=0,status='pending',code=NULL WHERE event_id IN (SELECT id FROM merchant_events WHERE integration_id=? AND status='awaiting_confirmation')",
      )
      .run(integration.id);
    return {
      configured: true,
      revision: data.revision,
      scope: "read_only_order_lookup",
      buyerPaymentsProcessed: false,
    };
  }
  disableSource(id, actor) {
    this.runtime.accounts.admin(actor);
    const r = this.db
      .prepare(
        "UPDATE merchant_order_sources SET enabled=0 WHERE integration_id=?",
      )
      .run(id);
    if (!r.changes) throw fail("Order source not found", 404);
    return { disabled: true };
  }
  async verify(eventId, actor) {
    this.runtime.accounts.admin(actor);
    if (this.inFlight.has(eventId) || this.inFlight.size >= 2)
      throw fail("Order confirmation checks are busy. Retry shortly.", 429);
    this.inFlight.add(eventId);
    try {
      return await this.verifySource(eventId, actor);
    } finally {
      this.inFlight.delete(eventId);
    }
  }
  async checkNow(eventId, actor) {
    try {
      const result = await this.verify(eventId, actor);
      this.db
        .prepare(
          "INSERT INTO merchant_order_checks(event_id,attempts,status) VALUES(?,1,'confirmed') ON CONFLICT(event_id) DO UPDATE SET attempts=attempts+1,status='confirmed',code=NULL",
        )
        .run(eventId);
      return result;
    } catch (error) {
      if (error.status !== 429)
        this.db
          .prepare(
            "INSERT INTO merchant_order_checks(event_id,attempts,status,code) VALUES(?,1,'needs_review','confirmation_requires_review') ON CONFLICT(event_id) DO UPDATE SET attempts=attempts+1,status='needs_review',code='confirmation_requires_review'",
          )
          .run(eventId);
      throw error;
    }
  }
  async verifySource(eventId, actor) {
    this.runtime.accounts.admin(actor);
    const row = this.db
      .prepare("SELECT * FROM merchant_events WHERE id=?")
      .get(eventId);
    if (!row) throw fail("Sale report not found", 404);
    if (row.status === "confirmed") return { confirmed: true, duplicate: true };
    if (row.status === "capture_reported")
      throw fail("A referral capture is not a purchase");
    const integration = this.attribution.integration(row.integration_id),
      source = this.db
        .prepare(
          "SELECT data FROM merchant_order_sources WHERE integration_id=? AND enabled=1",
        )
        .get(integration.id);
    if (!source)
      throw fail(
        "Configure an approved read-only order confirmation source first",
        409,
      );
    const config = JSON.parse(
        this.attribution.open(source.data, "order-source:" + integration.id),
      ),
      event = JSON.parse(this.attribution.open(row.data, row.id));
    if (
      (!config.kind || config.kind === "universal_order_v1") &&
      !/^[A-Za-z0-9_-]{1,160}$/.test(event.orderId || "")
    )
      throw fail("This order ID requires a platform-specific mapping", 409);
    const url = new URL(
      config.endpoint + "/" + encodeURIComponent(event.orderId),
    );
    if (url.origin !== integration.origin)
      throw fail("Order source origin changed");
    url.searchParams.set("event_type", event.type);
    if (event.type === "sale.refunded")
      url.searchParams.set("transaction_id", event.transactionId);
    const signal = AbortSignal.timeout(6000),
      send =
        this.http ||
        createTransport({
          origin: integration.origin,
          maxBytes: 65536,
          timeoutMs: 6000,
        });
    const response =
      config.kind && config.kind !== "universal_order_v1"
        ? {
            data: await readNativeOrder(config, event, {
              integration,
              runtime: this.runtime,
              http: this.http,
              signal,
              production: this.production,
            }),
          }
        : await send(url.href, {
            method: "GET",
            headers: {
              Authorization: "Bearer " + config.token,
              "X-Agentibe-Integration": integration.id,
            },
            signal,
          });
    const current = this.db
      .prepare(
        "SELECT data FROM merchant_order_sources WHERE integration_id=? AND enabled=1",
      )
      .get(integration.id);
    if (
      !current ||
      JSON.parse(
        this.attribution.open(current.data, "order-source:" + integration.id),
      ).revision !== config.revision
    )
      throw fail("Order source changed during verification", 409);
    const payload = response.data;
    if (
      payload?.schemaVersion !== "agentibe-order-confirmation-v1" ||
      payload.eventType !== event.type ||
      payload.order?.orderId !== event.orderId ||
      payload.reference !== event.reference
    )
      throw fail("Order confirmation identity or referral differs", 409);
    const evidence =
      "order-api:" +
      integration.id +
      ":v" +
      config.revision +
      ":" +
      createHash("sha256").update(JSON.stringify(payload)).digest("hex");
    return this.attribution.confirm(
      row.id,
      { order: payload.order, evidenceRef: evidence },
      actor,
    );
  }
  async manualConfirm(input, actor) {
    this.runtime.accounts.admin(actor);
    if (input.confirm !== true)
      throw fail("Confirm independently checking the order evidence");
    const result = await this.attribution.confirm(
      input.eventId,
      {
        order: input.order,
        evidenceRef: text(
          input.evidenceRef,
          "Authoritative evidence reference",
        ),
      },
      actor,
    );
    this.db
      .prepare(
        "INSERT INTO merchant_order_checks(event_id,status) VALUES(?,'confirmed') ON CONFLICT(event_id) DO UPDATE SET status='confirmed',code=NULL",
      )
      .run(input.eventId);
    return result;
  }
  retry(input, actor) {
    this.runtime.accounts.admin(actor);
    if (input.confirm !== true)
      throw fail(
        "Confirm rechecking this report against the approved order source",
      );
    text(input.reason, "Recheck reason");
    const row = this.db
      .prepare(
        "SELECT id FROM merchant_events WHERE id=? AND status IN ('awaiting_confirmation','confirming')",
      )
      .get(input.eventId);
    if (!row) throw fail("Only unconfirmed sale reports can be rechecked");
    this.db
      .prepare(
        "INSERT INTO merchant_order_checks(event_id,status) VALUES(?,'pending') ON CONFLICT(event_id) DO UPDATE SET status='pending',attempts=0,next_at=0,code=NULL",
      )
      .run(row.id);
    return { queued: true };
  }
  async processBatch() {
    if (this.running) return { processed: 0 };
    this.running = true;
    let processed = 0;
    try {
      const cursor =
          this.db
            .prepare("SELECT cursor FROM merchant_order_cursor WHERE id=1")
            .get()?.cursor || 0,
        query = this.db.prepare(
          "SELECT e.rowid AS position,e.id,coalesce(j.attempts,0) AS attempts FROM merchant_events e JOIN merchant_integrations i ON i.id=e.integration_id AND i.enabled=1 JOIN merchant_order_sources s ON s.integration_id=i.id AND s.enabled=1 LEFT JOIN merchant_order_checks j ON j.event_id=e.id WHERE e.rowid>? AND (e.status='awaiting_confirmation' OR e.status='confirming' AND e.lease_until<?) AND coalesce(j.status,'pending') IN ('pending','retry') AND coalesce(j.next_at,0)<=? ORDER BY e.rowid LIMIT 5",
        );
      let rows = query.all(cursor, this.clock(), this.clock());
      if (!rows.length && cursor)
        rows = query.all(0, this.clock(), this.clock());
      this.db
        .prepare("INSERT OR REPLACE INTO merchant_order_cursor VALUES(1,?)")
        .run(rows.at(-1)?.position || 0);
      for (const row of rows) {
        processed++;
        try {
          await this.verify(row.id, {
            role: "admin",
            id: "approved-order-verifier",
          });
          this.db
            .prepare(
              "INSERT INTO merchant_order_checks VALUES(?, ?,0,'confirmed',NULL) ON CONFLICT(event_id) DO UPDATE SET status='confirmed',attempts=excluded.attempts,code=NULL",
            )
            .run(row.id, row.attempts + 1);
        } catch (error) {
          const temporary = [
              "timeout",
              "transport_error",
              "rate_limited",
              "supplier_error",
              "order_pending",
            ].includes(error.code),
            attempts = row.attempts + 1,
            retry = temporary && attempts < 6,
            code = temporary ? error.code : "confirmation_requires_review";
          this.db
            .prepare(
              "INSERT INTO merchant_order_checks VALUES(?,?,?,?,?) ON CONFLICT(event_id) DO UPDATE SET attempts=excluded.attempts,next_at=excluded.next_at,status=excluded.status,code=excluded.code",
            )
            .run(
              row.id,
              attempts,
              this.clock() + Math.min(3600000, 60000 * 2 ** attempts),
              retry ? "retry" : "needs_review",
              code,
            );
        }
      }
      return { processed };
    } finally {
      this.running = false;
    }
  }
}
