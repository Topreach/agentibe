import test from 'node:test';import assert from 'node:assert/strict';
import { evaluateAlerts, prometheusText } from '../src/monitoring.mjs';
import { AdminOperations } from '../src/admin-service.mjs';import { SupplierAccounts } from '../src/accounts.mjs';import { SupplierDashboard } from '../src/supplier-dashboard.mjs';import { SupplierAuth } from '../src/supplier-auth.mjs';import { BuyerAuth } from '../src/buyer-auth.mjs';import { CommerceRuntime } from '../src/commerce.mjs';
const admin = { id: 'operator-1', role: 'admin' }, owner = { id: 'seller-1', accountId: 'seller-1', role: 'supplier' };
const base = () => ({ checkedAt: new Date().toISOString(), runtime: 'sqlite_dev', worker: { required: false, alive: null }, connections: { total: 2, enabled: 2, unavailable: 0, paused: 0 }, jobs: { queued: 0, running: 0, dead: 0 }, feed: { pushConnections: 0, stale: 0, expiringWithin24h: 0, oldestEventAgeSeconds: 0 }, notifications: { queued: 0, maxAttempts: 0 }, ai: { total: 0, errors: 0 }, commerce: { ordersTotal: 0, orders24h: 0, buyerReportsOverdue: 0, invoicesOverdue: 0, accruedMinor: 0, collectedMinor: 0, outstandingMinor: 0 }, accounts: { suppliers: 1, buyers: 0 } });
test('a quiet system produces no alerts', () => {
  assert.deepEqual(evaluateAlerts(base()), []);
});
test('each degraded signal raises a named alert with a severity', () => {
  const metrics = base();
  metrics.worker = { required: true, alive: false, lastHeartbeatSecondsAgo: 300 };
  metrics.jobs = { queued: 0, running: 0, dead: 2, oldestReadyAgeSeconds: 3600 };
  metrics.connections.unavailable = 1;
  metrics.feed = { pushConnections: 3, stale: 1, expiringWithin24h: 0, oldestEventAgeSeconds: 200000 };
  metrics.notifications = { queued: 60, maxAttempts: 3 };
  metrics.ai = { total: 20, errors: 6 };
  metrics.commerce.buyerReportsOverdue = 1;
  metrics.commerce.invoicesOverdue = 2;
  const ids = evaluateAlerts(metrics).map(a => a.id);
  for (const expected of ['worker_heartbeat_missing', 'jobs_dead_letters', 'jobs_backlog', 'connections_unavailable', 'feed_stale', 'notify_backlog', 'ai_error_rate', 'commission_enforcement'])
    assert.ok(ids.includes(expected), 'missing ' + expected + ' in ' + ids.join(','));
  assert.ok(evaluateAlerts(metrics).every(a => ['warning', 'critical'].includes(a.severity)));
});
test('prometheusText renders stable names with the runtime label and every metric section', () => {
  const text = prometheusText(base());
  assert.ok(text.startsWith('# HELP agentibe_runtime_info'));
  assert.ok(text.includes('agentibe_runtime_info{runtime="sqlite_dev"} 1'));
  for (const name of ['agentibe_connections_total', 'agentibe_connections_unavailable', 'agentibe_jobs_dead', 'agentibe_feed_stale', 'agentibe_notifications_queued', 'agentibe_ai_total', 'agentibe_ai_errors', 'agentibe_commerce_accrued_minor', 'agentibe_commerce_outstanding_minor', 'agentibe_commerce_buyer_reports_overdue'])
    assert.ok(text.includes(name + ' '), 'missing ' + name);
});
test('the dev admin collector aggregates real tables and stays admin-gated', async () => {
  const accounts = new SupplierAccounts(), dashboard = new SupplierDashboard({ file: ':memory:' }), suppliers = new SupplierAuth({ file: ':memory:' }), buyers = new BuyerAuth({ file: ':memory:' });
  await accounts.create({ businessName: 'Test supplier', website: 'https://supplier.example', country: 'BH', contactEmail: 'owner@supplier.example' }, owner);
  suppliers.db.prepare('INSERT INTO supplier_users VALUES(?,?,?,?,?,?)').run(owner.id, 'owner@supplier.example', 's', 'h', 'a'.repeat(64), Date.now());
  const runtime = new CommerceRuntime({ accounts, dashboard, siteReader: () => null }), ops = new AdminOperations({ accounts, dashboard, suppliers, buyers, runtime });
  try {
    runtime.db.prepare('INSERT INTO commerce_connections VALUES(?,?,?,?,?,?,?,?,?,?,?)').run('c1', owner.id, 'w1', 'w1', 'BH', 'Manama', 1, JSON.stringify({ id: 'c1', type: 'webhook-catalog' }), 'fp', 'op', '{}');
    const metrics = ops.monitoring(admin);
    assert.equal(metrics.runtime, 'sqlite_dev');
    assert.equal(metrics.connections.total, 1);
    assert.equal(metrics.connections.enabled, 1);
    assert.equal(metrics.feed.pushConnections, 1);
    assert.equal(metrics.feed.stale, 1);
    assert.equal(metrics.accounts.suppliers, 1);
    assert.ok(metrics.alerts.some(a => a.id === 'feed_stale'));
    assert.throws(() => ops.monitoring(owner), /Admin/);
  } finally { ops.close(); runtime.close(); dashboard.close(); suppliers.close(); buyers.close(); }
});
