import assert from 'node:assert/strict';
import { once } from 'node:events';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';
import { recentCataloguePage } from './bricklink-catalogue.js';

const live = process.env.WISHLIST_LIVE_TEST === '1' || process.argv.includes('--live');
const clientFetch = globalThis.fetch;
if (!live) {
  process.env.BRICKLINK_CONSUMER_KEY ||= 'test';
  process.env.BRICKLINK_CONSUMER_SECRET ||= 'test';
  process.env.BRICKLINK_TOKEN ||= 'test';
  process.env.BRICKLINK_TOKEN_SECRET ||= 'test';
  process.env.BRICKSET_API_KEY ||= 'test';
  globalThis.fetch = async (input, options) => {
    const url = new URL(input);
    if (url.hostname === 'api.bricklink.com') {
      if (url.pathname.endsWith('/categories/123')) {
        return Response.json({ meta: { code: 200 }, data: { category_id: 123, category_name: 'Collectible Minifigures' } });
      }
      if (url.pathname.endsWith('/price')) {
        assert.match(url.pathname, /\/MINIFIG\/col001\/price$/);
        assert.equal(url.searchParams.get('guide_type'), 'sold');
        assert.equal(url.searchParams.get('currency_code'), 'EUR');
        const used = url.searchParams.get('new_or_used') === 'U';
        return Response.json({ meta: { code: 200 }, data: { currency_code: 'EUR', total_quantity: used ? 3 : 0, avg_price: used ? '12.34' : '0' } });
      }
      assert.match(url.pathname, /\/MINIFIG\/col001$/);
      assert.match(options.headers.Authorization, /^OAuth /);
      return Response.json({ meta: { code: 200 }, data: { name: 'Test minifig', category_id: 123, image_url: '//img.bricklink.com/example.png' } });
    }
    assert.equal(url.hostname, 'brickset.com');
    assert.equal(JSON.parse(options.body.get('params')).setNumber, '99999999-1');
    return Response.json({ status: 'success', sets: [
      { number: '99999999', numberVariant: 2, name: 'Different variant' },
      { number: '99999999', numberVariant: 1, name: 'Test set' }
    ] });
  };
}
process.env.WISHLIST_PORT = '0';
const { server } = await import('./server.mjs');
if (!server.listening) await once(server, 'listening');
const origin = `http://127.0.0.1:${server.address().port}`;

test('BrickLink parts lookup shows LEGO colour names with BrickLink names as a fallback', async () => {
  const { lookupMinifigureParts } = await import('../../worker/bricklink.js');
  const credentials = { consumerKey: 'key', consumerSecret: 'secret', token: 'token', tokenSecret: 'secret' };
  const parts = await lookupMinifigureParts('sw1477', credentials, async (url, options) => {
    assert.match(options.headers.Authorization, /^OAuth /);
    if (url === 'https://api.bricklink.com/api/store/v1/colors') {
      return Response.json({ meta: { code: 200 }, data: [
        { color_id: 89, color_name: 'Dark Purple' }, { color_id: 999, color_name: 'Unmapped Colour' }
      ] });
    }
    assert.equal(url, 'https://api.bricklink.com/api/store/v1/items/MINIFIG/sw1477/subsets');
    return Response.json({ meta: { code: 200 }, data: [{ match_no: 0, entries: [
      { item: { type: 'PART', no: '7251', name: 'Headgear' }, color_id: 89, quantity: 1 },
      { item: { type: 'PART', no: '36036', name: 'Lower Body' }, color_id: 999, quantity: 1, is_alternate: true },
      { item: { type: 'PART', no: '3626pb3999', name: 'Head' }, color_id: 90, quantity: 1 },
      { item: { type: 'PART', no: 'extra', name: 'Extra' }, color_id: 0, quantity: 0, extra_quantity: 1 }
    ] }] });
  });
  assert.deepEqual(parts, [
    { id: '7251', name: 'Headgear', quantity: 1, alternate: false, colorName: 'Medium Lilac', image: 'https://img.bricklink.com/ItemImage/PT/89/7251.t1.png' },
    { id: '36036', name: 'Lower Body', quantity: 1, alternate: true, colorName: 'Unmapped Colour', image: 'https://img.bricklink.com/ItemImage/PT/999/36036.t1.png' },
    { id: '3626pb3999', name: 'Head', quantity: 1, alternate: false, colorName: 'Light Nougat', image: 'https://img.bricklink.com/ItemImage/PT/90/3626pb3999.t1.png' }
  ]);
});

test('Wishlist cards require confirmation before marking sets and minifigs as owned', async () => {
  const source = readFileSync(new URL('./app.js', import.meta.url), 'utf8');
  const prompts = [], saved = [], brickset = [];
  const button = {
    dataset: {}, classList: { toggle() {} }, setAttribute() {}, matches: () => false,
    addEventListener(event, handler) { this[event] = handler; }
  };
  const context = vm.createContext({
    window: { collectorCatalogue: { source: 'wishlist', statusButton: () => button } },
    integration: true, editingEnabled: true, wishlistRole: 'owner', accountUser: {}, storageMode: undefined,
    node: (_, cls, textContent) => ({ textContent }),
    confirmWishlistBatch: async (_, action, fields) => { prompts.push(fields[0].textContent); return context.answer; },
    askConfirmation: async message => { prompts.push(message); return context.answer; },
    accountApi: {
      readBricksetMinifigOwnership: async () => ({ ownedLoose: 0, ownedTotal: 0 }),
      markMinifigOwnedInBrickset: async (_, id) => brickset.push(id)
    },
    persist: next => saved.push(next[0]), render() {}
  });
  vm.runInContext(source.slice(source.indexOf('const identity ='), source.indexOf('const selectedWishlistCards'))
    + source.slice(source.indexOf('const pendingBricksetOwnership ='), source.indexOf('function card(item, minifigs)')), context);
  for (const item of [
    { type: 'sets', id: '10316', name: 'Rivendell', status: 'wanted' },
    { type: 'minifigs', id: 'sw1', name: 'Pilot', collectionState: 'wishlist' }
  ]) {
    context.items = [item];
    context.cardStatusAction(item, 'owned', 'check', 'Mark as owned');
    context.answer = false;
    await button.click();
    assert.ok(prompts.pop().includes(item.name + ' (' + item.id + ')'));
    assert.equal(saved.length, 0);
    assert.deepEqual(brickset, []);
    assert.equal(button.disabled, false);
    context.answer = true;
    await button.click();
    assert.equal(prompts.pop().includes(item.id), true);
    assert.equal(saved.length, 1);
    assert.equal(saved[0].status || saved[0].collectionState, item.type === 'sets' ? 'acquired' : 'owned');
    saved.pop();
  }
  assert.deepEqual(brickset, ['sw1']);
  context.wishlistRole = 'editor';
  context.answer = false;
  await button.click();
  assert.match(prompts.pop(), /Pilot.*Storage/);
  assert.equal(saved.length, 0);
});

test('Wishlist batch actions include sets and reserve Brickset loose copies for minifigs', async () => {
  const source = readFileSync(new URL('./app.js', import.meta.url), 'utf8');
  const selectedWishlistCards = new Set(['sets:10316', 'sets:10300']);
  const markWishlistSelectionButton = {}, tagWishlistSelectionButton = {}, notice = {};
  const calls = [];
  const context = vm.createContext({
    selectedWishlistCards, markWishlistSelectionButton, tagWishlistSelectionButton, locationSelectionButton: {},
    selectionView: 'filters', pagedResults: [],
    wishlistSelectionBar: {}, wishlistSelectionCount: {}, pendingBricksetOwnership: new Set(), batchOwnershipBusy: false,
    items: [
      { type: 'sets', id: '10316-1', status: 'wanted', tags: ['Icons'] },
      { type: 'sets', id: '10300', status: 'priority' },
      { type: 'minifigs', id: 'sw1', collectionState: 'wishlist' }
    ],
    integration: true, storageMode: undefined, editingEnabled: true, accountUser: {}, wishlistRole: 'owner',
    window: { collectorCatalogue: { source: 'wishlist' } },
    accountApi: {
      readBricksetMinifigOwnership: async (_, id) => { calls.push(id); return { ownedTotal: 0, ownedLoose: 0 }; },
      markMinifigOwnedInBrickset: async (_, id) => calls.push(id)
    },
    $: () => notice, node: (type, cls, textContent) => ({ textContent, append(input) { this.input = input; } }),
    confirmWishlistBatch: async (title, action, fields) => {
      if (action === 'Add tag') fields[0].input.value = 'Icons';
      else if (!calls.length) assert.match(fields[0].textContent, /2 selected sets/);
      return true;
    },
    persist: next => { context.items = next; }, render() {}
  });
  const section = (start, end) => source.slice(source.indexOf(start), source.indexOf(end, source.indexOf(start)));
  vm.runInContext([
    section('const identity =', 'const selectedWishlistCards'),
    section('const themeKey =', 'const wishlistTagValues'),
    section('function selectedWishlistItems()', 'function clearWishlistSelection()'),
    section('tagWishlistSelectionButton.onclick =', 'let editing = null;')
  ].join('\n'), context);
  context.updateWishlistSelectionCount();
  assert.equal(markWishlistSelectionButton.hidden, false);
  assert.equal(tagWishlistSelectionButton.hidden, false);
  await tagWishlistSelectionButton.onclick();
  assert.deepEqual(context.items.map(item => item.tags?.join()), ['Icons', 'Icons', undefined]);
  await markWishlistSelectionButton.onclick();
  assert.deepEqual(context.items.map(item => item.status), ['acquired', 'acquired', undefined]);
  assert.equal(selectedWishlistCards.size, 0);
  assert.deepEqual(calls, []);
  selectedWishlistCards.add('sets:10300');
  selectedWishlistCards.add('minifigs:sw1');
  await markWishlistSelectionButton.onclick();
  assert.deepEqual(calls, ['sw1', 'sw1']);
  assert.equal(context.items[2].collectionState, 'owned');
});

test('Storage selection offers tag and location, respects Cancel and sends only selected rows', async () => {
  const source = readFileSync(new URL('./app.js', import.meta.url), 'utf8');
  const section = (start, end) => source.slice(source.indexOf(start), source.indexOf(end, source.indexOf(start)));
  const items = [
    { type: 'sets', id: '10316', storageRow: 1, fromStorage: true, location: 'Shelf' },
    { type: 'sets', id: '10316', storageRow: 2, fromStorage: true, location: 'Box' },
    { type: 'minifigs', id: 'sw1', storageRow: 1, fromStorage: true, location: '' }
  ];
  const calls = [];
  const context = vm.createContext({
    selectedWishlistCards: new Set(['sets:10316:2', 'minifigs:sw1:1']),
    selectionView: 'filters', pagedResults: items,
    storageMode: { scope: 'test', items }, editingEnabled: true, accountUser: {}, savingStorageSet: null,
    locationSelectionButton: {}, markWishlistSelectionButton: {}, tagWishlistSelectionButton: {},
    wishlistSelectionBar: {}, wishlistSelectionCount: {}, batchOwnershipBusy: false,
    $: () => ({}), render() {}, bindLocationPicker() {},
    node: () => ({ append(input) { this.input = input; } }),
    confirmWishlistBatch: async (title, action, fields) => {
      assert.match(title, /2 items/);
      fields[0].input.value = action === 'Add tag' ? 'Display' : 'Office';
      return context.accept;
    },
    accountApi: { syncAccount: async (_, data) => {
      calls.push(data.storageBatch);
      return { storageUpdated: 2, items };
    } }
  });
  vm.runInContext([
    section('const identity =', 'const selectedWishlistCards'),
    section('function selectedWishlistItems()', 'function clearWishlistSelection()'),
    section('locationSelectionButton.onclick =', 'markWishlistSelectionButton.onclick =')
  ].join('\n'), context);
  context.updateWishlistSelectionCount();
  assert.equal(context.markWishlistSelectionButton.hidden, true);
  assert.equal(context.tagWishlistSelectionButton.hidden, false);
  assert.equal(context.locationSelectionButton.hidden, false);
  context.accept = false;
  await context.locationSelectionButton.onclick();
  assert.equal(calls.length, 0);
  context.accept = true;
  await context.tagWishlistSelectionButton.onclick();
  await context.locationSelectionButton.onclick();
  assert.deepEqual(calls.map(batch => [batch.field, batch.value]), [['tag', 'Display'], ['location', 'Office']]);
  for (const batch of calls) {
    assert.deepEqual(Array.from(batch.targets, target => target.storageRow), [2, 1]);
    assert.deepEqual(Array.from(batch.targets, target => target.id), ['10316', 'sw1']);
  }
});

test('Wishlist catalogue filters can show one type or both and recognize priority in each', () => {
  const source = readFileSync(new URL('./app.js', import.meta.url), 'utf8');
  const filters = source.slice(source.indexOf('function selectedTypes()'), source.indexOf('function render()'));
  const typeFilters = [{ value: 'minifigs', checked: false }, { value: 'sets', checked: false }];
  const context = vm.createContext({ typeFilters });
  vm.runInContext(filters, context);
  assert.deepEqual(context.selectedTypes(), ['minifigs', 'sets']);
  typeFilters[1].checked = true;
  assert.deepEqual(context.selectedTypes(), ['sets']);
  typeFilters[0].checked = true;
  assert.deepEqual(context.selectedTypes(), ['minifigs', 'sets']);
  assert.equal(context.isPriority({ type: 'sets', status: 'priority' }), true);
  assert.equal(context.isPriority({ type: 'minifigs', priority: true }), true);
  assert.equal(context.isPriority({ type: 'sets', status: 'wanted' }), false);
});

test('Wishlist sorts priority minifigs and Storage replaces both Wishlist groups', async () => {
  const source = readFileSync(new URL('./app.js', import.meta.url), 'utf8');
  const render = source.slice(source.indexOf('function selectedTypes()'), source.indexOf('function renderThemes('));
  const minifigsFilter = { value: 'minifigs', checked: false };
  const setsFilter = { value: 'sets', checked: false };
  const items = [
    { type: 'minifigs', name: 'Yoda' },
    { type: 'minifigs', name: 'Leia', priority: true },
    { type: 'minifigs', name: 'Han', priority: true },
    { type: 'sets', id: '10316-1', name: 'X-wing', status: 'priority' }
  ];
  let names;
  const elements = {
    '#minifigs-filter': minifigsFilter,
    '#priority-filter': { checked: false },
    '#for-sale-filter': { checked: false },
    '#add': { setAttribute() {} },
    '#search': { value: '' },
    '#summary': {},
    '#empty': {},
    '#items': { replaceChildren(...cards) { names = cards; } }
  };
  const context = vm.createContext({
    $: selector => elements[selector], items, typeFilters: [minifigsFilter, setsFilter],
    pageSize: 48, resultsPage: 0, resultsKey: '', pager: {},
    window: { collectorCatalogue: { pageSize: 48, renderPagination(pager, page, total) {
      if (pager) Object.assign(pager, { hidden: total <= 1, page, total });
    } } },
    storageMode: undefined, editor: { open: false }, selectedWishlistCards: new Set(), selectionView: 'filters',
    wishlistSelectionBar: {}, wishlistSelectionCount: {}, markWishlistSelectionButton: {}, locationSelectionButton: {},
    tagWishlistSelectionButton: {}, batchOwnershipBusy: false,
    accountApi: { syncAccount: async () => ({ scope: 'owner:book', items: [
      { type: 'sets', id: '10300', name: 'Time Machine', status: 'acquired', location: 'Shelf' },
      { type: 'sets', id: '6000', name: 'Sale set', status: 'For Sale' },
      { type: 'minifigs', id: 'sw001', name: 'Luke' }
    ] }) },
    accountUser: {}, clearWishlistSelection() {},
    integration: false, editingEnabled: true, selectedThemes: new Set(), renderThemes() {},
    themeKey: value => value.trim().toLowerCase(),
    sortField: 'name', sortDirection: 'desc', card: item => item.name
  });
  vm.runInContext(source.slice(source.indexOf('function canAddItem()'), source.indexOf('function setEditingEnabled(')), context);
  vm.runInContext(source.slice(source.indexOf('const identity ='), source.indexOf('const selectedWishlistCards'))
    + source.slice(source.indexOf('function selectedWishlistItems()'), source.indexOf('function clearWishlistSelection()')), context);
  vm.runInContext(render, context);
  context.render();
  assert.deepEqual(names, ['Leia', 'Han', 'Yoda', 'X-wing']);
  minifigsFilter.checked = true;
  context.render();
  assert.deepEqual(names, ['Leia', 'Han', 'Yoda']);
  setsFilter.checked = true;
  context.render();
  assert.deepEqual(names, ['Leia', 'Han', 'Yoda', 'X-wing']);
  const storageMethod = source.slice(source.indexOf('  setStorage(active)'), source.indexOf('  get sort()'));
  const storage = vm.runInContext('({' + storageMethod + '})', context);
  storage.setStorage(true);
  assert.equal(elements['#add'].disabled, true);
  assert.equal(setsFilter.checked, true);
  assert.equal(minifigsFilter.checked, false);
  assert.deepEqual(names, []);
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(names, ['Time Machine']);
  const views = vm.runInContext('({' + source.slice(source.indexOf('  get selectionView()'), source.indexOf('  clearSelection:')) + '})', context);
  vm.runInContext('selectedWishlistCards.add(selectionKey(storageMode.items[2]))', context);
  views.setSelectionView('also');
  assert.deepEqual(names, ['Time Machine', 'Luke']);
  views.setSelectionView('only');
  assert.deepEqual(names, ['Luke']);
  assert.equal(context.wishlistSelectionCount.textContent, '1 item selected');
  views.setSelectionView('filters');
  assert.match(context.wishlistSelectionCount.textContent, /1 hidden by filters/);
  assert.deepEqual(names, ['Time Machine']);
  context.selectedWishlistCards.clear();
  assert.equal(elements['#add'].disabled, false);
  minifigsFilter.checked = true;
  context.render();
  assert.deepEqual(names, ['Luke', 'Time Machine']);
  vm.runInContext("storageMode.tagFilters[0].selected.add('acquired'); storageMode.tagFilters[1].selected.add('shelf')", context);
  context.render();
  assert.deepEqual(names, ['Time Machine']);
  vm.runInContext("storageMode.tagFilters[1].selected.add('drawer'); storageMode.tagFilters[1].selected.delete('shelf')", context);
  context.render();
  assert.deepEqual(names, []);
  vm.runInContext('for (const filter of storageMode.tagFilters) filter.selected.clear()', context);
  elements['#for-sale-filter'].checked = true;
  minifigsFilter.checked = false;
  setsFilter.checked = false;
  context.render();
  assert.deepEqual(names, ['Sale set']);
  setsFilter.checked = true;
  context.render();
  assert.deepEqual(names, ['Time Machine', 'Sale set']);
  storage.setStorage(false);
  context.selectedWishlistCards.add('sets:10316');
  elements['#search'].value = 'Leia';
  views.setSelectionView('also');
  assert.deepEqual(names, ['Leia', 'X-wing']);
  views.setSelectionView('only');
  assert.deepEqual(names, ['X-wing']);
  assert.equal(context.wishlistSelectionCount.textContent, '1 item selected');
  views.setSelectionView('filters');
  assert.match(context.wishlistSelectionCount.textContent, /1 hidden by filters/);
  assert.deepEqual(names, ['Leia']);
  context.selectedWishlistCards.clear();
  elements['#search'].value = '';
  context.render();
  assert.deepEqual(names, ['Leia', 'Han', 'Yoda', 'X-wing']);
  assert.equal(context.pager.hidden, true);

  context.sortDirection = 'asc';
  context.render();
  assert.deepEqual(names, ['Han', 'Leia', 'Yoda', 'X-wing']);
  context.sortDirection = 'desc';

  context.items = Array.from({ length: 49 }, (_, n) => ({
    type: 'sets', name: String(n + 1).padStart(2, '0')
  }));
  context.render();
  assert.equal(context.pager.hidden, false);
  assert.equal(names.length, 48);
  assert.equal(context.pager.page, 0);
  assert.equal(context.pager.total, 2);
  context.resultsPage = 1;
  context.render();
  assert.deepEqual(names, ['01']);
  assert.equal(context.pager.page, context.pager.total - 1);
  elements['#search'].value = '49';
  context.render();
  assert.deepEqual(names, ['49']);
  assert.equal(context.resultsPage, 0);
  assert.equal(context.pager.hidden, true);
});

test('recent minifigs filter by theme and paginate in catalogue order', () => {
  const items = Array.from({ length: 22 }, (_, id) => ({ id, group: id % 2 ? 'Town' : 'LEGO Brand' }));
  const towns = recentCataloguePage(items, 'Town', 5, 2);
  assert.equal(towns.pages, 3);
  assert.deepEqual(towns.items.map(item => item.id), [11, 13, 15, 17, 19]);
  assert.equal(recentCataloguePage(items, 'Town', 5, 10).page, 3);
  assert.equal(recentCataloguePage(items, 'Missing', 10, 1).pages, 0);
  for (const size of [25, 50]) assert.equal(recentCataloguePage(items, '', size, 1).items.length, 22);
});

test('reads the upload date of an existing Firestore catalogue', async () => {
  const source = readFileSync(new URL('./wishlist-catalogue-store.js', import.meta.url), 'utf8');
  const read = source.slice(source.indexOf('async function readCatalogue('), source.indexOf('export async function saveCatalogue('));
  const uploadDate = '2026-12-13T04:05:06.123456Z';
  const entry = { id: 'aqu001', name: 'Aquanaut', theme: 'Aquazone' };
  const context = {
    app: { options: { projectId: 'test-collector' } },
    auth: { currentUser: { uid: 'tester', getIdToken: async () => 'firebase-test-token' } },
    reference: (_uid, key) => key,
    chunkKey: index => 'chunk-' + index,
    getDocFromServer: async key => {
      assert.equal(key, 'chunk-0');
      return { data: () => ({ revision: 'r1', entries: JSON.stringify([entry]) }) };
    },
    fetch: async (url, options) => {
      assert.equal(url, 'https://firestore.googleapis.com/v1/projects/test-collector/databases/(default)/documents/users/tester/wishlistCatalogue/current');
      assert.equal(options.headers.Authorization, 'Bearer firebase-test-token');
      return Response.json({
        updateTime: uploadDate,
        fields: {
          revision: { stringValue: 'r1' }, count: { integerValue: '1' },
          themes: { arrayValue: { values: [{ mapValue: { fields: {
            name: { stringValue: 'Aquazone' }, start: { integerValue: '0' }, count: { integerValue: '1' }
          } } }] } }
        }
      });
    }
  };
  const catalogue = await vm.runInNewContext(read + '\nreadCatalogue("tester")', context);
  assert.equal(catalogue.uploadedAt, uploadDate);
  assert.equal(catalogue.count, 1);
  assert.equal(catalogue.themes[0].name, 'Aquazone');
  assert.deepEqual(JSON.parse(JSON.stringify(await catalogue.readChunk(0))), [entry]);
  context.fetch = async () => new Response(null, { status: 404 });
  assert.equal(await vm.runInNewContext(read + '\nreadCatalogue("tester")', context), null);
});

test('Wishlist mobile swipes animate both directions and keep taps available for zoom', async () => {
  const source = readFileSync(new URL('./app.js', import.meta.url), 'utf8');
  const swipe = source.slice(source.indexOf('function addDetailSwipe('), source.indexOf('function prepareDetailParts('));
  const minifigs = [{ name: 'Previous' }, { name: 'Current' }, { name: 'Next' }];
  for (const [endX, expected] of [[100, 'Next'], [300, 'Previous'], [200, undefined]]) {
    const listeners = {};
    const calls = [];
    const zoom = { clientWidth: 360, dataset: {}, addEventListener: (type, listener) => { listeners[type] = listener; } };
    const photo = {
      style: { removeProperty() {} },
      animate: () => { calls.push('animate'); return { finished: Promise.resolve(), cancel() {} }; }
    };
    vm.runInNewContext(swipe + '\naddDetailSwipe(zoom, photo, minifigs[1], minifigs)', {
      zoom, photo, minifigs,
      matchMedia: query => ({ matches: query.includes('max-width') }),
      performance: { now: () => 100 },
      detail: { open: true, contains: () => true, classList: { contains: () => false } },
      openDetail: item => calls.push(item.name), $: () => photo
    });
    const pointer = clientX => ({ pointerType: 'touch', pointerId: 1, clientX, clientY: 100 });
    listeners.pointerdown(pointer(200));
    listeners.pointermove(pointer(endX));
    listeners.pointerup(pointer(endX));
    await new Promise(resolve => setImmediate(resolve));
    assert.deepEqual(calls, expected ? ['animate', expected, 'animate'] : []);
    assert.equal(Boolean(zoom.dataset.suppressZoomUntil), Boolean(expected));
  }
});

test('figure and part photos zoom independently while the parts gallery is open', () => {
  const source = readFileSync(new URL('./app.js', import.meta.url), 'utf8');
  const zoomLogic = source.slice(source.indexOf('function setDetailPhotoZoom('), source.indexOf('function openDetail('));
  const closeLogic = source.slice(source.indexOf("$('#close-detail').addEventListener('click'"), source.indexOf("detail.addEventListener('close'"));
  const classes = new Set();
  const listeners = {};
  const attributes = {};
  const control = {
    classList: { contains: name => name === 'part-photo-zoom' },
    setAttribute: (name, value) => { attributes[name] = value; },
    focus() {}
  };
  const figure = {
    classList: { contains: () => false },
    setAttribute: (name, value) => { attributes[name] = value; }
  };
  let activeControl = figure;
  let parent = 'gallery';
  let closed = false;
  const nodes = {
    '#part-photo .part-photo-frame': { prepend: () => { parent = 'gallery'; } },
    '#minifig-parts': { hidden: false },
    '#detail-photo': { prepend: () => { parent = 'zoom'; } },
    '#close-detail': {
      setAttribute: control.setAttribute,
      addEventListener: (type, handler) => { listeners[type] = handler; }
    }
  };
  const context = {
    $: selector => nodes[selector],
    detail: {
      classList: {
        contains: name => classes.has(name),
        toggle: (name, force) => force ? classes.add(name) : classes.delete(name)
      },
      querySelector: selector => selector === '.detail-photo-zoom[aria-pressed="true"]' ? activeControl : null,
      addEventListener: (type, handler) => { listeners[type] = handler; },
      close: () => { closed = true; }
    }
  };
  vm.runInNewContext(zoomLogic + closeLogic + '\nsetDetailPhotoZoom(true)', context);
  assert.equal(parent, 'gallery');
  assert.equal(classes.has('photo-zoomed'), true);
  assert.equal(classes.has('part-photo-zoomed'), false);
  listeners.click();
  assert.equal(closed, false);

  activeControl = control;
  vm.runInNewContext(zoomLogic + '\nsetDetailPhotoZoom(true)', context);
  assert.equal(parent, 'zoom');
  assert.equal(attributes['aria-label'], 'Close photo zoom');
  listeners.click();
  assert.equal(parent, 'gallery');
  assert.equal(attributes['aria-pressed'], 'false');
  assert.equal(classes.size, 0);
  assert.equal(closed, false);
  listeners.click();
  assert.equal(closed, true);
});

test('the spreadsheet owner opens Wishlist before the background sync completes', () => {
  const source = readFileSync(new URL('./app.js', import.meta.url), 'utf8');
  const accountChanged = source.slice(source.indexOf('function accountChanged('), source.indexOf('function setEditingEnabled('));
  const events = [];
  const context = {
    accountApi: { isWishlistOwner: () => true },
    integration: { setAccess: access => events.push(access.role) },
    syncRequest: null, accountUser: null, wishlistRole: null, items: [],
    ownsCachedWishlist: () => true, normalizeItem: item => item,
    localStorage: { getItem: () => null }, storageKey: 'legacy', syncStorageKey: 'synced',
    setEditingEnabled() {}, editor: {}, detail: {}, collectorLink: {}, syncStatus: {},
    render: () => events.push('render'),
    syncWishlist: () => events.push('sync')
  };
  vm.runInNewContext(accountChanged + '\naccountChanged({ uid: "owner" })', context);
  assert.deepEqual(events, ['owner', 'render', 'sync']);
});

test('a restored account loads Sheets and acknowledges its pending changes', async () => {
  const source = readFileSync(new URL('./app.js', import.meta.url), 'utf8');
  const sync = source.slice(source.indexOf('async function syncWishlist()'), source.indexOf('function ownsCachedWishlist'));
  const pending = { operation: 'queued-edit' };
  const item = { id: 'sw001', type: 'minifigs' };
  const writes = [];
  const context = {
    integration: null,
    accountUser: { uid: 'user' },
    syncState: { scope: 'user:sheet', pending: [pending] },
    syncRequest: null,
    legacyTransfer: undefined,
    syncStatus: {},
    collectorLink: {},
    setEditingEnabled: enabled => assert.equal(enabled, true),
    ownsCachedWishlist: () => true,
    accountApi: {
      async syncAccount(user, data) {
        assert.equal(user.uid, 'user');
        assert.equal(data.pending[0], pending);
        return { items: [item], scope: 'user:sheet' };
      }
    },
    normalizeItem: value => value,
    applyPending: items => items,
    saveWishlist(items, state) {
      writes.push(items);
      context.syncState = state;
    },
    render() {}
  };
  await vm.runInNewContext(sync + '\nsyncWishlist()', context);
  assert.equal(context.syncStatus.textContent, '');
  assert.equal(writes[0][0], item);
  assert.equal(context.syncState.pending.length, 0);
});

test('hosted BrickLink import fills the current editor using its signed-in account', async () => {
  const app = readFileSync(new URL('./app.js', import.meta.url), 'utf8');
  const account = readFileSync(new URL('./wishlist-account.js', import.meta.url), 'utf8');
  const lookup = app.slice(app.indexOf('async function lookup({'), app.indexOf('async function refreshPrice()'));
  const request = account.slice(account.indexOf('async function lookupBrickLink('), account.indexOf('export async function syncAccount'));
  const fields = { name: {}, price: {}, group: {} };
  let focused;
  const context = vm.createContext({
    importCode: { value: ' BAM006 ' },
    patterns: { minifigs: /^[a-z0-9][a-z0-9_-]{0,39}$/ },
    hasLocalCatalogue: false,
    importSubmit: {}, feedback: {}, idInput: {}, recentMinifigs: {}, editorFields: {},
    $: selector => ({ focus() { focused = selector; } }),
    importPreview: { hasAttribute() { return Boolean(this.src); } },
    importButton: { focus() {} }, setImportEntry(open, matchedId) {
      assert.equal(open, false);
      assert.equal(matchedId, 'bam006');
    },
    showImportReview(visible, code) {
      assert.equal(visible, true);
      assert.equal(code, 'bam006');
    },
    lookupRequest: null, priceRequest: null, editing: null, editorType: 'minifigs',
    draftThemeInfo: null, draftPriceInfo: null, draftImage: '',
    AbortController, AbortSignal,
    decodeBrickLinkName: name => name,
    field: name => fields[name],
    accountUser: { async getIdToken() { return 'existing-session'; } },
    fetch: async (url, options) => {
      assert.equal(new URL(url).pathname, '/bricklink');
      assert.equal(options.headers.Authorization, 'Bearer existing-session');
      assert.deepEqual(JSON.parse(options.body), { code: 'bam006' });
      return Response.json({
        name: 'Caveman - Dark Brown Legs (BAM)', group: 'LEGO Brand',
        photoUrl: 'https://img.bricklink.com/ML/bam006.jpg', averageNewPrice: null, currency: 'EUR'
      });
    }
  });
  await vm.runInContext(request + lookup + '\nconst accountApi = { lookupBrickLink }; lookup({ fromImport: true });', context);
  assert.equal(context.idInput.value, 'bam006');
  assert.equal(fields.name.value, 'Caveman - Dark Brown Legs (BAM)');
  assert.equal(fields.group.value, 'LEGO Brand');
  assert.equal(fields.price.value, '');
  assert.equal(context.editorFields.hidden, false);
  assert.equal(context.importPreview.hidden, false);
  assert.equal(focused, '#editor-title');
  assert.equal(context.feedback.textContent, 'Details found. Review them and save when ready.');
});

test('the magnifying glass collapses the search while the X closes the dialog', () => {
  const source = readFileSync(new URL('./app.js', import.meta.url), 'utf8');
  const search = source.slice(source.indexOf("importButton.addEventListener('click'"), source.indexOf("importPreview.addEventListener('error'"));
  const close = source.slice(source.indexOf("$('#cancel').addEventListener"), source.indexOf("$('#close-detail').addEventListener"));
  const control = () => ({
    events: {},
    addEventListener(event, handler) { this.events[event] = handler; },
    focus() {}
  });
  const importButton = control();
  const importSubmit = control();
  const importCode = { ...control(), value: '' };
  const cancel = control();
  const actions = [];
  const catalogueSession = { tab: 'recent', query: '' };
  const editorFields = { hidden: true };
  vm.runInNewContext(search + close, {
    importButton, importSubmit, importCode, catalogueSession, editorFields,
    normalizedId: () => 'sw0971',
    patterns: { minifigs: /^[a-z0-9][a-z0-9_-]{0,39}$/ },
    setImportEntry(open) { actions.push(open ? 'open pill' : 'close pill'); },
    editor: { close() { actions.push('close dialog'); } },
    lookup() { actions.push('look up ID'); },
    openCatalogueTab(tab, { query }) { actions.push(query); catalogueSession.tab = tab; catalogueSession.query = query; },
    $: () => cancel
  });
  importButton.events.click();
  importSubmit.events.click();
  importButton.events.click();
  importCode.value = 'green pilot';
  importSubmit.events.click();
  importSubmit.events.click();
  importButton.events.click();
  importCode.value = 'sw0971';
  importCode.events.keydown({ key: 'Enter', preventDefault() {} });
  editorFields.hidden = false;
  importSubmit.events.click();
  importButton.events.click();
  cancel.events.click();
  assert.deepEqual(actions, ['open pill', 'close pill', 'open pill', 'green pilot', 'close pill', 'open pill',
    'look up ID', 'close pill', 'open pill', 'close dialog']);
});

test('going back from the import preview discards the draft and restores the current catalogue page', () => {
  const source = readFileSync(new URL('./app.js', import.meta.url), 'utf8');
  const back = source.slice(source.indexOf("backToAdd.addEventListener"), source.indexOf("editor.addEventListener('close'"));
  const fields = { id: { value: 'sw1345' }, name: { value: 'Mandalorian Warrior' }, group: { value: 'Star Wars' },
    price: { value: '3.10' }, notes: { value: 'Draft note' }, priority: { checked: true } };
  const catalogueSession = { tab: 'all', query: 'mandalorian', theme: 'Star Wars', page: 2 };
  const actions = [];
  const context = {
    catalogueSession, editorFields: { hidden: false }, recentMinifigs: { hidden: true },
    importCode: { value: fields.id.value }, importPreview: { hidden: false, removeAttribute: () => {} },
    feedback: { textContent: '' }, field: name => fields[name],
    showImportReview: visible => actions.push(visible),
    setImportEntry: (open, id) => actions.push([open, id]),
    renderCataloguePage: () => actions.push('render catalogue'),
    importButton: { focus: () => actions.push('focus search') },
    draftImage: 'preview', draftPriceInfo: {}, draftThemeInfo: {},
    lookupRequest: null, priceRequest: null,
    editor: { classList: { contains: name => name === 'bricklink-review-dialog' } },
    backToAdd: { addEventListener: (_, handler) => handler() }
  };
  vm.runInNewContext(back, context);
  assert.equal(context.editorFields.hidden, true);
  assert.equal(context.recentMinifigs.hidden, false);
  assert.equal(context.importCode.value, 'mandalorian');
  assert.equal(context.importPreview.hidden, true);
  assert.equal(fields.id.value, '');
  assert.equal(fields.notes.value, '');
  assert.equal(fields.priority.checked, false);
  assert.deepEqual(catalogueSession, { tab: 'all', query: 'mandalorian', theme: 'Star Wars', page: 2 });
  assert.deepEqual(actions, [false, [false, ''], 'render catalogue', 'focus search']);
});

test('wishlist pages, imported data, and both catalogue lookups', async () => {
  try {
    const page = await clientFetch(origin);
    assert.match(await page.text(), /LEGO Wishlist/);
    const seed = await clientFetch(origin + '/api/seed');
    assert.ok(Array.isArray(await seed.json()));
    assert.equal((await clientFetch(origin + '/.env.bricklink')).status, 404);
    assert.equal((await clientFetch(origin + '/api/lookup?type=sets&id=nope')).status, 400);
    const priceResponse = await clientFetch(origin + '/api/minifig-price?id=col001');
    const price = await priceResponse.json();
    assert.equal(priceResponse.status, 200, price.error);
    if (!live) {
      assert.equal(price.averagePrice, 12.34);
      assert.equal(price.priceCondition, 'used');
    }
    for (const [type, id, expected] of [['minifigs', 'col001', 'Test minifig'], ['sets', live ? '75192' : '99999999', 'Test set']]) {
      const response = await clientFetch(origin + '/api/lookup?' + new URLSearchParams({ type, id }));
      const item = await response.json();
      assert.equal(response.status, 200, `${type} ${id}: ${item.error || response.status}`);
      assert.equal(item.id, id);
      if (type === 'minifigs') assert.ok(live ? item.group : item.group === 'Collectible Minifigures');
      if (live) assert.ok(item.name);
      else assert.equal(item.name, expected);
    }
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
});
