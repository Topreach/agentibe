import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { comparison, retrieve, presentListing, validateListing } from '../src/engine.mjs';
import { validateIntent } from '../src/categories.mjs';

const fixtures = JSON.parse(await readFile(new URL('./fixtures.json', import.meta.url), 'utf8'));
const request = category => ({ category, transaction: category === 'property' ? 'rent' : 'buy', scope: 'local', buyerCountry: 'NG', searchArea: 'Lagos' });
test('different rental periods and currencies stay in distinct price buckets', () => {
  const apartment = fixtures.find(x => x.category === 'property');
  const variants = [apartment, { ...apartment, id: 'annual', price: { ...apartment.price, basis: 'annual_rent' } }, { ...apartment, id: 'usd', price: { ...apartment.price, currency: 'USD' } }];
  assert.equal(comparison(variants, request('property')).length, 3);
});
test('foreign scope uses seller country, not asset or dispatch country', () => {
  const land = structuredClone(fixtures.find(x => x.category === 'land'));
  land.supplier.country = 'DE'; land.assetLocation = { country: 'GH' };
  const req = { ...request('land'), scope: 'foreign', supplierCountry: 'GH' };
  assert.equal(comparison([land], req).length, 0);
  assert.equal(comparison([land], { ...req, supplierCountry: 'DE' }).length, 1);
});
test('unquoted price is unknown, not a zero-price bargain', () => {
  const item = fixtures.find(x => x.category === 'goods');
  const unknown = { ...item, id: 'unknown', price: { ...item.price, amount: null } };
  const result = comparison([unknown, item], request('goods'));
  assert.equal(result[0].offers.at(-1).id, 'unknown');
  assert.equal(result[0].offers.at(-1).price.amount, null);
});
test('unlicensed or unsafe media is withheld, not invented', () => {
  const item = structuredClone(fixtures[0]);
  item.media = [{ type: 'image', url: 'https://example.test/photo.jpg', displayRights: false }, { type: 'image', url: 'javascript:alert(1)', displayRights: true }];
  assert.deepEqual(presentListing(item).media, []);
});
test('category-specific comparison shows missing title and history evidence', () => {
  assert.ok(presentListing(fixtures.find(x => x.category === 'land')).missingFields.includes('title_evidence'));
  assert.ok(presentListing(fixtures.find(x => x.category === 'vehicle')).missingFields.includes('history'));
});
test('missing sources are not reported as a successful exhaustive search', async () => {
  assert.equal((await retrieve(request('goods'), [])).status, 'no_connected_sources');
});
test('one timed-out supplier preserves another supplier result', async () => {
  const good = { id: 'good', authorized: true, categories: ['goods'], supplierCountry: 'NG', supplierArea: 'Lagos', search: async () => fixtures.filter(x => x.category === 'goods') };
  const slow = { ...good, id: 'slow', search: () => new Promise(() => {}) };
  const result = await retrieve(request('goods'), [good, slow], { timeoutMs: 8 });
  assert.equal(result.status, 'partial'); assert.ok(result.comparisons.length);
  assert.equal(result.attempts.find(x => x.driver === 'slow').status, 'timeout');
});
test('source evidence and explicit price basis are mandatory', () => {
  assert.throws(() => validateListing({ ...fixtures[0], source: null }));
  assert.throws(() => validateListing({ ...fixtures[0], price: { amount: 10, currency: 'USD' } }));
});
test('invented buyer attributes and unsupported visual observations are rejected', () => {
  const intent = { category: 'goods', transaction: 'buy', searchPhrase: 'keyboard', quantity: null, budget: null, currency: null, budgetPeriod: 'unknown', attributes: [{ name: 'waterproof', value: 'yes', unit: null, origin: 'buyer_text', evidenceQuote: 'waterproof' }], questions: [] };
  assert.throws(() => validateIntent(intent, 'I need a keyboard'));
  intent.attributes[0].origin = 'visual_observation';
  assert.throws(() => validateIntent(intent, 'I need a keyboard'));
});
test('budget and quantity require source quotes and every intent remains a draft', () => {
  const intent = { category: 'goods', transaction: 'buy', searchPhrase: 'keyboards', quantity: 12, quantityEvidence: '12 keyboards', budget: null, currency: null, budgetPeriod: 'per_unit', attributes: [], questions: [] };
  assert.equal(validateIntent(intent, 'I need 12 keyboards').needsBuyerReview, true);
  assert.throws(() => validateIntent({ ...intent, budget: 60 }, 'I need 12 keyboards'));
});
