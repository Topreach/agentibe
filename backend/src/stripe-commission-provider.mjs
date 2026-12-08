import Stripe from "stripe";
import { createHash } from "node:crypto";
const idOf = (x) => (typeof x === "string" ? x : x?.id),
  fail = (s) => Error(s),
  digest = (x) => createHash("sha256").update(JSON.stringify(x)).digest("hex");
export function stripeMinorUnits(amount, currency) {
  if (!Number.isSafeInteger(amount) || amount < 0)
    throw fail("Invalid currency minor amount");
  const value =
    BigInt(amount) * (["ISK", "UGX"].includes(currency) ? 100n : 1n);
  if (value > BigInt(Number.MAX_SAFE_INTEGER))
    throw fail("Provider currency amount exceeds supported range");
  return Number(value);
}
export function ledgerMinorUnits(amount, currency) {
  if (!Number.isSafeInteger(amount) || amount < 0)
    throw fail("Invalid provider currency amount");
  const factor = ["ISK", "UGX"].includes(currency) ? 100 : 1;
  if (amount % factor)
    throw fail(
      "Provider amount includes an unsupported fraction of this currency",
    );
  return amount / factor;
}
/** B2B commission billing only. Never processes a buyer purchase or supplier payout. */
export class StripeCommissionProvider {
  constructor({
    db,
    journal=null,
    key,
    mode = "test",
    publicOrigin,
    allowLive = false,
    client,
  } = {}) {
    if (!["test", "live"].includes(mode) || (mode === "live" && !allowLive))
      throw fail("Live commission collection is not authorised");
    if (!client && !new RegExp("^(sk|rk)_" + mode + "_").test(key || ""))
      throw fail("Stripe key does not match billing mode");
    const origin = new URL(publicOrigin);
    if (
      origin.protocol !== "https:" ||
      origin.username ||
      origin.password ||
      origin.pathname !== "/" ||
      origin.search ||
      origin.hash
    )
      throw fail("Billing requires the configured HTTPS application origin");
    this.db = db;this.journal=journal;
    this.mode = mode;
    this.origin = origin.origin;
    this.checkoutOrigins = ["https://checkout.stripe.com"];
    this.client =
      client ||
      new Stripe(key, {
        apiVersion: "2026-11-18.endive",
        maxNetworkRetries: 1,
        timeout: 8000,
      });
    if(!journal)this.db.exec(
      "CREATE TABLE IF NOT EXISTS stripe_commission_journal(request_key TEXT PRIMARY KEY,fingerprint TEXT NOT NULL,data TEXT NOT NULL);",
    );
  }
  toLedger(amount, currency) {
    return ledgerMinorUnits(amount, currency);
  }
  checkpoint(signal) {
    signal?.throwIfAborted();
  }
  checkMode(object) {
    if (object?.livemode !== (this.mode === "live"))
      throw fail("Stripe response mode differs from configured billing mode");
    return object;
  }
  entry(key){if(this.journal)return this.journal.entry(key);return this.db.prepare('SELECT fingerprint,data FROM stripe_commission_journal WHERE request_key=?').get(key);}
  read(key) {
    if(this.journal)return this.journal.entry(key).then(row=>row?JSON.parse(row.data):null);
    const row = this.db
      .prepare("SELECT data FROM stripe_commission_journal WHERE request_key=?")
      .get(key);
    return row ? JSON.parse(row.data) : null;
  }
  save(key, fingerprint, data) {
    if(this.journal)return this.journal.save(key,fingerprint,data);
    this.db
      .prepare(
        "INSERT INTO stripe_commission_journal VALUES(?,?,?) ON CONFLICT(request_key) DO UPDATE SET data=excluded.data WHERE fingerprint=excluded.fingerprint",
      )
      .run(key, fingerprint, JSON.stringify(data));
  }
  async createSetup(req, { signal } = {}) {
    this.checkpoint(signal);
    const customer = await this.client.customers.create(
      { metadata: { agentibeSupplier: req.metadata.supplierId } },
      { idempotencyKey: req.idempotencyKey + ":customer" },
    );
    this.checkMode(customer);
    this.checkpoint(signal);
    const session = await this.client.checkout.sessions.create(
      {
        mode: "setup",
        customer: customer.id,
        payment_method_types: ["card"],
        metadata: req.metadata,
        setup_intent_data: { usage: "off_session", metadata: req.metadata },
        success_url:
          this.origin + "/supplier/dashboard?tab=sales&billing=return",
        cancel_url:
          this.origin + "/supplier/dashboard?tab=sales&billing=cancel",
      },
      { idempotencyKey: req.idempotencyKey },
    );
    this.checkMode(session);
    return { id: session.id, url: session.url };
  }
  async retrieveSetup(id, { signal } = {}) {
    this.checkpoint(signal);
    const session = this.checkMode(
      await this.client.checkout.sessions.retrieve(id, {
        expand: ["setup_intent"],
      }),
    );
    const intent = session.setup_intent;
    if (
      session.mode !== "setup" ||
      session.status !== "complete" ||
      !intent ||
      typeof intent === "string" ||
      intent.status !== "succeeded" ||
      intent.usage !== "off_session" ||
      idOf(intent.customer) !== idOf(session.customer) ||
      intent.metadata?.supplierId !== session.metadata?.supplierId ||
      intent.metadata?.setupId !== session.metadata?.setupId
    )
      throw fail("Stripe has not confirmed this supplier setup");
    this.checkMode(intent);
    this.checkpoint(signal);
    if (
      !(await this.checkMandate(
        {
          customerId: idOf(session.customer),
          paymentMethodId: idOf(intent.payment_method),
        },
        { signal },
      ))
    )
      throw fail("Saved payment method is not attached to this supplier");
    return {
      status: "succeeded",
      supplierId: session.metadata.supplierId,
      setupId: session.metadata.setupId,
      mode: this.mode,
      customerId: idOf(session.customer),
      paymentMethodId: idOf(intent.payment_method),
    };
  }
  async checkMandate({ customerId, paymentMethodId }, { signal } = {}) {
    this.checkpoint(signal);
    const method = this.checkMode(
      await this.client.paymentMethods.retrieve(paymentMethodId),
    );
    return method.type === "card" && idOf(method.customer) === customerId;
  }
  async createInvoice(req, { signal } = {}) {
    if (
      !Number.isSafeInteger(req.amountMinor) ||
      req.amountMinor < 1 ||
      !/^[A-Z]{3}$/.test(req.currency)
    )
      throw fail("Invalid commission statement subtotal");
    const amount = stripeMinorUnits(req.amountMinor, req.currency),
      fingerprint = digest(req),
      old = await this.entry(req.idempotencyKey);
    if (old) {
      if (old.fingerprint !== fingerprint)
        throw fail("Commission request conflicts with its original snapshot");
      const saved = JSON.parse(old.data);
      if (saved.invoiceId) return { id: saved.invoiceId };
      throw fail("Prior Stripe submission requires reconciliation");
    }
    const data = { request: req, stage: "planned", at: Date.now() };
    await this.save(req.idempotencyKey, fingerprint, data);
    this.checkpoint(signal);
    const invoice = this.checkMode(
      await this.client.invoices.create(
        {
          customer: req.customerId,
          currency: req.currency.toLowerCase(),
          collection_method: "charge_automatically",
          auto_advance: false,
          pending_invoice_items_behavior: "exclude",
          default_payment_method: req.paymentMethodId,
          automatic_tax: { enabled: false },
          metadata: { ...req.metadata, agentibeRequest: req.idempotencyKey },
          description: "Agentibe attributed-sale commission",
        },
        { idempotencyKey: req.idempotencyKey + ":invoice" },
      ),
    );
    data.invoiceId = invoice.id;
    data.stage = "draft";
    await this.save(req.idempotencyKey, fingerprint, data);
    this.checkpoint(signal);
    await this.client.invoiceItems.create(
      {
        invoice: invoice.id,
        customer: req.customerId,
        currency: req.currency.toLowerCase(),
        amount,
        discountable: false,
        description:
          "Verified attributed-sale commission · " + req.metadata.statementId,
      },
      { idempotencyKey: req.idempotencyKey + ":item" },
    );
    this.checkpoint(signal);
    const final = this.checkMode(
      await this.client.invoices.finalizeInvoice(
        invoice.id,
        { auto_advance: false },
        { idempotencyKey: req.idempotencyKey + ":finalize" },
      ),
    );
    if (
      final.total !== amount ||
      final.amount_due !== amount ||
      final.starting_balance !== 0 ||
      final.currency !== req.currency.toLowerCase() ||
      idOf(final.customer) !== req.customerId ||
      final.status !== "open" ||
      final.auto_advance !== false
    )
      throw fail("Stripe invoice differs from the frozen commission subtotal");
    data.stage = "ready";
    await this.save(req.idempotencyKey, fingerprint, data);
    this.checkpoint(signal);
    data.stage = "payment_submitted";
    await this.save(req.idempotencyKey, fingerprint, data);
    try {
      await this.client.invoices.pay(
        invoice.id,
        { payment_method: req.paymentMethodId, off_session: true },
        { idempotencyKey: req.idempotencyKey + ":pay" },
      );
    } catch (error) {
      if (error.type !== "StripeCardError") throw error;
    }
    return { id: invoice.id };
  }
  async findInvoice(key, { signal } = {}) {
    this.checkpoint(signal);
    const journal = await this.read(key);
    if (journal?.invoiceId) return { id: journal.invoiceId };
    if (!journal) return null;
    const results = await this.client.invoices.search({
      query:
        "metadata['agentibeRequest']:'" +
        key.replace(/[^a-zA-Z0-9_-]/g, "") +
        "'",
      limit: 2,
    });
    if (results.data.length !== 1) return null;
    const invoice = this.checkMode(results.data[0]),
      req = journal.request;
    if (
      invoice.metadata?.statementId !== req.metadata.statementId ||
      invoice.metadata?.supplierId !== req.metadata.supplierId ||
      idOf(invoice.customer) !== req.customerId
    )
      throw fail("Stripe recovery invoice identity mismatch");
    journal.invoiceId = invoice.id;
    await this.save(key, digest(req), journal);
    return { id: invoice.id };
  }
  async retrieveInvoice(id, { signal } = {}) {
    this.checkpoint(signal);
    const invoice = this.checkMode(await this.client.invoices.retrieve(id));
    const key = invoice.metadata?.agentibeRequest,
      journal = key && await this.read(key),
      req = journal?.request;
    if (
      !req ||
      invoice.id !== journal.invoiceId ||
      invoice.total !== stripeMinorUnits(req.amountMinor, req.currency) ||
      invoice.currency !== req.currency.toLowerCase() ||
      idOf(invoice.customer) !== req.customerId ||
      invoice.metadata?.statementId !== req.metadata.statementId ||
      invoice.metadata?.supplierId !== req.metadata.supplierId ||
      invoice.auto_advance !== false
    )
      throw fail("Stripe invoice does not match its local immutable statement");
    let status = invoice.status === "open" ? "open" : "reconciliation_required",
      transactionId = null;
    const payments = await this.client.invoicePayments.list({
      invoice: id,
      limit: 10,
    });
    this.checkpoint(signal);
    if (invoice.status === "paid") {
      const paid = payments.data.filter((p) => p.status === "paid");
      if (payments.has_more || paid.length !== 1)
        throw fail(
          "Stripe payment allocation requires operator reconciliation",
        );
      const payment = this.checkMode(paid[0]);
      if (
        idOf(payment.invoice) !== id ||
        payment.currency !== req.currency.toLowerCase() ||
        payment.amount_paid !==
          stripeMinorUnits(req.amountMinor, req.currency) ||
        payment.payment?.type !== "payment_intent"
      )
        throw fail("Stripe invoice payment evidence differs from statement");
      const intent = this.checkMode(
        await this.client.paymentIntents.retrieve(
          idOf(payment.payment.payment_intent),
          { expand: ["latest_charge"] },
        ),
      );
      const charge = intent.latest_charge;
      if (
        intent.status !== "succeeded" ||
        intent.amount_received !==
          stripeMinorUnits(req.amountMinor, req.currency) ||
        intent.currency !== req.currency.toLowerCase() ||
        idOf(intent.customer) !== req.customerId ||
        !charge ||
        typeof charge === "string" ||
        charge.refunded ||
        charge.amount_refunded > 0 ||
        charge.disputed ||
        charge.status !== "succeeded"
      )
        throw fail("Stripe charge is incomplete, refunded or disputed");
      status = "paid";
      transactionId = payment.id;
    } else if (journal.stage === "payment_submitted") {
      const open = payments.data.find(
        (p) => p.payment?.type === "payment_intent",
      );
      if (open) {
        const intent = this.checkMode(
          await this.client.paymentIntents.retrieve(
            idOf(open.payment.payment_intent),
          ),
        );
        if (intent.status === "requires_action") status = "requires_action";
        else if (
          intent.status === "requires_payment_method" &&
          intent.last_payment_error
        )
          status = "failed";
        else if (intent.status === "processing") status = "processing";
      }
    }
    return {
      id: invoice.id,
      customerId: idOf(invoice.customer),
      currency: invoice.currency.toUpperCase(),
      amountMinor: ledgerMinorUnits(invoice.total, req.currency),
      amountPaidMinor: ledgerMinorUnits(invoice.amount_paid, req.currency),
      statementId: invoice.metadata.statementId,
      supplierId: invoice.metadata.supplierId,
      mode: this.mode,
      attemptKey: key,
      status,
      transactionId,
      retryable: false,
    };
  }
  async retryInvoice() {
    throw fail(
      "Stripe failed payments require a new verified payment method and operator reconciliation; no automatic replacement charge is created",
    );
  }
}
export function configuredStripeProvider({ db, env = process.env } = {}) {
  if (
    env.AGENTIBE_COMMISSION_PROVIDER !== "stripe" ||
    !env.AGENTIBE_STRIPE_SECRET_KEY
  )
    return {};
  const mode = env.AGENTIBE_STRIPE_MODE || "test",
    provider = new StripeCommissionProvider({
      db,
      key: env.AGENTIBE_STRIPE_SECRET_KEY,
      mode,
      publicOrigin: env.AGENTIBE_PUBLIC_ORIGIN,
      allowLive: env.AGENTIBE_ALLOW_LIVE_COMMISSION === "true",
    });
  return { ["stripe_" + mode]: provider };
}
