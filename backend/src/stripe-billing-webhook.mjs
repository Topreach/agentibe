import Stripe from "stripe";
const idOf = (v) => (typeof v === "string" ? v : v?.id);
/** Verify raw bytes before trusting an event. Re-fetch objects; event bodies never create ledger receipts. */
export async function stripeBillingWebhook(
  ops,
  raw,
  signature,
  { secret = process.env.AGENTIBE_STRIPE_WEBHOOK_SECRET } = {},
) {
  if (!secret)
    throw Object.assign(Error("Stripe billing webhook is not configured"), {
      status: 503,
    });
  let event;
  try {
    event = Stripe.webhooks.constructEvent(raw, signature, secret, 300);
  } catch {
    throw Object.assign(Error("Invalid billing webhook signature"), {
      status: 400,
    });
  }
  const providerId = event.livemode ? "stripe_live" : "stripe_test",
    provider = ops.collection.providers[providerId];
  if (
    !provider ||
    provider.mode !== (event.livemode ? "live" : "test") ||
    event.account
  )
    throw Object.assign(
      Error("Billing webhook provider account or mode mismatch"),
      { status: 400 },
    );
  ops.db.exec(
    "CREATE TABLE IF NOT EXISTS stripe_billing_events(id TEXT PRIMARY KEY,status TEXT NOT NULL,at INTEGER NOT NULL);",
  );
  const prior = ops.db
    .prepare("SELECT status FROM stripe_billing_events WHERE id=?")
    .get(event.id);
  if (prior?.status === "processed") return { received: true, duplicate: true };
  let invoiceIds = [],
    charge = null;
  if (
    [
      "invoice.paid",
      "invoice.payment_failed",
      "invoice.updated",
      "invoice.voided",
      "invoice.marked_uncollectible",
    ].includes(event.type)
  )
    invoiceIds = [event.data.object.id];
  else if (
    event.type === "charge.refunded" ||
    event.type.startsWith("charge.dispute.")
  ) {
    const chargeId =
      event.type === "charge.refunded"
        ? event.data.object.id
        : idOf(event.data.object.charge);
    charge = provider.checkMode(
      await provider.client.charges.retrieve(chargeId),
    );
    if (!idOf(charge.payment_intent)) return { received: true, ignored: true };
    const payments = await provider.client.invoicePayments.list({
      payment: {
        type: "payment_intent",
        payment_intent: idOf(charge.payment_intent),
      },
      limit: 10,
    });
    if (payments.has_more)
      throw Error(
        "Too many invoice allocations; operator reconciliation required",
      );
    invoiceIds = [...new Set(payments.data.map((p) => idOf(p.invoice)))];
  } else return { received: true, ignored: true };
  ops.db
    .prepare(
      "INSERT INTO stripe_billing_events VALUES(?,'processing',?) ON CONFLICT(id) DO UPDATE SET status='processing'",
    )
    .run(event.id, Date.now());
  for (const invoiceId of invoiceIds) {
    const row = ops.db
      .prepare(
        "SELECT * FROM commission_bills WHERE json_extract(data,'$.providerInvoiceId')=? AND json_extract(data,'$.provider')=?",
      )
      .get(invoiceId, providerId);
    if (!row) continue;
    const d = JSON.parse(row.data);
    if (charge) {
      const invoice = provider.checkMode(
        await provider.client.invoices.retrieve(invoiceId),
      );
      if (
        idOf(invoice.customer) !== d.customerId ||
        invoice.currency?.toUpperCase() !== d.currency ||
        provider.toLedger(invoice.total, d.currency) !== d.amountMinor ||
        charge.currency?.toUpperCase() !== d.currency ||
        idOf(charge.customer) !== d.customerId ||
        provider.toLedger(charge.amount, d.currency) !== d.amountMinor
      )
        throw Error(
          "Provider adjustment identity differs from frozen statement",
        );
      if (
        event.type === "charge.refunded" &&
        (ops.accounts.data.commissionPayments || []).some(
          (p) =>
            p.accountId === row.supplier_id &&
            p.statementId === row.id &&
            p.type === "collection",
        )
      ) {
        const amount = provider.toLedger(charge.amount_refunded, d.currency);
        if (
          !Number.isSafeInteger(amount) ||
          amount < 1 ||
          amount > d.amountMinor
        )
          throw Error("Provider refund amount is invalid");
        let remaining = amount;
        for (const line of d.lines) {
          const target = Math.min(remaining, line.amountMinor);
          remaining -= target;
          const prefix = charge.id + ":" + (line.orderKey===row.supplier_id+":"+line.orderId?line.orderId:line.orderKey) + ":",
            reversed = (ops.accounts.data.commissionPayments || [])
              .filter(
                (p) =>
                  p.accountId === row.supplier_id &&
                  p.orderKey === line.orderKey &&
                  p.provider === providerId &&
                  p.type === "reversal" &&
                  p.transactionRef.startsWith(prefix),
              )
              .reduce((n, p) => n - p.amountMinor, 0);
          if (target > reversed)
            await ops.accounts.recordCommissionPayment(
              row.supplier_id,
              line.orderId,
              {
                orderKey: line.orderKey,
                eventId: "stripe-adjustment:" + prefix + target,
                evidenceRef: "stripe-charge:" + charge.id,
                provider: providerId,
                transactionRef: prefix + target,
                currency: d.currency,
                type: "reversal",
                amountMinor: target - reversed,
              },
              {
                id: "billing:" + providerId,
                role: "integration",
                accountId: row.supplier_id,
              },
            );
        }
        d.refundedMinor = Math.max(d.refundedMinor || 0, amount);
      }
      ops.collection.write(row, "reconciliation_required", {
        ...d,
        summary:
          event.type === "charge.refunded"
            ? "Provider-confirmed commission refund recorded. Review the statement before collecting again."
            : "Commission payment disputed. New referrals paused pending operator reconciliation.",
      });
      await ops.collection.guard(
        row.supplier_id,
        false,
        "billing_reconciliation_required",
      );
    } else {
      try {
        await ops.collection.reconcile(row.id);
      } catch {
        ops.collection.write(row, "reconciliation_required", {
          ...d,
          summary:
            "Provider update needs reconciliation. No replacement charge will be created.",
        });
        await ops.collection.guard(
          row.supplier_id,
          false,
          "billing_reconciliation_required",
        );
      }
    }
  }
  ops.db
    .prepare("UPDATE stripe_billing_events SET status='processed' WHERE id=?")
    .run(event.id);
  return { received: true };
}
