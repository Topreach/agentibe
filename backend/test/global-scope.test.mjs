import test from 'node:test';import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { retrieve, comparison, originGroup } from '../src/engine.mjs';
import { offerEvidence } from '../src/offer-evidence.mjs';
import { CommerceRuntime } from '../src/commerce.mjs';
const fixtures = JSON.parse(await readFile(new URL('./fixtures.json', import.meta.url), 'utf8'));
const goods = () => fixtures.filter(x => x.category === 'goods');
const request = scope => ({ category: 'goods', transaction: 'buy', scope, buyerCountry: 'NG', searchArea: 'Lagos' });
const driver = (id, country, area) => ({ id, authorized: true, categories: ['goods'], supplierCountry: country, supplierArea: area, search: async () => goods().map(o => ({ ...o, id: id + ':' + o.id, supplier: { ...o.supplier, country, area } })) });
test('global scope searches local, domestic and foreign suppliers together, prioritised by proximity', async () => {
  const drivers = [driver('far-1', 'DE', 'Berlin'), driver('local-1', 'NG', 'Lagos'), driver('home-1', 'NG', 'Abuja'), driver('far-2', 'GB', 'London')];
  const result = await retrieve(request('global'), drivers, { timeoutMs: 50 });
  assert.equal(result.status, 'completed');
  assert.deepEqual(result.attempts.map(a => a.driver), ['local-1', 'home-1', 'far-1', 'far-2']);
  assert.ok(result.scopeNotice.includes('Local, domestic and worldwide'));
  const offers = result.comparisons.flatMap(b => b.offers);
  assert.deepEqual([...new Set(offers.map(o => o.originGroup))].sort(), ['domestic', 'foreign', 'local']);
});
test('global scope truncates at twelve connections and discloses the omitted suppliers', async () => {
  const drivers = [driver('local-1', 'NG', 'Lagos'), ...Array.from({ length: 14 }, (_, i) => driver('far-' + i, 'DE', 'Berlin'))];
  const result = await retrieve(request('global'), drivers, { timeoutMs: 50 });
  assert.equal(result.attempts.length, 12);
  assert.equal(result.attempts[0].driver, 'local-1');
  assert.ok(result.scopeNotice.includes('3 further connected suppliers were not contacted'));
});
test('foreign and local scopes keep their exclusive behaviour and supplier countries', async () => {
  const drivers = [driver('local-1', 'NG', 'Lagos'), driver('home-1', 'NG', 'Abuja'), driver('far-1', 'DE', 'Berlin')];
  assert.deepEqual((await retrieve(request('local'), drivers, { timeoutMs: 50 })).attempts.map(a => a.driver), ['local-1']);
  const foreign = await retrieve({ ...request('foreign'), supplierCountry: 'DE' }, drivers, { timeoutMs: 50 });
  assert.deepEqual(foreign.attempts.map(a => a.driver), ['far-1']);
  assert.equal(originGroup({ country: 'NG', area: 'Lagos' }, request('global')), 'local');
  assert.equal(originGroup({ country: 'NG', area: 'Abuja' }, request('global')), 'domestic');
  assert.equal(originGroup({ country: 'DE', area: 'Berlin' }, request('global')), 'foreign');
  assert.equal(originGroup({ country: 'DE', area: 'Berlin' }, { ...request('global'), searchArea: '' }), 'foreign');
});
test('comparison keeps every origin under global scope while foreign keeps only the chosen country', () => {
  const listing = (country, area) => ({ ...structuredClone(goods()[0]), id: country, supplier: { ...goods()[0].supplier, country, area } });
  const pool = [listing('NG', 'Lagos'), listing('NG', 'Abuja'), listing('DE', 'Berlin')];
  assert.equal(comparison(pool, request('global')).flatMap(b => b.offers).length, 3);
  assert.equal(comparison(pool, { ...request('foreign'), supplierCountry: 'DE' }).flatMap(b => b.offers).length, 1);
});
test('peer offers become alternative-offer evidence facts with their own sources', () => {
  const offer = { title: 'Desk', description: 'x', supplier: { name: 'Shop', country: 'NG', area: 'Lagos' }, price: { amount: '100', currency: 'USD', basis: 'per_unit' }, source: { url: 'https://supplier.example.com/desk', sourceType: 'live_api', retrievedAt: '2026-11-15T10:00:00+03:00' }, specifications: {}, rows: [], supplierKnowledge: [], peerOffers: [{ title: 'Monitor', price: { amount: '50', currency: 'USD', basis: 'per_unit' }, supplier: 'Other shop', country: 'DE', area: 'Berlin', availability: 'in_stock', sourceUrl: 'https://other.example.com/monitor' }, { title: 'Chair', price: { amount: null }, supplier: 'Third', country: 'NG', area: 'Abuja', availability: null, sourceUrl: 'https://third.example.com/chair' }] };
  const facts = offerEvidence(offer);
  const alternatives = facts.filter(f => f.field.startsWith('alternative offer'));
  assert.equal(alternatives.length, 2);
  assert.ok(alternatives[0].value.includes('50 USD'));
  assert.ok(alternatives[0].value.includes('Other shop, Berlin, DE'));
  assert.equal(alternatives[0].sourceUrl, 'https://other.example.com/monitor');
  assert.ok(alternatives[1].value.includes('price not listed'));
});
test('questionContext attaches same-category peer offers from the buyer live result list', async () => {
  const runtime = new CommerceRuntime({ accounts: {}, dashboard: {}, siteReader: () => null, driverFactory: () => ({ capabilities: { knowledge: true }, knowledge: async () => [] }) });
  try {
    runtime.db.prepare('INSERT INTO commerce_connections VALUES(?,?,?,?,?,?,?,?,?,?,?)').run('c1', 's1', 'w1', 'w1', 'NG', 'Lagos', 1, JSON.stringify({ id: 'c1', type: 'agentibe-v2' }), 'fp', 'op', '{}');
    runtime.current = () => ({ url: 'https://supplier.example.com' });
    const put = (token, offerId, category) => runtime.db.prepare('INSERT INTO commerce_offers VALUES(?,?,?,?)').run(createHash('sha256').update(token).digest('hex'), 'owner', JSON.stringify({ offer: { id: offerId, title: 'Item ' + offerId, supplier: { name: 'Shop', country: 'NG', area: 'Lagos' }, price: { amount: '10', currency: 'USD', basis: 'per_unit' }, source: { url: 'https://supplier.example.com/' + offerId } }, rowId: 'c1', request: { category } }), runtime.clock() + 600000);
    put('a'.repeat(64), 'sel', 'goods'); put('b'.repeat(64), 'peer-1', 'goods'); put('c'.repeat(64), 'peer-2', 'services');
    const saved = runtime.offer('a'.repeat(64), 'owner');
    const context = await runtime.questionContext(saved, { owner: 'owner' });
    assert.deepEqual(context.peerOffers.map(p => p.title), ['Item peer-1']);
    assert.equal(context.supplierKnowledgeStatus, 'empty');
    const without = await runtime.questionContext(saved);
    assert.equal(without.peerOffers, undefined);
  } finally { runtime.close(); }
});
