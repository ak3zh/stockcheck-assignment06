// Unit tests for validation and core logic. Run: npm test (node --test)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validateRequest } from '../src/validate.js';
import { checkCatalogue, checkPick } from '../src/inventory.js';

const data = JSON.parse(readFileSync(new URL('../data/catalogue.json', import.meta.url)));
const items = data.items;
const run = (sku, qty) => { const v = validateRequest(sku, qty); return v.ok ? checkPick(items, v.sku, v.quantity) : v; };

test('U1 normal request is approved with remaining stock', () => {
  assert.deepEqual([run('A100', '5').decision, run('A100', '5').remaining, run('A100', '5').reason], ['APPROVED', 35, 'OK']);
});
test('U2 code is trimmed and upper-cased', () => { assert.equal(run('  a100 ', '5').remaining, 35); });
test('U3 remaining equal to reorder level gives LOW_STOCK', () => {
  const r = run('A100', '30'); assert.equal(r.decision, 'APPROVED'); assert.equal(r.remaining, 10); assert.equal(r.reason, 'LOW_STOCK');
});
test('U4 picking the whole stock is allowed', () => { const r = run('C300', '12'); assert.equal(r.remaining, 0); assert.equal(r.reason, 'LOW_STOCK'); });
test('U5 one more than stock is rejected', () => { assert.equal(run('C300', '13').reason, 'INSUFFICIENT_STOCK'); });
test('U6 discontinued item is rejected', () => { assert.equal(run('E500', '1').reason, 'DISCONTINUED'); });
test('U7 unknown code is rejected', () => { assert.equal(run('Z999', '1').reason, 'UNKNOWN_SKU'); });
test('U8 bad code format is a validation error', () => { assert.deepEqual(run('A1', '1').errors, { sku: 'INVALID_SKU_FORMAT' }); });
test('U9 quantity limits', () => {
  for (const q of ['0', '51', '2.5', '-1', 'abc', '1e1']) assert.equal(run('A100', q).errors.quantity, 'INVALID_QUANTITY', q);
  assert.equal(run('A100', '1').decision, 'APPROVED');
  assert.equal(run('A100', '50').reason, 'INSUFFICIENT_STOCK');
});
test('U10 empty fields give both errors', () => { assert.deepEqual(run('', '').errors, { sku: 'EMPTY_SKU', quantity: 'EMPTY_QUANTITY' }); });
test('U11 repeated checks give the same result and do not change the catalogue', () => {
  const before = JSON.stringify(items);
  const results = [1, 2, 3].map(() => JSON.stringify(run('A100', '5')));
  assert.equal(new Set(results).size, 1);
  assert.equal(JSON.stringify(items), before);
});
test('U12 missing or malformed catalogue is detected', () => {
  assert.equal(checkCatalogue(null).error, 'CATALOGUE_UNAVAILABLE');
  assert.equal(checkCatalogue({ items: [] }).error, 'CATALOGUE_UNAVAILABLE');
  assert.equal(checkCatalogue({ items: [{ sku: 'A100', stock: -1, reorderLevel: 1, active: true }] }).error, 'CATALOGUE_INVALID');
  assert.equal(checkCatalogue(data).ok, true);
});
test('U13 duplicate codes and items without a name are rejected (review finding R2)', () => {
  const base = { stock: 1, reorderLevel: 0, active: true };
  assert.equal(checkCatalogue({ items: [{ sku: 'A100', name: 'x', ...base }, { sku: 'A100', name: 'y', ...base }] }).error, 'CATALOGUE_INVALID');
  assert.equal(checkCatalogue({ items: [{ sku: 'B200', ...base }] }).error, 'CATALOGUE_INVALID');
  assert.equal(checkCatalogue({ items: [{ sku: 'b2', name: 'x', ...base }] }).error, 'CATALOGUE_INVALID');
});
