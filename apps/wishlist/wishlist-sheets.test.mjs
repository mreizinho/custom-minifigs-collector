import assert from 'node:assert/strict';
import { test } from 'node:test';
import { headers, setsHeaders, legacyHeaders, currentWishlist, pendingChanges, rowData, sheetRow, readStorageItems, updateStorageSet } from './wishlist-sheets-data.mjs';
import { addStorageItems, synchronizeWishlist, updateStorageSelection } from './wishlist-sheets-sync.mjs';
import { hasWishlistShare, wishlistOwnerProfile } from './sheets-api.mjs';
import worker from '../../worker/reminder-api.js';

const item = (id, name, type = 'minifigs') => ({ id, name, type, notes: '=literal', quantity: 1 });
const change = (item, operation) => ({ id: item.id, type: item.type, item, operation });
const historyRow = ({ id, item, operation }, action = item ? 'Saved' : 'Removed') =>
  [id, ...Array(8).fill(''), action, operation, item ? JSON.stringify(item) : ''];

test('Storage batch edits preserve other cells, handle repeated IDs and update both tabs atomically', async () => {
  const tabs = [
    [['ID', 'Name', 'Location'], ['sw1', 'Pilot', 'Shelf'], [], ['sw1', 'Pilot', 'Box']],
    [['ID', 'Tags', 'Location', 'Notes'], [10316, '["Icons"]', 'Shelf', 'Keep'], [123, 'Other, Spare', 'Box']]
  ];
  const [pilot, other, set, spare] = readStorageItems(tabs);
  assert.deepEqual(spare.tags, ['Other', 'Spare']);
  const writes = [];
  const request = async (path, body) => {
    if (path.startsWith('?fields=')) return { sheets: ['Storage Minifigs', 'Storage Sets'].map((title, sheetId) =>
      ({ properties: { title, sheetId, gridProperties: { columnCount: 3 } } })) };
    assert.equal(path, ':batchUpdate');
    writes.push(body.requests);
  };
  const targets = [other, set];
  assert.equal(await updateStorageSelection(request, tabs, { field: 'tag', value: 'New', targets }), 2);
  assert.equal(writes.length, 1);
  assert.ok(writes[0][0].appendDimension);
  const edits = writes[0].slice(1).map(({ updateCells: edit }) =>
    [edit.start.sheetId, edit.start.rowIndex, edit.start.columnIndex, edit.rows[0].values[0].userEnteredValue.stringValue]);
  assert.deepEqual(edits, [[0, 0, 3, 'Tags'], [0, 3, 3, '["New"]'], [1, 1, 1, '["Icons","New"]']]);
  assert.equal(await updateStorageSelection(request, tabs, { field: 'location', value: '=Box', targets }), 2);
  assert.equal(writes[1].length, 2);
  for (const { updateCells: edit } of writes[1]) {
    assert.equal(edit.start.columnIndex, 2);
    assert.deepEqual(edit.rows, [rowData(['=Box'])]);
  }
  assert.equal(await updateStorageSelection(request, tabs, { field: 'tag', value: 'icons', targets: [set] }), 0);
  await assert.rejects(updateStorageSelection(request, tabs, {
    field: 'location', value: 'Desk', targets: [pilot, { ...set, location: 'Moved' }]
  }), { status: 409 });
  await assert.rejects(updateStorageSelection(request, tabs, { field: 'Notes', value: 'Bad', targets }), { status: 400 });
  assert.equal(writes.length, 2);
});

test('Storage deletion targets the confirmed row and rejects stale or identical duplicates', async () => {
  const header = ['ID', 'Name', 'Price RRP', 'Location', 'Notes', 'Quantity'];
  const other = [3836, 'Magikus', 20, 'Attic', '', 1];
  const target = [3836, 'Magikus', 20, 'Attic', '', 2];
  const rows = [header, other, target];
  const before = readStorageItems([[], rows])[1];
  const edit = { id: '3836', before, after: null };
  const requests = [];
  await updateStorageSet((...args) => requests.push(args), rows, edit, 17);
  assert.deepEqual(requests, [[':batchUpdate', { requests: [
    { deleteDimension: { range: { sheetId: 17, dimension: 'ROWS', startIndex: 2, endIndex: 3 } } }
  ] }]]);
  const shouldNotWrite = () => assert.fail('Unexpected Storage write');
  await assert.rejects(() => updateStorageSet(shouldNotWrite, [header, other], edit, 17), { status: 409 });
  await assert.rejects(() => updateStorageSet(shouldNotWrite, [...rows, target], edit, 17), { status: 409 });
});

test('invitation identifies the owner of the linked spreadsheet', async () => {
  const photoLink = 'https://lh3.googleusercontent.com/owner-photo';
  const owners = [{ me: false, displayName: 'Other user' }, { me: true, displayName: 'Workbook Owner', photoLink }];
  const result = await wishlistOwnerProfile(async path => {
    assert.match(path, /^\/files\/workbook\?fields=/);
    return { ownedByMe: true, owners };
  }, 'workbook');
  assert.deepEqual(result, { name: 'Workbook Owner', photo: photoLink });
  assert.deepEqual(await wishlistOwnerProfile(async () => ({ ownedByMe: false, owners }), 'workbook'), { name: '', photo: '' });
});

test('only active, individually shared Google accounts qualify for Wishlist access', async () => {
  const calls = [];
  const drive = async path => {
    calls.push(path);
    if (calls.length === 2) return { permissions: [{ type: 'user', role: 'writer', emailAddress: 'VIEWER@example.com' }] };
    return {
      nextPageToken: 'next',
      permissions: [
        { type: 'anyone', role: 'reader' },
        { type: 'group', role: 'reader', emailAddress: 'viewer@example.com' },
        { type: 'user', role: 'reader', emailAddress: 'viewer@example.com', deleted: true },
        { type: 'user', role: 'reader', emailAddress: 'viewer@example.com', expirationTime: '2020-01-01T00:00:00Z' }
      ]
    };
  };
  assert.equal(await hasWishlistShare(drive, 'workbook', 'viewer@example.com'), true);
  assert.match(calls[1], /pageToken=next/);
  assert.equal(await hasWishlistShare(async () => ({ permissions: [{ type: 'anyone', role: 'reader' }] }),
    'workbook', 'stranger@example.com'), false);
});

test('read-only Wishlist loads legacy rows without migrating them or applying changes', async () => {
  const record = change(item('sw1', 'Saved figure'), 'first');
  const items = await synchronizeWishlist(async (path, body) => {
    assert.equal(body, undefined);
    if (path.startsWith('?')) return { sheets: [{ properties: { title: 'Wishlist Minifigs' } }] };
    assert.ok(path.startsWith('/values:batchGet?'));
    return { valueRanges: [{ values: [legacyHeaders, historyRow(record)] }] };
  }, { readOnly: true, pending: [change(item('sw2', 'Injected change'), 'other')] });
  assert.deepEqual(items.map(item => item.name), ['Saved figure']);
});

test('preserves independent edits and ignores retried operation IDs', () => {
  const first = change(item('sw1', 'Original'), 'first');
  const update = change(item('sw1', 'Edited'), 'edit');
  const other = change(item('sw2', 'Other'), 'other');
  const current = currentWishlist({ minifigs: [legacyHeaders, ...[first, update, other, first].map(entry => historyRow(entry))] });
  assert.deepEqual([...current.items.values()].map(i => i.name), ['Edited', 'Other']);
  assert.deepEqual(pendingChanges(current, [update], []), []);
});

test('imports browser changes over the source snapshot once and keeps deletions', () => {
  const seed = change(item('123', 'Spreadsheet version', 'sets'), 'seed');
  const local = change(item('123-1', 'Browser version', 'sets'), 'browser');
  const current = currentWishlist({ sets: [legacyHeaders, historyRow(seed, 'Seeded')] });
  assert.deepEqual(pendingChanges(current, [], [local]), [local]);
  const removed = { ...local, item: null, operation: 'removed' };
  const afterward = currentWishlist({ sets: [legacyHeaders, historyRow(seed, 'Seeded'), historyRow(local), historyRow(removed)] });
  assert.equal(afterward.items.size, 0);
  assert.deepEqual(pendingChanges(afterward, [], [change(local.item, 'old-browser')]), []);
});

test('rejects unknown tab schemas and stores values without evaluating formulas', () => {
  assert.throws(() => currentWishlist({ sets: [['Name'], ['Other sheet']] }), /unexpected header/);
  const row = rowData(sheetRow(item('sw1', 'One')));
  assert.deepEqual(row.values[7].userEnteredValue, { stringValue: '=literal' });
});

test('reads existing Wishlist rows and adds a Tags column on the first tagged edit', async () => {
  const original = item('sw1', 'One');
  const tagged = { ...original, tags: ['Gift', 'Star Wars'] };
  const oldHeaders = headers.slice(0, -1);
  const oldRows = [oldHeaders, sheetRow(original).slice(0, -1)];
  const tabs = [
    { sheetId: 10, title: 'Wishlist Minifigs', gridProperties: { columnCount: oldHeaders.length, rowCount: 20 } },
    { sheetId: 11, title: 'Wishlist Sets', gridProperties: { columnCount: headers.length, rowCount: 20 } }
  ];
  let edits;
  const request = async (path, body) => {
    if (path.startsWith('?fields=')) return { sheets: tabs.map(properties => ({ properties })) };
    if (path.startsWith('/values:batchGet?')) return { valueRanges: [{ values: oldRows }, { values: [headers] }] };
    edits = body.requests;
  };
  assert.equal((await synchronizeWishlist(request, { readOnly: true }))[0].id, 'sw1');
  assert.equal(edits, undefined);
  await synchronizeWishlist(request, { pending: [change(tagged, 'tagged')], legacy: [] });
  assert.ok(edits.some(edit => edit.appendDimension?.dimension === 'COLUMNS'));
  const rows = edits.filter(edit => edit.updateCells?.start.sheetId === 10)
    .map(edit => edit.updateCells.rows[0].values.map(cell => Object.values(cell.userEnteredValue)[0]));
  assert.deepEqual(rows[0], ['Tags']);
  assert.deepEqual(currentWishlist({ minifigs: [[...oldHeaders, ...rows[0]], rows[1]] }).items.get('minifigs:sw1').tags, tagged.tags);
});

test('Wishlist Sets edits preserve the two price columns and Location', async () => {
  const layout = setsHeaders.slice(0, -1);
  layout[4] = 'Price RRP';
  const rows = [layout, ['10300', 'Time Machine', 'Icons', 'priority', 120, 110, 100, 2, 'Shelf', 'Gift']];
  let edits;
  const request = async (path, body) => {
    if (path.startsWith('?fields=')) return { sheets: [
      { properties: { sheetId: 10, title: 'Wishlist Minifigs' } },
      { properties: { sheetId: 11, title: 'Wishlist Sets', gridProperties: { columnCount: layout.length, rowCount: 20 } } }
    ] };
    if (path.startsWith('/values:batchGet?')) return { valueRanges: [{ values: [headers] }, { values: rows }] };
    edits = body.requests;
  };
  const [set] = await synchronizeWishlist(request, { readOnly: true });
  assert.equal(set.status, 'priority');
  assert.equal(set.price, 120);
  assert.equal(set.quantity, 2);
  assert.equal(set.notes, 'Gift');
  await synchronizeWishlist(request, { pending: [change({ ...set, price: 115 }, 'set-price')], legacy: [] });
  const headerEdit = edits.find(edit => edit.updateCells?.start.rowIndex === 0).updateCells;
  assert.equal(headerEdit.start.columnIndex, layout.length);
  assert.deepEqual(headerEdit.rows[0], rowData(['Tags']));
  const ranges = edits.flatMap(edit => edit.updateCells?.start.rowIndex === 1
    ? [[edit.updateCells.start.columnIndex, edit.updateCells.rows[0].values.length]] : []);
  assert.deepEqual(ranges, [[0, 5], [7, 1], [9, 8]]);
});

test('direct Storage adds use only the destination tab and skip previously stored IDs', async () => {
  const set = { type: 'sets', id: '10300', name: 'Time Machine', price: 199.99 };
  const minifig = { ...item('sw1', 'One'), priority: true };
  const edits = [];
  const request = async (path, body) => {
    if (path.startsWith('?fields=')) return { sheets: ['Storage Minifigs', 'Storage Sets'].map((title, index) =>
      ({ properties: { title, sheetId: index + 10 } })) };
    if (path.startsWith('?ranges=')) return { sheets: [{ data: [
      { rowData: [rowData(['ID', 'Name', 'Theme', 'Status', 'Price RRP', 'Price AVG BL'])] }
    ] }] };
    if (path.startsWith('/values:batchGet?')) return { valueRanges: [{ values: [['ID', 'Name', 'Status', 'Priority']] }] };
    assert.equal(path, ':batchUpdate');
    edits.push(...body.requests);
  };
  assert.equal(await addStorageItems(request, [], [set], async () => 183.12), 1);
  assert.equal(await addStorageItems(request, [set], [{ ...set, id: '10300-1' }]), 0);
  assert.equal(await addStorageItems(request, [], [minifig, minifig]), 1);
  assert.deepEqual(edits.map(edit => edit.appendCells.sheetId), [11, 10]);
  assert.deepEqual(edits[0].appendCells.rows, [rowData([10300, 'Time Machine', '', '', 199.99, 183.12])]);
  assert.deepEqual(edits[1].appendCells.rows, [rowData(['sw1', 'One', 'owned', false])]);
  await assert.rejects(addStorageItems(request, [], [set, minifig]), { status: 400 });
  assert.equal(edits.length, 2);
});

test('moves newly owned minifigs and sets in one workbook update and clears Priority', async () => {
  const minifig = { ...item('sw1', 'One'), priority: true };
  const set = { type: 'sets', id: '10300', name: 'Time Machine', status: 'wanted' };
  const titles = ['Wishlist Minifigs', 'Wishlist Sets', 'Storage Minifigs', 'Storage Sets'];
  const format = { horizontalAlignment: 'RIGHT', numberFormat: { type: 'NUMBER', pattern: '0' } };
  const layout = ['ID', 'Name', 'Theme', 'Status', 'Price RRP', 'Price AVG BL'];
  let edits;
  const request = async (path, body) => {
    if (path.startsWith('?fields=')) return { sheets: titles.map((title, i) => ({ properties: {
      title, sheetId: i + 10, gridProperties: { columnCount: 20, rowCount: 20 }
    } })) };
    if (body) { edits = body.requests; return {}; }
    if (path.startsWith('?ranges=')) return { sheets: [{ data: [
      { rowData: [rowData(layout)] },
      { rowData: [{ values: [{ userEnteredValue: { numberValue: 10200 }, userEnteredFormat: format }] }, rowData(['10201'])] }
    ] }] };
    if (path.includes('Storage')) return { valueRanges: [{ values: [['ID', 'Name', 'Status', 'Priority']] }] };
    return { valueRanges: [minifig, set].map(entry => ({ values: [headers, sheetRow(entry)] })) };
  };
  const saved = await synchronizeWishlist(request, { legacy: [], pending: [
    change({ ...minifig, collectionState: 'owned' }, 'own-fig'),
    change({ ...set, status: 'acquired', price: 199.99 }, 'own-set')
  ] }, async id => {
    assert.equal(id, '10300');
    return 183.12;
  });
  assert.deepEqual(saved, []);
  assert.deepEqual(edits.flatMap(edit => edit.appendCells ? [edit.appendCells.sheetId] : []), [12, 13]);
  assert.deepEqual(edits.find(edit => edit.appendCells?.sheetId === 12).appendCells.rows[0],
    rowData(['sw1', 'One', 'owned', false]));
  const storage = edits.find(edit => edit.appendCells?.sheetId === 13).appendCells;
  assert.equal(storage.fields, 'userEnteredValue,userEnteredFormat');
  const expected = rowData([10300, 'Time Machine', '', '', 199.99, 183.12]);
  expected.values[0].userEnteredFormat = format;
  assert.deepEqual(storage.rows, [expected]);
  assert.deepEqual(edits.flatMap(edit => edit.deleteDimension ? [edit.deleteDimension.range.sheetId] : []), [10, 11]);
});

test('migrates the latest live items, then applies edits and deletes to the item rows', async () => {
  const original = change(item('sw1', 'Original'), 'original');
  const edited = change({
    ...original.item, name: 'Edited', priority: true, collectionState: 'owned', addedAt: 123,
    price: 4.5, priceInfo: { condition: 'new', retrievedAt: '2026-12-01' },
    themeInfo: { source: 'bricklink', retrievedAt: '2026-12-02' }
  }, 'edited');
  const retired = change(item('sw2', 'Deleted'), 'old');
  const tabs = [
    { sheetId: 10, title: 'Wishlist Minifigs', gridProperties: { columnCount: 12, rowCount: 20 } },
    { sheetId: 11, title: 'Wishlist Sets', gridProperties: { columnCount: 26, rowCount: 20 } }
  ];
  const rows = new Map([
    [10, [legacyHeaders, historyRow(original), historyRow(retired), historyRow(edited), historyRow({ ...retired, item: null, operation: 'removed' })]],
    [11, [legacyHeaders]]
  ]);
  let metadata = [];
  let loseWriteResponse = false;
  const batches = [];
  const unpack = row => row.values.map(cell => Object.values(cell.userEnteredValue)[0]);
  const request = async (path, body) => {
    if (path.startsWith('?fields=')) return { sheets: tabs.map(properties => ({ properties })), developerMetadata: metadata };
    if (path.startsWith('/values:batchGet?')) return { valueRanges: tabs.map(tab => ({ values: rows.get(tab.sheetId) })) };
    batches.push(body.requests);
    for (const edit of body.requests) {
      if (edit.deleteDeveloperMetadata) {
        const { metadataValue } = edit.deleteDeveloperMetadata.dataFilter.developerMetadataLookup;
        metadata = metadata.filter(entry => entry.metadataValue !== metadataValue);
      }
      if (edit.createDeveloperMetadata) metadata = [edit.createDeveloperMetadata.developerMetadata];
      if (edit.updateCells) {
        const { start, rows: values } = edit.updateCells;
        rows.get(start.sheetId).splice(start.rowIndex, values.length, ...values.map(unpack));
      }
      if (edit.appendCells) rows.get(edit.appendCells.sheetId).push(...edit.appendCells.rows.map(unpack));
      if (edit.deleteDimension) {
        const { sheetId, startIndex, endIndex } = edit.deleteDimension.range;
        rows.get(sheetId).splice(startIndex, endIndex - startIndex);
      }
    }
    if (loseWriteResponse) {
      loseWriteResponse = false;
      throw Error('Connection lost after Sheets committed the batch');
    }
  };
  const migrate = await synchronizeWishlist(request, { pending: [], legacy: [] });
  assert.deepEqual(migrate, [edited.item]);
  assert.deepEqual(rows.get(10), [headers, rowData(sheetRow(edited.item)).values.map(cell => Object.values(cell.userEnteredValue)[0])]);
  assert.deepEqual(rows.get(11), [headers]);
  assert.ok(batches[0].some(edit => edit.appendDimension?.dimension === 'COLUMNS'));
  const update = change({ ...edited.item, name: 'Updated in place' }, 'update');
  const add = change(item('sw3', 'Added'), 'add');
  loseWriteResponse = true;
  const saved = await synchronizeWishlist(request, { pending: [update, add], legacy: [change(retired.item, 'old-browser')] });
  assert.deepEqual(saved.map(item => item.name), ['Updated in place', 'Added']);
  assert.equal(batches.length, 2);
  assert.equal(batches[1].find(edit => edit.updateCells)?.updateCells.start.rowIndex, 1);
  assert.equal(batches[1].find(edit => edit.appendCells)?.appendCells.rows.length, 1);
  const removed = await synchronizeWishlist(request, { pending: [{ ...update, item: null, operation: 'delete' }], legacy: [] });
  assert.deepEqual(removed.map(item => item.id), ['sw3']);
  assert.equal(rows.get(10).length, 2);
});

test('allows Wishlist only on its own route and requires sign-in for data', async () => {
  const origin = 'https://cmcollector.com';
  const request = (path, method, site = origin) => new Request('https://worker.example' + path, { method, headers: { Origin: site } });
  const preflight = await worker.fetch(request('/wishlist/sync', 'OPTIONS'), {});
  assert.equal(preflight.headers.get('Access-Control-Allow-Origin'), origin);
  assert.equal((await worker.fetch(request('/wishlist/sync', 'POST'), {})).status, 401);
  assert.equal((await worker.fetch(request('/wishlist/share', 'POST'), {})).status, 401);
  assert.equal((await worker.fetch(request('/wishlist/share', 'GET'), {})).status, 405);
  const invitation = await worker.fetch(request('/wishlist/invitation', 'POST'), {});
  assert.deepEqual(await invitation.json(), { name: '', photo: '' });
  assert.equal(invitation.headers.get('Cache-Control'), 'private, no-store');
  assert.equal((await worker.fetch(request('/wishlist/sync', 'POST', 'https://mreizinho.github.io'), {})).status, 403);
  assert.equal((await worker.fetch(request('/wishlist/sync', 'POST', 'https://example.com'), {})).status, 403);
});
