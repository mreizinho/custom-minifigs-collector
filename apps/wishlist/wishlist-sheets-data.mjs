export const sheets = {
  minifigs: 'Wishlist Minifigs',
  sets: 'Wishlist Sets'
};
const itemHeaders = ['ID', 'Name', 'Theme', 'Status', 'Priority', 'Price (€)', 'Quantity', 'Notes', 'Image'];
export const legacyHeaders = [...itemHeaders, 'Change', 'Operation ID', 'Data'];
const untaggedHeaders = [...itemHeaders, 'Added At', 'Price Condition', 'Price Retrieved At', 'Theme Source', 'Theme Retrieved At'];
export const headers = [...untaggedHeaders, 'Tags'];
export const setsHeaders = [
  ...headers.slice(0, 4), headers[5], 'Price AVG BL', 'Price MIN EUR',
  headers[6], 'Location', ...headers.slice(7)
];
const patterns = {
  minifigs: /^[a-z0-9][a-z0-9_-]{0,39}$/,
  sets: /^\d{1,8}(?:-\d{1,3})?$/
};

export function itemKey(type, id) {
  return type + ':' + (type === 'sets' ? id.replace(/-1$/, '') : id);
}

export const storageSheets = ['Storage Minifigs', 'Storage Sets'];

const storageSetFields = { price: 'Price RRP', location: 'Location', notes: 'Notes' };

export async function updateStorageSet(request, rows, { id, before, after }, sheetId) {
  const deleting = after === null;
  const validFields = fields => fields && (fields.price === null || Number.isFinite(fields.price))
    && typeof fields.location === 'string' && typeof fields.notes === 'string';
  if (typeof id !== 'string' || !patterns.sets.test(id) || !validFields(before)
    || (deleting ? !Number.isInteger(sheetId) : !validFields(after)
      || after.price < 0 || after.location.length > 500 || after.notes.length > 2000)) {
    throw Object.assign(Error('Invalid Storage set details.'), { status: 400 });
  }
  const columns = new Map((rows[0] || []).map((label, index) => [label, index]));
  if (!['ID', ...Object.values(storageSetFields)].every(label => columns.has(label))) {
    throw Object.assign(Error('The Storage Sets sheet is missing a required column.'), { status: 409 });
  }
  const items = readStorageItems([[], rows]);
  const matchingRows = rows.slice(1).map((row, index) => ({ row, number: index + 2 }))
    .filter(({ row }) => String(row[columns.get('ID')] ?? '').trim() === id);
  const matchingItems = items.filter(item => item.id === id);
  const matchFields = Object.keys(storageSetFields);
  if (deleting) matchFields.push('name', 'group', 'quantity', 'status', 'image', 'averageBrickLinkPrice', 'minimumPriceEur');
  const matches = matchingRows.filter((_, index) =>
    matchFields.every(field => matchingItems[index]?.[field] === before[field]));
  if (matches.length !== 1) {
    throw Object.assign(Error('This Storage set changed or has duplicate rows. Reopen Storage and try again.'), { status: 409 });
  }
  if (deleting) {
    const startIndex = matches[0].number - 1;
    await request(':batchUpdate', { requests: [
      { deleteDimension: { range: { sheetId, dimension: 'ROWS', startIndex, endIndex: startIndex + 1 } } }
    ] });
    return;
  }
  const data = Object.entries(storageSetFields).filter(([field]) => after[field] !== before[field]).map(([field, label]) => {
    let column = '';
    for (let index = columns.get(label) + 1; index; index = Math.floor((index - 1) / 26)) {
      column = String.fromCharCode(65 + (index - 1) % 26) + column;
    }
    return { range: `'Storage Sets'!${column}${matches[0].number}`, values: [[after[field] ?? '']] };
  });
  if (data.length) await request('/values:batchUpdate', { valueInputOption: 'RAW', data });
}

function readTags(value) {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value);
    if (Array.isArray(parsed)) return parsed.filter(tag => typeof tag === 'string');
  } catch {
    return String(value).split(',').map(tag => tag.trim()).filter(Boolean);
  }
  return [String(value).trim()].filter(Boolean);
}

export function readStorageItems(tabs) {
  return tabs.flatMap((rows, index) => {
    const [header = [], ...entries] = rows;
    const columns = new Map(header.map((label, column) => [label, column]));
    const type = index === 0 ? 'minifigs' : 'sets';
    const string = value => String(value ?? '').trim();
    const number = value => value !== '' && value != null && Number.isFinite(Number(value)) ? Number(value) : null;
    return entries.flatMap((row, index) => {
      const field = label => row[columns.get(label)];
      const id = string(field('ID'));
      if (!id) return [];
      return [{
        type, id, name: string(field('Name')) || id, group: string(field('Theme')),
        notes: string(field('Notes')), image: string(field('Image')), location: string(field('Location')),
        price: number(field(type === 'sets' ? 'Price RRP' : 'Price (€)')),
        averageBrickLinkPrice: number(field('Price AVG BL')), minimumPriceEur: number(field('Price MIN EUR')),
        quantity: number(field('Quantity')) ?? 1, priority: field('Priority') === true,
        ...(type === 'sets' ? { status: string(field('Status')) } : { collectionState: 'owned' }),
        fromStorage: true, storageRow: index + 1, tags: readTags(field('Tags'))
      }];
    });
  });
}

export function validChange(change) {
  if (!change || !Object.hasOwn(patterns, change.type) || typeof change.id !== 'string'
    || !patterns[change.type].test(change.id) || typeof change.operation !== 'string'
    || !/^[a-z0-9:-]{1,120}$/i.test(change.operation)) return false;
  const { item } = change;
  return item === null || (item?.type === change.type && item.id === change.id
    && typeof item.name === 'string' && item.name.trim() && JSON.stringify(item).length <= 12000);
}

export function currentWishlist(tabs, state = {}) {
  const items = new Map(), rowIndices = new Map(), legacyTabs = new Set(), untaggedTabs = new Set();
  const known = new Set(state.removed), operations = new Set(state.operations), seeded = new Set(state.seeded);
  const historicalOperations = new Set();
  let customSets = false;
  for (const [type, rows] of Object.entries(tabs)) {
    const header = JSON.stringify(type === 'sets' && rows[0]?.[4] === 'Price RRP'
      ? rows[0].map((label, index) => index === 4 ? setsHeaders[4] : label)
      : rows[0]);
    const historical = header === JSON.stringify(legacyHeaders);
    if (historical) legacyTabs.add(type);
    else if (type === 'sets' && [setsHeaders, setsHeaders.slice(0, -1)].some(layout => header === JSON.stringify(layout))) {
      customSets = true;
      if (rows[0].length < setsHeaders.length) untaggedTabs.add(type);
    }
    else if (header === JSON.stringify(untaggedHeaders)) untaggedTabs.add(type);
    else if (header !== JSON.stringify(headers)) throw Error('A Wishlist tab has an unexpected header. No rows were changed.');
    for (const [index, row] of rows.entries()) {
      if (!index) continue;
      if (!row.length) continue;
      if (!historical) {
        const values = type === 'sets' && customSets
          ? [...row.slice(0, 4), false, row[4], row[7], ...row.slice(9)]
          : row;
        const item = itemFromRow(type, values);
        const key = itemKey(type, item.id);
        if (items.has(key)) throw Error('A Wishlist tab contains a duplicate item ID. No rows were changed.');
        items.set(key, item);
        rowIndices.set(key, index);
        known.add(key);
        continue;
      }
      const [id,,,,,,,,,action,operation,json] = row;
      const item = action === 'Removed' ? null : JSON.parse(json || 'null');
      if (row.length > legacyHeaders.length || !validChange({ type, id, operation, item })
        || !(item ? ['Saved', 'Seeded'].includes(action) : action === 'Removed')) {
        throw Error('A Wishlist row is invalid. No rows were changed.');
      }
      if (historicalOperations.has(operation)) continue;
      historicalOperations.add(operation);
      operations.add(operation);
      const key = itemKey(type, id);
      known.add(key);
      if (action === 'Seeded') seeded.add(key);
      else seeded.delete(key);
      if (item) items.set(key, item);
      else items.delete(key);
    }
  }
  return { items, rowIndices, legacyTabs, untaggedTabs, customSets, known, operations, seeded };
}

export function pendingChanges(current, pending, legacy) {
  const seen = new Set(current.operations);
  const known = new Set(current.known);
  const seeded = new Set(current.seeded);
  const accepted = [];
  for (const [batch, firstImport] of [[pending, false], [legacy, true]]) {
    for (const change of batch) {
      if (!validChange(change)) throw Error('An item could not be synced because its data is invalid.');
      const key = itemKey(change.type, change.id);
      if (seen.has(change.operation) || (firstImport && known.has(key) && !seeded.has(key))) continue;
      seen.add(change.operation);
      known.add(key);
      seeded.delete(key);
      accepted.push(change);
    }
  }
  return accepted;
}

export function sheetRow(item) {
  const minifig = item.type === 'minifigs';
  const status = minifig ? item.collectionState ?? 'wishlist' : item.status;
  const priority = minifig ? item.priority ?? item.status === 'priority' : item.priority;
  return [item.id, item.name, item.group, status, priority, item.price,
    item.quantity, item.notes, item.image, item.addedAt, item.priceInfo?.condition, item.priceInfo?.retrievedAt,
    item.themeInfo?.source, item.themeInfo?.retrievedAt, item.tags?.length ? JSON.stringify(item.tags) : ''];
}

function itemFromRow(type, row) {
  const [id, name, group = '', status = '', priority = false, price, quantity = 1, notes = '', image = '',
    addedAt, priceCondition, priceRetrievedAt, themeSource, themeRetrievedAt, tags] = row;
  const item = { type, id: String(id), name, group, price: price === '' || price == null ? null : price, quantity, notes, image };
  if (type === 'minifigs') {
    item.collectionState = status || 'wishlist';
    item.priority = priority === true;
  } else item.status = status || 'wanted';
  if (addedAt !== '' && addedAt != null) item.addedAt = addedAt;
  if (priceCondition || priceRetrievedAt) item.priceInfo = { condition: priceCondition, retrievedAt: priceRetrievedAt };
  if (themeSource || themeRetrievedAt) item.themeInfo = { source: themeSource, retrievedAt: themeRetrievedAt };
  if (tags) item.tags = readTags(tags);
  if (row.length > headers.length || !validChange({ type, id: item.id, item, operation: 'row' })) {
    throw Error('A Wishlist row is invalid. No rows were changed.');
  }
  return item;
}

export function rowData(values) {
  return { values: values.map(value => ({
    userEnteredValue: typeof value === 'number' ? { numberValue: value }
      : typeof value === 'boolean' ? { boolValue: value }
        : { stringValue: value ?? '' }
  })) };
}
