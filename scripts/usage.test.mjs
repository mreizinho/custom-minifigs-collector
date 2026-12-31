import test from 'node:test';
import assert from 'node:assert/strict';
import { recordSpreadsheetUsage, sheetKey } from '../spreadsheet-usage.js';
import { usageRows } from '../admin/usage.js';

test('workbook origin survives reopens, switching sheets and restoring a previous sheet', async () => {
  const values = new Map();
  const summary = 'db/spreadsheetUsage/owner';
  const store = {
    db: 'db',
    doc: (...parts) => parts.join('/'),
    serverTimestamp: () => values.size + 1,
    runTransaction: (_, run) => run({
      get: key => ({ data: () => values.get(key) }),
      set: (key, data) => values.set(key, { ...values.get(key), ...data })
    })
  };
  const save = (id, action) => recordSpreadsheetUsage(store, 'owner', id, action);
  await save('legacy', 'observed');
  await save('legacy', 'discovered');
  assert.equal(values.get(summary).status, 'unknown');
  assert.equal(values.size, 1);
  await save('private-sheet-id', 'created');
  const first = values.get(summary);
  assert.equal(first.status, 'created');
  await save('private-sheet-id', 'observed');
  assert.equal(first, values.get(summary));
  await save('another', 'linked');
  assert.equal(values.get(summary).status, 'linked');
  const linked = values.get(summary).lastLinkedAt;
  await save('private-sheet-id', 'linked');
  assert.equal(values.get(summary).status, 'created');
  assert.equal(values.get(summary).lastCreatedAt, first.lastCreatedAt);
  assert.equal(values.get(summary).lastLinkedAt, linked);
  assert.ok(!JSON.stringify([...values]).includes('private-sheet-id'));
  assert.notEqual(await sheetKey('owner','same'), await sheetKey('other','same'));
});

test('Usage merges by account, includes non-premium users and uses the latest recorded session', () => {
  const item = (id, data) => ({ id, data: () => data });
  const profiles = [
    item('a', { email: 'a@example.com', lastSeenAt: { seconds: 4 } }),
    item('b', { email: 'b@example.com', lastSeenAt: { seconds: 2 } })
  ];
  const summaries = [
    item('a', { lastSignInAt: { seconds: 1 }, status: 'linked', lastCreatedAt: 1, lastLinkedAt: 3 }),
    item('c', { email: 'c@example.com', lastSignInAt: { seconds: 5 }, status: 'unknown' })
  ];
  const rows = usageRows(profiles, summaries);
  assert.deepEqual(rows.map(row => row.email), ['c@example.com','a@example.com','b@example.com']);
  assert.deepEqual(rows.map(row => row.status), ['unknown','linked','none']);
  assert.equal(rows[1].created, 1);
  assert.equal(rows[1].linked, 3);
});
