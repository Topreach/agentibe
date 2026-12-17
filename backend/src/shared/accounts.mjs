import { SharedNotifications } from "./notifications.mjs";
import { SupplierAccounts } from "../accounts.mjs";
import { websiteIdentity } from "../website-identity.mjs";
import { createHash } from "node:crypto";
const hash = (value) => createHash("sha256").update(value).digest("hex");
const fail = (message, status = 400) =>
  Object.assign(Error(message), { status });
const text = (value, max = 160) => {
  if (
    typeof value !== "string" ||
    !value ||
    value.length > max ||
    /\u0000/.test(value)
  )
    throw fail("Invalid account or order identity.");
  return value;
};
const encoded = (value) => {
  const result = JSON.stringify(value);
  if (Buffer.byteLength(result) > 262144)
    throw fail("Account record exceeds its limit.", 413);
  return result;
};
const pageInput = ({ cursor = null, limit = 25 } = {}) => {
  if (
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > 100 ||
    (cursor !== null &&
      (!/^[1-9]\d{0,18}$/.test(cursor) ||
        BigInt(cursor) > 9223372036854775807n))
  )
    throw fail("Invalid account page.");
  return { cursor, limit };
};
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
export const ACCOUNTS_SCHEMA = `
CREATE TABLE IF NOT EXISTS agentibe_supplier_accounts(id TEXT PRIMARY KEY,data JSON NOT NULL,revision BIGINT NOT NULL DEFAULT 1);
CREATE TABLE IF NOT EXISTS agentibe_supplier_websites(website_key TEXT PRIMARY KEY,supplier_id TEXT NOT NULL REFERENCES agentibe_supplier_accounts(id),website_id TEXT NOT NULL,url TEXT NOT NULL,UNIQUE(supplier_id,website_id));
CREATE TABLE IF NOT EXISTS agentibe_orders(
 sequence BIGSERIAL UNIQUE,key TEXT PRIMARY KEY,supplier_id TEXT NOT NULL REFERENCES agentibe_supplier_accounts(id),
 buyer_id TEXT NOT NULL,supplier_order_id TEXT NOT NULL,website_id TEXT,status TEXT NOT NULL,currency TEXT NOT NULL,
 commission_minor BIGINT NOT NULL CHECK(commission_minor>=0),paid_at TIMESTAMPTZ NOT NULL,data JSON NOT NULL);
CREATE INDEX IF NOT EXISTS agentibe_orders_supplier_page ON agentibe_orders(supplier_id,sequence DESC);
CREATE INDEX IF NOT EXISTS agentibe_orders_supplier_website_page ON agentibe_orders(supplier_id,website_id,sequence DESC);
CREATE INDEX IF NOT EXISTS agentibe_orders_buyer_page ON agentibe_orders(buyer_id,sequence DESC);
CREATE INDEX IF NOT EXISTS agentibe_orders_identity ON agentibe_orders(supplier_id,supplier_order_id);
CREATE TABLE IF NOT EXISTS agentibe_account_events(supplier_id TEXT NOT NULL REFERENCES agentibe_supplier_accounts(id),id TEXT NOT NULL,event_key TEXT NOT NULL,data JSONB NOT NULL,PRIMARY KEY(supplier_id,id));
CREATE TABLE IF NOT EXISTS agentibe_commission_ledger(
 sequence BIGSERIAL UNIQUE,id UUID PRIMARY KEY,supplier_id TEXT NOT NULL REFERENCES agentibe_supplier_accounts(id),
 order_key TEXT NOT NULL REFERENCES agentibe_orders(key),currency TEXT NOT NULL,amount_minor BIGINT NOT NULL,data JSONB NOT NULL);
CREATE INDEX IF NOT EXISTS agentibe_commission_ledger_page ON agentibe_commission_ledger(supplier_id,sequence DESC);
CREATE TABLE IF NOT EXISTS agentibe_commission_payments(
 sequence BIGSERIAL UNIQUE,id UUID PRIMARY KEY,supplier_id TEXT NOT NULL REFERENCES agentibe_supplier_accounts(id),
 order_key TEXT NOT NULL REFERENCES agentibe_orders(key),currency TEXT NOT NULL,amount_minor BIGINT NOT NULL,data JSONB NOT NULL);
CREATE INDEX IF NOT EXISTS agentibe_commission_payments_order ON agentibe_commission_payments(supplier_id,order_key);
CREATE INDEX IF NOT EXISTS agentibe_commission_payments_page ON agentibe_commission_payments(supplier_id,sequence DESC);
CREATE TABLE IF NOT EXISTS agentibe_purchase_reviews(
 sequence BIGSERIAL UNIQUE,id TEXT PRIMARY KEY,supplier_id TEXT NOT NULL REFERENCES agentibe_supplier_accounts(id),
 order_key TEXT NOT NULL UNIQUE REFERENCES agentibe_orders(key),status TEXT NOT NULL,rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),data JSONB NOT NULL);
CREATE INDEX IF NOT EXISTS agentibe_purchase_reviews_public ON agentibe_purchase_reviews(supplier_id,status,sequence DESC);
CREATE TABLE IF NOT EXISTS agentibe_supplier_invoices(
 sequence BIGSERIAL UNIQUE,supplier_id TEXT NOT NULL REFERENCES agentibe_supplier_accounts(id),id TEXT NOT NULL,
 provider TEXT NOT NULL,invoice_id TEXT NOT NULL,status TEXT NOT NULL,remaining_minor BIGINT NOT NULL,
 due_at TIMESTAMPTZ NOT NULL,data JSONB NOT NULL,PRIMARY KEY(supplier_id,id));
CREATE INDEX IF NOT EXISTS agentibe_supplier_invoices_page ON agentibe_supplier_invoices(supplier_id,sequence DESC);
CREATE INDEX IF NOT EXISTS agentibe_supplier_invoices_overdue ON agentibe_supplier_invoices(supplier_id,due_at) WHERE status='open' AND remaining_minor>0;
CREATE TABLE IF NOT EXISTS agentibe_account_totals(
 supplier_id TEXT NOT NULL REFERENCES agentibe_supplier_accounts(id),currency TEXT NOT NULL,
 orders BIGINT NOT NULL DEFAULT 0,commission NUMERIC(38,0) NOT NULL DEFAULT 0,collected NUMERIC(38,0) NOT NULL DEFAULT 0,
 outstanding NUMERIC(38,0) NOT NULL DEFAULT 0,reversal_due NUMERIC(38,0) NOT NULL DEFAULT 0,
 PRIMARY KEY(supplier_id,currency),CHECK(orders>=0),CHECK(commission>=0),CHECK(collected>=0),CHECK(outstanding>=0),CHECK(reversal_due>=0));
CREATE TABLE IF NOT EXISTS agentibe_account_audit(
 sequence BIGSERIAL UNIQUE,id UUID PRIMARY KEY,supplier_id TEXT NOT NULL REFERENCES agentibe_supplier_accounts(id),data JSONB NOT NULL);
CREATE INDEX IF NOT EXISTS agentibe_account_audit_page ON agentibe_account_audit(supplier_id,sequence DESC);
DO $guard$
BEGIN
 IF EXISTS(SELECT 1 FROM pg_attribute WHERE attrelid IN('agentibe_supplier_accounts'::regclass,'agentibe_orders'::regclass) AND attname='data' AND atttypid<>'json'::regtype) THEN
  RAISE EXCEPTION 'Financial snapshot storage is incompatible; reimport from the verified original source' USING ERRCODE='P0001';
 END IF;
END $guard$;

`;

/** A bounded unit of work reuses the existing tested domain rules. Each operation
 * gets its own in-memory domain object: no process-global financial cache exists. */
export class SharedAccounts {
  constructor({ store }) {
    this.store = store;
    this.supplierNotices = new SharedNotifications(store);
    this.buyerNotices = new SharedNotifications(store, { role: "buyer" });
  }
  async migrate() {
    await this.store.migrate();
    await this.store.transaction(async (client) => {
      await client.query(
        "SELECT pg_advisory_xact_lock(hashtext('agentibe-accounts-schema-v1'))",
      );
      await client.query(ACCOUNTS_SCHEMA);
    });
  }
  async account(id, { client = this.store.pool } = {}) {
    const row = (
      await client.query(
        "SELECT data FROM agentibe_supplier_accounts WHERE id=$1",
        [text(id)],
      )
    ).rows[0];
    if (!row) throw fail("Supplier account not found.", 404);
    return row.data;
  }
  async unit(
    id,
    {
      orderId = null,
      referralId = null,
      requestedOrderKeys = [],
      eventKeys = [],
      writeAccount = false,
      creating = false,
      withPolicy = false,
      invoice = null,
      client: transactionClient = null,
    } = {},
    operation,
  ) {
    text(id);
    if (orderId !== null) text(orderId);
    if (referralId !== null) text(referralId);
    if(!Array.isArray(requestedOrderKeys)||requestedOrderKeys.length>1000)throw fail('Invalid financial allocation window.');requestedOrderKeys.forEach(key=>text(key,4000));
    eventKeys.forEach((key) => text(key, 4000));
    const transact=transactionClient?fn=>fn(transactionClient):this.store.transaction.bind(this.store);
    return transact(async (client) => {
        const ownedWrite = async (sql, values) => {
          const result = await client.query(sql, values);
          if (result.rowCount !== 1)
            throw fail(
              "Financial record ownership conflicts with existing data.",
              409,
            );
          return result;
        };
        const locks = [
          ...(writeAccount ? ["account:" + id] : []),
          ...(orderId !== null ? ["order:" + id + ":" + orderId] : []),
          ...eventKeys.map((key) => "event:" + key),
        ].sort();
        for (const key of locks)
          await client.query(
            "SELECT pg_advisory_xact_lock(hashtextextended($1,0))",
            [key],
          );
        const row = (
          await client.query(
            "SELECT data FROM agentibe_supplier_accounts WHERE id=$1 " +
              (writeAccount ? "FOR UPDATE" : "FOR SHARE"),
            [id],
          )
        ).rows[0];
        if (!row && !creating) throw fail("Supplier account not found.", 404);
        const now = (
          await client.query("SELECT clock_timestamp() AS now")
        ).rows[0].now.toISOString();
        const domain = new SupplierAccounts({ clock: () => now });
      domain.automaticCollectionPolicy=this.automaticCollectionPolicy;
        if (row) domain.data.accounts[id] = row.data;
        const beforeAccount = row ? encoded(row.data) : null;
        if (orderId !== null) {
          const rows = (
            await client.query(
              "SELECT data FROM agentibe_orders WHERE supplier_id=$1 AND supplier_order_id=$2 ORDER BY key LIMIT 5 FOR UPDATE",
              [id, orderId],
            )
          ).rows;
          if (rows.length > 4)
            throw fail("Order number is ambiguous; select its website.", 409);
          for (const row of rows) domain.data.orders[row.data.key] = row.data;
        }
        if(requestedOrderKeys.length){for(const row of (await client.query('SELECT data FROM agentibe_orders WHERE supplier_id=$1 AND key=ANY($2::text[]) ORDER BY key FOR UPDATE',[id,requestedOrderKeys])).rows)domain.data.orders[row.data.key]=row.data;}
        if(referralId!==null){for(const row of (await client.query("SELECT data FROM agentibe_orders WHERE supplier_id=$1 AND data->>'referralId'=$2 ORDER BY key LIMIT 5 FOR UPDATE",[id,referralId])).rows)domain.data.orders[row.data.key]=row.data;}
        const orderKeys = Object.keys(domain.data.orders);
        if (orderKeys.length) {
          for (const row of (
            await client.query(
              "SELECT data FROM agentibe_purchase_reviews WHERE supplier_id=$1 AND order_key=ANY($2::text[])",
              [id, orderKeys],
            )
          ).rows)
            domain.data.reviews[row.data.id] = row.data;
          domain.data.commissionPayments = (
            await client.query(
              "SELECT order_key,currency,SUM(amount_minor)::text AS amount FROM agentibe_commission_payments WHERE supplier_id=$1 AND order_key=ANY($2::text[]) GROUP BY order_key,currency",
              [id, orderKeys],
            )
          ).rows.map((row) => {
            const value = BigInt(row.amount);
            if (
              value > BigInt(Number.MAX_SAFE_INTEGER) ||
              value < BigInt(Number.MIN_SAFE_INTEGER)
            )
              throw fail(
                "Commission amount exceeds supported domain range.",
                409,
              );
            return {
              id: "summary:" + row.order_key,
              accountId: id,
              orderKey: row.order_key,
              currency: row.currency,
              amountMinor: Number(value),
            };
          });
        }
        if (eventKeys.length)
          for (const row of (
            await client.query(
              "SELECT event_key,data FROM agentibe_account_events WHERE supplier_id=$1 AND id=ANY($2::text[])",
              [id, eventKeys.map(hash)],
            )
          ).rows)
            domain.data.events[row.event_key] = row.data;
        let unverified=new Map();
        if (withPolicy) {
          const reportedRows=(await client.query("SELECT data FROM agentibe_orders WHERE supplier_id=$1 AND data->>'reportedBy'='buyer' AND data->>'status' IN('buyer_reported','disputed') ORDER BY key LIMIT 101",[id])).rows;
          if(reportedRows.length>100)throw fail('Too many unreconciled buyer reports; reconcile billing before continuing.',409);
          domain.data.reportedOrders=reportedRows.map(r=>r.data);
          // Contested or still-grace-window reports are unverified attestations;
          // they are kept out of the aggregated outstanding balance so a false
          // report cannot silently breach billing limits before reconciliation.
          const policyNow=Date.parse(now);
          for(const r of reportedRows){const o=r.data;if(o.status==='disputed'||(o.status==='buyer_reported'&&Date.parse(o.reconcileBy||'')>policyNow))unverified.set(o.currency,(unverified.get(o.currency)||0)+(o.commissionMinor||0));}
          const balances = (
            await client.query(
              "SELECT currency,outstanding::text,reversal_due::text FROM agentibe_account_totals WHERE supplier_id=$1",
              [id],
            )
          ).rows;
          for (const row of balances)if(unverified.get(row.currency))row.outstanding=String(Math.max(0,Number(row.outstanding)-unverified.get(row.currency)));
          for (const row of balances)
            for (const [field, sign] of [
              ["outstanding", 1],
              ["reversal_due", -1],
            ]) {
              const amount = BigInt(row[field]);
              if (amount > BigInt(Number.MAX_SAFE_INTEGER))
                throw fail(
                  "Billing balance exceeds supported domain range; reconciliation required.",
                  409,
                );
              if (amount) {
                const key = "__balance__:" + row.currency + ":" + field;
                domain.data.orders[key] = {
                  key,
                  supplierAccountId: id,
                  currency: row.currency,
                  commissionMinor: Number(amount) * sign,
                };
              }
            }
        }
        domain.data.commissionInvoices = [];
        if (withPolicy) {
          const due = (
            await client.query(
              "SELECT data FROM agentibe_supplier_invoices WHERE supplier_id=$1 AND status='open' AND remaining_minor>0 AND due_at<clock_timestamp() ORDER BY due_at LIMIT 101",
              [id],
            )
          ).rows;
          if (due.length > 100)
            throw fail(
              "Too many overdue invoices; reconcile billing before changing account state.",
              409,
            );
          domain.data.commissionInvoices = due.map((row) => row.data);
        }
        if (invoice) {
          text(invoice.provider);
          text(invoice.invoiceId);
          const saved = (
            await client.query(
              "SELECT data FROM agentibe_supplier_invoices WHERE supplier_id=$1 AND id=$2",
              [id, hash(JSON.stringify([invoice.provider, invoice.invoiceId]))],
            )
          ).rows[0];
          if (
            saved &&
            !domain.data.commissionInvoices.some(
              (row) =>
                row.provider === invoice.provider &&
                row.invoiceId === invoice.invoiceId,
            )
          )
            domain.data.commissionInvoices.push(saved.data);
        }
        const originalInvoices = new Map(
          domain.data.commissionInvoices.map((row) => [
            JSON.stringify([row.provider, row.invoiceId]),
            structuredClone(row),
          ]),
        );
        const originalOrders = structuredClone(domain.data.orders),
          originalReviews = structuredClone(domain.data.reviews);
        const originalPaymentRows = structuredClone(
          domain.data.commissionPayments || [],
        );
        const originalPayments = new Set(
          originalPaymentRows.map((row) => row.id),
        );
        const result = await operation(domain);
        const account = domain.data.accounts[id],
          accountData = encoded(account);
        if (accountData !== beforeAccount) {
          if (!writeAccount)
            throw fail(
              "Account mutation requires an exclusive unit of work.",
              409,
            );
          await client.query(
            "INSERT INTO agentibe_supplier_accounts(id,data) VALUES($1,$2::json) ON CONFLICT(id) DO UPDATE SET data=excluded.data,revision=agentibe_supplier_accounts.revision+1",
            [id, accountData],
          );
          await client.query(
            "DELETE FROM agentibe_supplier_websites WHERE supplier_id=$1",
            [id],
          );
          for (const site of domain.sites(account))
            await client.query(
              "INSERT INTO agentibe_supplier_websites(website_key,supplier_id,website_id,url) VALUES($1,$2,$3,$4)",
              [websiteIdentity(site.url).key, id, site.id, site.url],
            );
        }
        for (const order of Object.values(domain.data.orders))
          if (!same(order, originalOrders[order.key]))
            await ownedWrite(
              `INSERT INTO agentibe_orders(key,supplier_id,buyer_id,supplier_order_id,website_id,status,currency,commission_minor,paid_at,data) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::json) ON CONFLICT(key) DO UPDATE SET status=excluded.status,commission_minor=excluded.commission_minor,data=excluded.data WHERE agentibe_orders.supplier_id=excluded.supplier_id`,
              [
                order.key,
                id,
                order.buyerAccountId,
                order.supplierOrderId,
                order.websiteId || null,
                order.status,
                order.currency,
                order.commissionMinor,
                order.paidAt,
                encoded(order),
              ],
            );
        for (const [key, data] of Object.entries(domain.data.events)) {
          const saved = await client.query(
            "INSERT INTO agentibe_account_events(supplier_id,id,event_key,data) VALUES($1,$2,$3,$4::jsonb) ON CONFLICT(supplier_id,id) DO UPDATE SET id=excluded.id WHERE agentibe_account_events.data=excluded.data AND agentibe_account_events.event_key=excluded.event_key RETURNING id",
            [id, hash(key), key, encoded(data)],
          );
          if (!saved.rowCount)
            throw fail("Verified event conflicts with an earlier event.", 409);
        }
        for (const entry of domain.data.ledger)
          await client.query(
            "INSERT INTO agentibe_commission_ledger(id,supplier_id,order_key,currency,amount_minor,data) VALUES($1,$2,$3,$4,$5,$6::jsonb)",
            [
              entry.id,
              id,
              entry.orderKey,
              entry.currency,
              entry.amountMinor,
              encoded(entry),
            ],
          );
        for (const entry of domain.data.commissionPayments || [])
          if (!originalPayments.has(entry.id))
            await client.query(
              "INSERT INTO agentibe_commission_payments(id,supplier_id,order_key,currency,amount_minor,data) VALUES($1,$2,$3,$4,$5,$6::jsonb)",
              [
                entry.id,
                id,
                entry.orderKey,
                entry.currency,
                entry.amountMinor,
                encoded(entry),
              ],
            );
        for (const review of Object.values(domain.data.reviews))
          if (!same(review, originalReviews[review.id]))
            await ownedWrite(
              "INSERT INTO agentibe_purchase_reviews(id,supplier_id,order_key,status,rating,data) VALUES($1,$2,$3,$4,$5,$6::jsonb) ON CONFLICT(id) DO UPDATE SET status=excluded.status,data=excluded.data WHERE agentibe_purchase_reviews.supplier_id=excluded.supplier_id",
              [
                review.id,
                id,
                review.orderKey,
                review.status,
                review.rating,
                encoded(review),
              ],
            );
        for (const entry of domain.data.commissionInvoices || []) {
          const key = JSON.stringify([entry.provider, entry.invoiceId]);
          if (same(entry, originalInvoices.get(key))) continue;
          await client.query(
            `INSERT INTO agentibe_supplier_invoices(supplier_id,id,provider,invoice_id,status,remaining_minor,due_at,data) VALUES($1,$2,$3,$4,$5,$6,$7,$8::jsonb) ON CONFLICT(supplier_id,id) DO UPDATE SET status=excluded.status,remaining_minor=excluded.remaining_minor,due_at=excluded.due_at,data=excluded.data`,
            [
              id,
              hash(key),
              entry.provider,
              entry.invoiceId,
              entry.status,
              entry.remainingMinor,
              entry.dueAt,
              encoded(entry),
            ],
          );
        }
        const deltas = new Map();
        const paidFor = (rows, key) =>
          rows
            .filter((p) => p.orderKey === key)
            .reduce((sum, p) => sum + BigInt(p.amountMinor), 0n);
        for (const order of Object.values(domain.data.orders)) {
          if (!order.supplierOrderId) continue;
          const old = originalOrders[order.key],
            oldCommission = BigInt(old?.commissionMinor || 0),
            newCommission = BigInt(order.commissionMinor);
          const oldPaid = paidFor(originalPaymentRows, order.key),
            newPaid = paidFor(domain.data.commissionPayments || [], order.key);
          const oldDue = oldCommission - oldPaid,
            newDue = newCommission - newPaid,
            positive = (x) => (x > 0n ? x : 0n);
          const delta = {
            orders: old ? 0n : 1n,
            commission: newCommission - oldCommission,
            collected: newPaid - oldPaid,
            outstanding: positive(newDue) - positive(oldDue),
            reversal: positive(-newDue) - positive(-oldDue),
          };
          if (Object.values(delta).every((value) => value === 0n)) continue;
          const current = deltas.get(order.currency) || {
            orders: 0n,
            commission: 0n,
            collected: 0n,
            outstanding: 0n,
            reversal: 0n,
          };
          for (const key of Object.keys(current)) current[key] += delta[key];
          deltas.set(order.currency, current);
        }
        for (const [currency, delta] of [...deltas].sort(([a], [b]) =>
          a.localeCompare(b),
        )) {
          await client.query(
            "INSERT INTO agentibe_account_totals(supplier_id,currency) VALUES($1,$2) ON CONFLICT DO NOTHING",
            [id, currency],
          );
          await client.query(
            "UPDATE agentibe_account_totals SET orders=orders+$3,commission=commission+$4,collected=collected+$5,outstanding=outstanding+$6,reversal_due=reversal_due+$7 WHERE supplier_id=$1 AND currency=$2",
            [
              id,
              currency,
              String(delta.orders),
              String(delta.commission),
              String(delta.collected),
              String(delta.outstanding),
              String(delta.reversal),
            ],
          );
        }
        for (const order of Object.values(domain.data.orders)) {
          if (!order.supplierOrderId) continue;
          const before = originalOrders[order.key];
          let title = null;
          if (!before) title = "Supplier payment confirmed";
          else if (before.refundedEligibleMinor !== order.refundedEligibleMinor)
            title = "Supplier refund recorded";
          else if (before.fulfillment !== order.fulfillment)
            title = "Purchase completion confirmed";
          if (!title) continue;
          const requestId =
            "order-" +
            hash(
              JSON.stringify([
                order.key,
                order.status,
                order.fulfillment,
                order.refundedEligibleMinor,
                order.commissionMinor,
              ]),
            );
          const notice = {
            title,
            message:
              "Order " + order.supplierOrderId + " has a verified update.",
            ...(order.websiteId ? { websiteId: order.websiteId } : {}),
          };
          await this.supplierNotices.schedule(id, requestId, notice, {
            client,
          });
          await this.buyerNotices.schedule(
            order.buyerAccountId,
            requestId,
            notice,
            { client },
          );
        }
        for (const payment of domain.data.commissionPayments || [])
          if (!originalPayments.has(payment.id))
            await this.supplierNotices.schedule(
              id,
              "commission-" + payment.id,
              {
                title:
                  payment.amountMinor < 0
                    ? "Commission reversal recorded"
                    : "Commission receipt recorded",
                message:
                  "A verified provider update has been recorded for your commission account.",
              },
              { client },
            );
        for (const invoice of domain.data.commissionInvoices || []) {
          const key = JSON.stringify([invoice.provider, invoice.invoiceId]);
          if (same(invoice, originalInvoices.get(key))) continue;
          await this.supplierNotices.schedule(
            id,
            "invoice-" +
              hash(
                JSON.stringify([
                  invoice.provider,
                  invoice.invoiceId,
                  invoice.eventId,
                ]),
              ),
            {
              title: "Commission statement updated",
              message:
                "Statement " +
                invoice.invoiceId +
                " is " +
                invoice.status +
                ".",
            },
            { client },
          );
        }
        for (const review of Object.values(domain.data.reviews)) {
          if (same(review, originalReviews[review.id])) continue;
          const order = domain.data.orders[review.orderKey];
          const notice = {
            title: originalReviews[review.id]
              ? "Purchase review updated"
              : "Purchase review submitted",
            message:
              "Your purchase review is " +
              review.status.replaceAll("_", " ") +
              ".",
          };
          const key =
            "review-" +
            hash(
              JSON.stringify([
                review.id,
                review.status,
                review.moderation?.at || review.at,
              ]),
            );
          await this.supplierNotices.schedule(id, key, notice, { client });
          if (order)
            await this.buyerNotices.schedule(
              order.buyerAccountId,
              key,
              notice,
              { client },
            );
        }
        for (const entry of domain.data.audit)
          await client.query(
            "INSERT INTO agentibe_account_audit(id,supplier_id,data) VALUES($1,$2,$3::jsonb)",
            [entry.id, id, encoded(entry)],
          );
        return result;
      })
      .catch((error) => {
        if (error.code === "23505")
          throw fail("Website, order or financial record already exists.", 409);
        throw error;
      });
  }
  create(profile, actor, {client=null}={}) {
    return this.unit(
      actor?.accountId,
      { writeAccount: true, creating: true, client },
      (domain) => domain.create(profile, actor),
    );
  }
  reviseCommissionRates(id,input,draft,actor){return this.unit(id,{writeAccount:true},domain=>domain.reviseCommissionRates(id,input,draft,actor));}
  setAgreement(id, input, actor) {
    return this.unit(id, { writeAccount: true }, (domain) =>
      domain.setAgreement(id, input, actor),
    );
  }
  addWebsite(id, input, actor) {
    return this.unit(id, { writeAccount: true }, (domain) =>
      domain.addWebsite(id, input, actor),
    );
  }
  updateProfile(id, input, actor) {
    return this.unit(id, { writeAccount: true }, (domain) =>
      domain.updateProfile(id, input, actor),
    );
  }
  attachConnection(id, connectionId, actor, options) {
    return this.unit(id, { writeAccount: true }, (domain) =>
      domain.attachConnection(id, connectionId, actor, options),
    );
  }
  setStatus(id, status, reason, actor) {
    return this.unit(id, { writeAccount: true }, (domain) =>
      domain.setStatus(id, status, reason, actor),
    );
  }
  recordPaidSale(id, event, actor, options) {
    return this.unit(
      id,
      { orderId: event.orderId, referralId: event.referralId || null, eventKeys: [id + ":" + event.eventId] },
      (domain) => domain.recordPaidSale(id, event, actor, options),
    );
  }
  reportBuyerPurchase(id, event, actor, options) {
    return this.unit(
      id,
      { orderId: event.orderId, referralId: event.referralId || null, eventKeys: [id + ":buyer-report:" + event.referralId] },
      (domain) => domain.reportBuyerPurchase(id, event, actor, options),
    );
  }
  disputeBuyerReport(id, orderId, input, actor) {
    return this.unit(id, { orderId }, (domain) =>
      domain.disputeBuyerReport(id, orderId, input, actor),
    );
  }
  resolveBuyerReport(id, orderId, input, actor) {
    return this.unit(id, { orderId }, (domain) =>
      domain.resolveBuyerReport(id, orderId, input, actor),
    );
  }
  refund(id, orderId, input, actor) {
    return this.unit(
      id,
      { orderId, eventKeys: [id + ":" + input.eventId] },
      (domain) => domain.refund(id, orderId, input, actor),
    );
  }
  markFulfillment(id, orderId, input, actor) {
    return this.unit(id, { orderId }, (domain) =>
      domain.markFulfillment(id, orderId, input, actor),
    );
  }
  recordAutomaticCommissionCollection(id,event,actor){return this.unit(id,{requestedOrderKeys:event.lines?.map(l=>l.orderKey)||[],eventKeys:[id+':automatic-commission:'+event.statementId,id+':commission-transaction:'+event.provider+':'+event.transactionId]},domain=>domain.recordAutomaticCommissionCollection(id,event,actor));}
  recordCommissionPayment(id, orderId, event, actor) {
    return this.unit(
      id,
      {
        orderId,
        eventKeys: [
          id + ":commission-payment:" + event.eventId,
          id +
            ":commission-transaction:" +
            event.provider +
            ":" +
            event.transactionRef,
        ],
      },
      (domain) => domain.recordCommissionPayment(id, orderId, event, actor),
    );
  }
  addReview(id, orderId, input, actor) {
    return this.unit(id, { orderId }, (domain) =>
      domain.addReview(id, orderId, input, actor),
    );
  }
  async moderateReview(key, input, actor) {
    const row = (
      await this.store.pool.query(
        "SELECT o.supplier_id,o.supplier_order_id FROM agentibe_purchase_reviews r JOIN agentibe_orders o ON o.key=r.order_key WHERE r.id=$1",
        [text(key, 4000)],
      )
    ).rows[0];
    if (!row) throw fail("Review not found.", 404);
    return this.unit(
      row.supplier_id,
      { orderId: row.supplier_order_id },
      (domain) => domain.moderateReview(key, input, actor),
    );
  }
  recordSupplierInvoice(id, event, actor) {
    return this.unit(
      id,
      {
        writeAccount: true,
        withPolicy: true,
        invoice: event,
        eventKeys: [id + ":supplier-invoice:" + event.eventId],
      },
      (domain) => domain.recordSupplierInvoice(id, event, actor),
    );
  }
  refreshCategoryCommission(id, draft, actor) {
    return this.unit(id, { writeAccount: true }, (domain) =>
      domain.refreshCategoryCommission(id, draft, actor),
    );
  }
  acceptCommissionAgreement(id, input, actor) {
    return this.unit(id, { writeAccount: true, withPolicy: true }, (domain) =>
      domain.acceptCommissionAgreement(id, input, actor),
    );
  }
  configureSupplierBilling(id, input, actor) {
    return this.unit(id, { writeAccount: true }, (domain) =>
      domain.configureSupplierBilling(id, input, actor),
    );
  }
  acceptSupplierBilling(id, input, actor) {
    return this.unit(id, { writeAccount: true, withPolicy: true }, (domain) =>
      domain.acceptSupplierBilling(id, input, actor),
    );
  }
  recordCommissionCollectionSetup(id, event, actor) {
    return this.unit(
      id,
      {
        writeAccount: true,
        withPolicy: true,
        eventKeys: [id + ":commission-setup:" + event.eventId],
      },
      (domain) => domain.recordCommissionCollectionSetup(id, event, actor),
    );
  }
  approve(id, input, actor) {
    return this.unit(id, { writeAccount: true, withPolicy: true }, (domain) =>
      domain.approve(id, input, actor),
    );
  }
  commissionPolicy(id, websiteId = null) {
    return this.unit(id, { withPolicy: true }, (domain) =>
      domain.commissionPolicy(id, websiteId),
    );
  }
  requireCommissionAcceptance(id, actor, websiteId = null) {
    return this.unit(id, { withPolicy: true }, (domain) =>
      domain.requireCommissionAcceptance(id, actor, websiteId),
    );
  }
  connectionAccess(id,connectionId,{client=null}={}){return this.unit(id,{withPolicy:true,client},domain=>domain.connectionAccess(id,connectionId));}
  acceptedAgreement(id,connectionId,websiteId,{client=null}={}){return this.unit(id,{withPolicy:true,client},domain=>{
    const access=domain.connectionAccess(id,connectionId),policy=domain.commissionPolicy(id,websiteId);
    if(access.status!=='active'||!access.connectionAccepted||!policy.ready||!policy.agreementAccepted)throw Object.assign(Error('Supplier agreement or billing approval changed.'),{status:409});
    return {agreement:structuredClone(domain.agreementForWebsite(id,websiteId)),fingerprint:domain.agreementFingerprint(id,websiteId)};
  });}
  agreementForWebsite(id,websiteId=null){return this.unit(id,{},domain=>domain.agreementForWebsite(id,websiteId));}
  findOrder(id,orderId,selector={}){return this.unit(id,{orderId},domain=>domain.findOrder(id,orderId,selector));}
  async publicSupplierReviews(id){
    await this.account(id);
    const rows=(await this.store.pool.query("SELECT data FROM agentibe_purchase_reviews WHERE supplier_id=$1 AND status='published' ORDER BY sequence DESC LIMIT 25",[text(id)])).rows.map(row=>row.data);
    const stats=(await this.store.pool.query("SELECT count(*)::text AS count,avg(rating) AS average FROM agentibe_purchase_reviews WHERE supplier_id=$1 AND status='published'",[id])).rows[0];
    return {supplierAccountId:id,publishedReviewCount:Number(stats.count),averageRating:stats.average===null?null:Number(stats.average),reviews:[...rows].reverse().map(row=>({rating:row.rating,text:row.text,verifiedPurchase:row.verifiedPurchase===true,at:row.at})),scope:'published_reviews_page',returned:rows.length};
  }
  async agreementFingerprint(id, websiteId = null) {
    const domain = new SupplierAccounts();
    domain.data.accounts[id] = await this.account(id);
    return domain.agreementFingerprint(id, websiteId);
  }
  async orderForBuyer(key, buyerId) {
    const row = (
      await this.store.pool.query(
        "SELECT data FROM agentibe_orders WHERE key=$1 AND buyer_id=$2",
        [text(key, 4000), text(buyerId)],
      )
    ).rows[0];
    if (!row) throw fail("Purchase not found.", 404);
    return row.data;
  }
  async buyerOrdersPage(buyerId, options = {}) {
    const { cursor, limit } = pageInput(options);
    const rows = (
      await this.store.pool.query(
        `SELECT o.sequence,o.data,a.data->'profile'->>'businessName' AS supplier_name,r.data AS review FROM agentibe_orders o JOIN agentibe_supplier_accounts a ON a.id=o.supplier_id LEFT JOIN agentibe_purchase_reviews r ON r.order_key=o.key WHERE o.buyer_id=$1 AND ($2::bigint IS NULL OR o.sequence<$2) ORDER BY o.sequence DESC LIMIT $3`,
        [text(buyerId), cursor, limit + 1],
      )
    ).rows;
    return {
      orders: rows.slice(0, limit).map((row) => {
        const o = row.data;
        return {
          key: o.key,
          supplierId: o.supplierAccountId,
          supplierName: row.supplier_name,
          orderId: o.supplierOrderId,
          currency: o.currency,
          totalMinor: o.totalMinor,
          status: o.status,
          fulfillment: o.fulfillment,
          paidAt: o.paidAt,
          items: o.lines.map((l) => ({ title: l.title, quantity: l.quantity })),
          review: row.review
            ? {
                rating: row.review.rating,
                text: row.review.text,
                status: row.review.status,
              }
            : null,
        };
      }),
      page: {
        hasMore: rows.length > limit,
        nextCursor: rows.length > limit ? rows[limit - 1].sequence : null,
      },
    };
  }
  async page(id, collection, actor, options = {}) {
    new SupplierAccounts().owner(id, actor);
    const tables = {
      orders: "agentibe_orders",
      commissionLedger: "agentibe_commission_ledger",
      commissionPayments: "agentibe_commission_payments",
      reviews: "agentibe_purchase_reviews",
      supplierInvoices: "agentibe_supplier_invoices",
      audit: "agentibe_account_audit",
    };
    const table = tables[collection];
    if (!table) throw fail("Choose an account collection.");
    if (collection === "audit") new SupplierAccounts().admin(actor);
    const { cursor, limit } = pageInput(options),websiteId=options.websiteId??null;
    if(websiteId!==null)text(websiteId);
    if(websiteId!==null&&['audit','supplierInvoices'].includes(collection))throw fail('This collection is company-wide.');
    const related=websiteId!==null&&collection!=='orders';
    const rows=(await this.store.pool.query(
      'SELECT t.sequence,t.data FROM '+table+' t '+(related?'JOIN agentibe_orders o ON o.key=t.order_key AND o.supplier_id=t.supplier_id ':'')+
      'WHERE t.supplier_id=$1 AND ($2::bigint IS NULL OR t.sequence<$2) '+(websiteId!==null?'AND '+(collection==='orders'?'t':'o')+'.website_id=$4 ':'')+'ORDER BY t.sequence DESC LIMIT $3',
      [text(id),cursor,limit+1,...(websiteId!==null?[websiteId]:[])],
    )).rows;
    return {
      items: rows.slice(0, limit).map((row) => {
        const data = row.data;
        if (collection === "orders" && actor.role !== "admin")
          delete data.buyerAccountId;
        return data;
      }),
      page: {
        hasMore: rows.length > limit,
        nextCursor: rows.length > limit ? rows[limit - 1].sequence : null,
      },
    };
  }
  async reconcile(id, actor) {
    new SupplierAccounts().admin(actor);
    text(id);
    const rows = (
      await this.store.pool.query(
        `WITH paid AS(SELECT order_key,SUM(amount_minor) AS amount FROM agentibe_commission_payments WHERE supplier_id=$1 GROUP BY order_key),expected AS(SELECT o.currency,COUNT(*) AS orders,SUM(o.commission_minor) AS commission,SUM(COALESCE(p.amount,0)) AS collected,SUM(GREATEST(o.commission_minor-COALESCE(p.amount,0),0)) AS outstanding,SUM(GREATEST(COALESCE(p.amount,0)-o.commission_minor,0)) AS reversal_due FROM agentibe_orders o LEFT JOIN paid p ON p.order_key=o.key WHERE o.supplier_id=$1 GROUP BY o.currency),ledger AS(SELECT currency,SUM(amount_minor) AS amount FROM agentibe_commission_ledger WHERE supplier_id=$1 GROUP BY currency),currencies AS(SELECT currency FROM expected UNION SELECT currency FROM agentibe_account_totals WHERE supplier_id=$1 UNION SELECT currency FROM ledger) SELECT c.currency,jsonb_build_object('orders',COALESCE(e.orders,0)::text,'commission',COALESCE(e.commission,0)::text,'collected',COALESCE(e.collected,0)::text,'outstanding',COALESCE(e.outstanding,0)::text,'reversal_due',COALESCE(e.reversal_due,0)::text) AS expected,jsonb_build_object('orders',COALESCE(t.orders,0)::text,'commission',COALESCE(t.commission,0)::text,'collected',COALESCE(t.collected,0)::text,'outstanding',COALESCE(t.outstanding,0)::text,'reversal_due',COALESCE(t.reversal_due,0)::text) AS stored,COALESCE(l.amount,0)::text AS ledger FROM currencies c LEFT JOIN expected e ON e.currency=c.currency LEFT JOIN agentibe_account_totals t ON t.supplier_id=$1 AND t.currency=c.currency LEFT JOIN ledger l ON l.currency=c.currency ORDER BY c.currency`,
        [id],
      )
    ).rows;
    const differences = [];
    for (const row of rows) {
      for (const field of [
        "orders",
        "commission",
        "collected",
        "outstanding",
        "reversal_due",
      ])
        if (BigInt(row.expected[field]) !== BigInt(row.stored[field]))
          differences.push({
            currency: row.currency,
            field,
            expected: row.expected[field],
            stored: row.stored[field],
          });
      if (BigInt(row.ledger) !== BigInt(row.expected.commission))
        differences.push({
          currency: row.currency,
          field: "ledger",
          expected: row.expected.commission,
          stored: row.ledger,
        });
    }
    return { verified: differences.length === 0, differences };
  }
  async summary(id, actor, {websiteId=null}={}) {
    new SupplierAccounts().owner(id, actor);
    if(websiteId!==null){
      text(id);text(websiteId);
      const rows=(await this.store.pool.query(`WITH scoped AS MATERIALIZED(SELECT key,currency,commission_minor FROM agentibe_orders WHERE supplier_id=$1 AND website_id=$2),payments AS(SELECT p.order_key,SUM(p.amount_minor) AS amount FROM agentibe_commission_payments p JOIN scoped o ON o.key=p.order_key WHERE p.supplier_id=$1 GROUP BY p.order_key) SELECT o.currency,COUNT(*)::text AS orders,SUM(o.commission_minor)::text AS commission,SUM(COALESCE(p.amount,0))::text AS collected,SUM(GREATEST(o.commission_minor-COALESCE(p.amount,0),0))::text AS outstanding,SUM(GREATEST(COALESCE(p.amount,0)-o.commission_minor,0))::text AS reversal_due FROM scoped o LEFT JOIN payments p ON p.order_key=o.key GROUP BY o.currency ORDER BY o.currency`,[id,websiteId])).rows;
      return {currencies:rows.map(row=>({currency:row.currency,orders:row.orders,commissionMinor:row.commission,collectedMinor:row.collected,outstandingMinor:row.outstanding,reversalDueMinor:row.reversal_due}))};
    }
    const rows = (
      await this.store.pool.query(
        "SELECT currency,orders::text,commission::text,collected::text,outstanding::text,reversal_due::text FROM agentibe_account_totals WHERE supplier_id=$1 ORDER BY currency",
        [text(id)],
      )
    ).rows;
    return {
      currencies: rows.map((row) => ({
        currency: row.currency,
        orders: row.orders,
        commissionMinor: row.commission,
        collectedMinor: row.collected,
        outstandingMinor: row.outstanding,
        reversalDueMinor: row.reversal_due,
      })),
    };
  }
}
