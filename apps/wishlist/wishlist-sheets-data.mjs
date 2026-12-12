export const sheets = {
  minifigs: 'Wishlist Minifigs',
  sets: 'Wishlist Sets'
};
export const headers = ['ID', 'Name', 'Theme', 'Status', 'Priority', 'Price (€)', 'Quantity', 'Notes', 'Image', 'Change', 'Operation ID', 'Data'];
const patterns = {
  minifigs: /^[a-z0-9][a-z0-9_-]{0,39}$/,
  sets: /^\d{1,8}(?:-\d{1,3})?$/
};

function itemKey(type, id) {
  return type + ':' + (type === 'sets' ? id.replace(/-1$/, '') : id);
}

export function validChange(change) {
  if (!change || !Object.hasOwn(patterns, change.type) || typeof change.id !== 'string'
    || !patterns[change.type].test(change.id) || typeof change.operation !== 'string'
    || !/^[a-z0-9:-]{1,120}$/i.test(change.operation)) return false;
  const { item } = change;
  return item === null || (item?.type === change.type && item.id === change.id
    && typeof item.name === 'string' && item.name.trim() && JSON.stringify(item).length <= 12000);
}

export function currentWishlist(tabs) {
  const items = new Map(), known = new Set(), operations = new Set(), seeded = new Set();
  for (const [type, rows] of Object.entries(tabs)) {
    if (JSON.stringify(rows[0]) !== JSON.stringify(headers)) throw Error('A Wishlist tab has an unexpected header. No rows were changed.');
    for (const row of rows.slice(1)) {
      if (!row.length) continue;
      const [id,,,,,,,,,action,operation,json] = row;
      const item = action === 'Removed' ? null : JSON.parse(json || 'null');
      if (!validChange({ type, id, operation, item }) || !(item ? ['Saved', 'Seeded'].includes(action) : action === 'Removed')) {
        throw Error('A Wishlist row is invalid. No rows were changed.');
      }
      if (operations.has(operation)) continue;
      operations.add(operation);
      const key = itemKey(type, id);
      known.add(key);
      if (action === 'Seeded') seeded.add(key);
      else seeded.delete(key);
      if (item) items.set(key, item);
      else items.delete(key);
    }
  }
  return { items: [...items.values()], known, operations, seeded };
}

export function changesToAppend(current, pending, legacy) {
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

export function sheetRow({ id, item, operation }) {
  return [id, item?.name, item?.group, item?.status || item?.collectionState, item?.priority, item?.price,
    item?.quantity, item?.notes, item?.image, item ? 'Saved' : 'Removed', operation, item && JSON.stringify(item)];
}

export function rowData(values) {
  return { values: values.map(value => ({
    userEnteredValue: typeof value === 'number' ? { numberValue: value }
      : typeof value === 'boolean' ? { boolValue: value }
        : { stringValue: value ?? '' }
  })) };
}
