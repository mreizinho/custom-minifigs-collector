import assert from 'node:assert/strict';
import { test } from 'node:test';
import { headers, currentWishlist, changesToAppend, rowData, sheetRow } from '../wishlist-sheets-data.mjs';
import worker from '../worker/reminder-api.js';

const item = (id, name, type = 'minifigs') => ({ id, name, type, notes: '=literal', quantity: 1 });
const change = (item, operation) => ({ id: item.id, type: item.type, item, operation });
const seedRow = entry => sheetRow(entry).map((value, index) => index === 9 ? 'Seeded' : value);

test('preserves independent edits and ignores retried operation IDs', () => {
  const first = change(item('sw1', 'Original'), 'first');
  const update = change(item('sw1', 'Edited'), 'edit');
  const other = change(item('sw2', 'Other'), 'other');
  const current = currentWishlist({ minifigs: [headers, ...[first, update, other, first].map(sheetRow)] });
  assert.deepEqual(current.items.map(i => i.name), ['Edited', 'Other']);
  assert.deepEqual(changesToAppend(current, [update], []), []);
});

test('imports browser changes over the source snapshot once and keeps deletions', () => {
  const seed = change(item('123', 'Spreadsheet version', 'sets'), 'seed');
  const local = change(item('123-1', 'Browser version', 'sets'), 'browser');
  const current = currentWishlist({ sets: [headers, seedRow(seed)] });
  assert.deepEqual(changesToAppend(current, [], [local]), [local]);
  const removed = { ...local, item: null, operation: 'removed' };
  const afterward = currentWishlist({ sets: [headers, seedRow(seed), sheetRow(local), sheetRow(removed)] });
  assert.deepEqual(afterward.items, []);
  assert.deepEqual(changesToAppend(afterward, [], [change(local.item, 'old-browser')]), []);
});

test('rejects unknown tab schemas and stores values without evaluating formulas', () => {
  assert.throws(() => currentWishlist({ sets: [['Name'], ['Other sheet']] }), /unexpected header/);
  const row = rowData(sheetRow(change(item('sw1', 'One'), 'first')));
  assert.deepEqual(row.values[7].userEnteredValue, { stringValue: '=literal' });
});

test('allows Wishlist only on its own route and requires sign-in for data', async () => {
  const origin = 'https://mreizinho.github.io';
  const request = (path, method, site = origin) => new Request('https://worker.example' + path, { method, headers: { Origin: site } });
  const preflight = await worker.fetch(request('/wishlist/sync', 'OPTIONS'), {});
  assert.equal(preflight.headers.get('Access-Control-Allow-Origin'), origin);
  assert.equal((await worker.fetch(request('/wishlist/sync', 'POST'), {})).status, 401);
  assert.equal((await worker.fetch(request('/wishlist/sync', 'POST', 'https://cmcollector.com'), {})).status, 401);
  assert.equal((await worker.fetch(request('/wishlist/sync', 'POST', 'https://example.com'), {})).status, 403);
  assert.equal((await worker.fetch(request('/google/access', 'OPTIONS'), {})).status, 403);
});
