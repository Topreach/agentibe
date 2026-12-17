import test from 'node:test';import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { retrieve, validateRequest, originGroup, haversineKm, withinRadius } from '../src/engine.mjs';
const fixtures = JSON.parse(await readFile(new URL('./fixtures.json', import.meta.url), 'utf8'));
const goods = () => fixtures.filter(x => x.category === 'goods');
const request = extra => ({ category: 'goods', transaction: 'buy', scope: 'local', buyerCountry: 'NG', searchArea: '', ...extra });
const lagos = { searchLat: 6.5244, searchLng: 3.3792 };
const driver = (id, country, area, lat, lng, serviceRadiusKm) => ({ id, authorized: true, categories: ['goods'], supplierCountry: country, supplierArea: area, supplierLat: lat, supplierLng: lng, serviceRadiusKm, search: async () => goods().map(o => ({ ...o, id: id + ':' + o.id, supplier: { ...o.supplier, country, area, lat, lng, serviceRadiusKm } })) });
test('validateRequest accepts coordinate pairs and rejects partial or out-of-range values', () => {
  validateRequest(request({ ...lagos, searchRadiusKm: 25 }));
  validateRequest(request({ searchLat: null, searchLng: null, searchArea: 'Lagos' }));
  assert.throws(() => validateRequest(request({ searchLat: null, searchLng: null })), /search area/);
  assert.throws(() => validateRequest(request({ searchLat: 6.5 })), /latitude and longitude/);
  assert.throws(() => validateRequest(request({ searchLat: '6.5', searchLng: 3.3 })), /latitude and longitude/);
  assert.throws(() => validateRequest(request({ ...lagos, searchRadiusKm: 900 })), /radius/);
  assert.throws(() => validateRequest(request({ searchRadiusKm: 25 })), /search area/);
});
test('originGroup uses haversine distance when coordinates exist and falls back to the area label', () => {
  const req = { ...request({}), scope: 'global', ...lagos, searchRadiusKm: 50 };
  assert.equal(originGroup({ country: 'NG', area: 'Ikeja', lat: 6.6018, lng: 3.3515 }, req), 'local');
  assert.equal(originGroup({ country: 'NG', area: 'Kano', lat: 12.0022, lng: 8.5920 }, req), 'domestic');
  assert.equal(originGroup({ country: 'NG', area: 'Lagos' }, { ...req, searchLat: null, searchLng: null, searchArea: 'Lagos' }), 'local');
  assert.equal(originGroup({ country: 'NG', area: 'Maiduguri' }, { ...req, searchLat: null, searchLng: null, searchArea: 'Lagos' }), 'domestic');
  assert.equal(originGroup({ country: 'DE', area: 'Berlin', lat: 52.52, lng: 13.405 }, req), 'foreign');
});
test('withinRadius honours the buyer radius and caps at a supplier-declared service radius', () => {
  const req = { ...request({}), ...lagos, searchRadiusKm: 40 };
  assert.equal(withinRadius(6.6018, 3.3515, req), true);
  assert.equal(withinRadius(7.3776, 3.9470, req), false);
  assert.equal(withinRadius(6.6018, 3.3515, req, 5), false);
  assert.equal(withinRadius(6.6018, 3.3515, req, 1000), true);
});
test('local scope reaches nearby suppliers by coordinates even when the area label differs', async () => {
  const drivers = [
    driver('label-miss-near', 'NG', 'Ikeja', 6.6018, 3.3515),
    driver('label-hit', 'NG', 'Lagos'),
    driver('far-domestic', 'NG', 'Kano', 12.0022, 8.5920),
    driver('foreign', 'DE', 'Berlin', 52.52, 13.405),
  ];
  const result = await retrieve(request({ scope: 'local', searchArea: 'Lagos', ...lagos, searchRadiusKm: 50 }), drivers, { timeoutMs: 50 });
  assert.equal(result.status, 'completed');
  assert.deepEqual(result.attempts.map(a => a.driver).sort(), ['label-hit', 'label-miss-near']);
});
test('global scope orders by real distance before domestic then foreign, and stamps distanceKm', async () => {
  const drivers = [
    driver('foreign', 'DE', 'Berlin', 52.52, 13.405),
    driver('domestic-far', 'NG', 'Kano', 12.0022, 8.5920),
    driver('local', 'NG', 'Ikeja', 6.6018, 3.3515),
    driver('domestic-nearish', 'NG', 'Ibadan', 7.3776, 3.9470),
  ];
  const result = await retrieve({ ...request({}), scope: 'global', ...lagos, searchRadiusKm: 50 }, drivers, { timeoutMs: 50 });
  assert.deepEqual(result.attempts.map(a => a.driver), ['local', 'domestic-nearish', 'domestic-far', 'foreign']);
  const offers = result.comparisons.flatMap(b => b.offers);
  const near = offers.find(o => o.id.startsWith('local:')), foreign = offers.find(o => o.id.startsWith('foreign:'));
  assert.equal(near.originGroup, 'local');
  assert.equal(foreign.originGroup, 'foreign');
  assert.ok(near.distanceKm > 0 && near.distanceKm < 20);
  assert.ok(foreign.distanceKm > 4000);
});
test('supplier serviceRadiusKm excludes suppliers outside their own delivery range', async () => {
  const drivers = [
    driver('courier', 'NG', 'Ibadan', 7.3776, 3.9470, 60),
    driver('nationwide', 'NG', 'Ibadan', 7.3776, 3.9470),
  ];
  const result = await retrieve(request({ scope: 'local', ...lagos, searchRadiusKm: 200 }), drivers, { timeoutMs: 50 });
  assert.deepEqual(result.attempts.map(a => a.driver), ['nationwide']);
});
test('haversineKm matches known city distances', () => {
  const d = haversineKm(6.5244, 3.3792, 52.52, 13.405);
  assert.ok(d > 5100 && d < 5300, 'Lagos to Berlin distance: ' + d);
});
