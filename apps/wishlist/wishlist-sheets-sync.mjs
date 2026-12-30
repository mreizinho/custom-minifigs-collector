import { sheets, headers, setsHeaders, storageSheets, readStorageItems, currentWishlist, pendingChanges, itemKey, sheetRow, rowData } from './wishlist-sheets-data.mjs';

const syncKey = 'cmcollector-wishlist';
const metadataStartId = 1924500000;

function updateRows(sheetId, rowIndex, rows, columnIndex = 0) {
  return { updateCells: { start: { sheetId, rowIndex, columnIndex }, rows: rows.map(rowData), fields: 'userEnteredValue' } };
}

function deleteRows(sheetId, startIndex, endIndex) {
  return { deleteDimension: { range: { sheetId, dimension: 'ROWS', startIndex, endIndex } } };
}

function sheetEdits(tab, rows, type, current, items, changes) {
  const { sheetId, gridProperties } = tab;
  if (current.legacyTabs.has(type)) {
    const snapshot = [headers, ...[...items.values()].filter(item => item.type === type).map(sheetRow)];
    const requests = [];
    if (gridProperties.columnCount < headers.length) requests.push({
      appendDimension: { sheetId, dimension: 'COLUMNS', length: headers.length - gridProperties.columnCount }
    });
    if (gridProperties.rowCount < snapshot.length) requests.push({
      appendDimension: { sheetId, dimension: 'ROWS', length: snapshot.length - gridProperties.rowCount }
    });
    requests.push(updateRows(sheetId, 0, snapshot));
    if (rows.length > snapshot.length) requests.push(deleteRows(sheetId, snapshot.length, rows.length));
    return requests;
  }

  const updates = [], removals = [], added = [];
  const customSets = type === 'sets' && current.customSets;
  const layout = customSets ? setsHeaders : headers;
  if (changes.size && current.untaggedTabs.has(type)) {
    if (gridProperties.columnCount < layout.length) updates.push({
      appendDimension: { sheetId, dimension: 'COLUMNS', length: layout.length - gridProperties.columnCount }
    });
    updates.push(updateRows(sheetId, 0, [['Tags']], layout.length - 1));
  }
  for (const [key, item] of changes) {
    const rowIndex = current.rowIndices.get(key);
    if (!item) {
      if (rowIndex !== undefined) removals.push(rowIndex);
      continue;
    }
    const row = sheetRow(item);
    if (!customSets) {
      if (rowIndex === undefined) added.push(rowData(row));
      else updates.push(updateRows(sheetId, rowIndex, [row]));
      continue;
    }
    const first = [...row.slice(0, 4), row[5]];
    const last = row.slice(7);
    if (rowIndex === undefined) added.push(rowData([...first, '', '', row[6], '', ...last]));
    else updates.push(
      updateRows(sheetId, rowIndex, [first]),
      updateRows(sheetId, rowIndex, [[row[6]]], 7),
      updateRows(sheetId, rowIndex, [last], 9)
    );
  }
  removals.sort((a, b) => b - a);
  updates.push(...removals.map(index => deleteRows(sheetId, index, index + 1)));
  if (added.length) updates.push({ appendCells: { sheetId, rows: added, fields: 'userEnteredValue' } });
  return updates;
}

function syncMetadata(existing, metadata, current, items) {
  let metadataId = existing?.metadataId ?? metadataStartId;
  if (!existing) {
    const occupied = new Set(metadata.map(entry => entry.metadataId));
    while (occupied.has(metadataId)) metadataId++;
  }
  const state = {
    revision: crypto.randomUUID(),
    removed: [...current.known].filter(key => !items.has(key)),
    seeded: [...current.seeded],
    operations: []
  };
  let operationsBudget = 27000 - JSON.stringify(state).length;
  for (const operation of [...current.operations].reverse()) {
    operationsBudget -= operation.length + 3;
    if (operationsBudget < 0) break;
    state.operations.push(operation);
  }
  state.operations.reverse();
  const metadataValue = JSON.stringify(state);
  const requests = [];
  if (existing) requests.push({ deleteDeveloperMetadata: { dataFilter: { developerMetadataLookup: {
    metadataId, metadataKey: syncKey, metadataValue: existing.metadataValue
  } } } });
  // Creating the same ID fails atomically if another request changed the revision first.
  requests.push({ createDeveloperMetadata: { developerMetadata: {
    metadataId, metadataKey: syncKey, metadataValue, location: { spreadsheet: true }, visibility: 'DOCUMENT'
  } } });
  return requests;
}

const metadataFields = 'metadataId,metadataKey,metadataValue';
const workbookFields = '?fields=sheets.properties(sheetId,title,gridProperties(columnCount,rowCount)),developerMetadata(' + metadataFields + ')';

async function storageLayout(request, title, type) {
  const query = new URLSearchParams({ ranges: `'${title}'!1:1` });
  if (type !== 'sets') {
    const data = await request('/values:batchGet?' + query);
    return { layout: data.valueRanges?.[0]?.values?.[0] };
  }
  // Read only the header and ID column. The last transfer may have stored the ID as text.
  query.append('ranges', `'${title}'!A2:A`);
  query.set('fields', 'sheets(data(rowData(values(userEnteredValue,userEnteredFormat))))');
  const data = await request('?' + query);
  const [header, ids] = data.sheets[0].data;
  const layout = header.rowData?.[0]?.values?.map(cell => cell.userEnteredValue?.stringValue);
  const previous = ids?.rowData?.findLast(row => row.values?.[0]?.userEnteredValue?.numberValue != null);
  return { layout, idFormat: previous?.values[0].userEnteredFormat };
}

async function storageAppend(request, tab, type, entries, getSetAverage, averages = new Map()) {
  const { layout, idFormat } = await storageLayout(request, tab.title, type);
  if (!layout?.includes('ID') || !layout.includes('Name')) throw Error(`The ${tab.title} tab needs ID and Name headers.`);
  const rows = [];
  for (const { item, values = new Map() } of entries) {
    sheetRow(item).forEach((value, column) => values.set(headers[column], value));
    values.set('Status', type === 'sets' ? '' : 'owned');
    values.set('Priority', false);
    values.set('Price RRP', item.price);
    if (type === 'sets') {
      if (/^[1-9][0-9]*$/.test(item.id)) values.set('ID', Number(item.id));
      if (getSetAverage && layout.includes('Price AVG BL')) {
        const key = itemKey(type, item.id);
        if (!averages.has(key)) averages.set(key, await getSetAverage(item.id));
        values.set('Price AVG BL', averages.get(key));
      }
    }
    const row = rowData(layout.map(label => values.get(label)));
    if (idFormat && layout[0] === 'ID') row.values[0].userEnteredFormat = idFormat;
    rows.push(row);
  }
  const fields = idFormat && layout[0] === 'ID' ? 'userEnteredValue,userEnteredFormat' : 'userEnteredValue';
  return { appendCells: { sheetId: tab.sheetId, rows, fields } };
}

export async function updateStorageSelection(request, tabs, batch) {
  const { field, value, targets } = batch ?? {};
  const tagging = field === 'tag';
  if ((!tagging && field !== 'location') || typeof value !== 'string' || !value.trim()
      || value.length > (tagging ? 40 : 500) || !Array.isArray(targets) || !targets.length || targets.length > 2000) {
    throw Object.assign(Error('Invalid Storage selection or value.'), { status: 400 });
  }
  const stale = () => Object.assign(Error('Storage changed. Reopen Storage and select the items again.'), { status: 409 });
  const current = new Map(readStorageItems(tabs).map(item => [item.type + ':' + item.storageRow, item]));
  const changes = new Map();
  for (const target of targets) {
    const key = target?.type + ':' + target?.storageRow;
    const item = current.get(key);
    if (!item || item.id !== target.id || item.location !== target.location) throw stale();
    current.delete(key);
    let next = value.trim();
    if (tagging) {
      if (item.tags.some(tag => tag.trim().toLowerCase() === next.toLowerCase())) continue;
      next = JSON.stringify([...item.tags, next]);
    } else if (item.location === next) continue;
    if (!changes.has(item.type)) changes.set(item.type, []);
    changes.get(item.type).push([item.storageRow, next]);
  }
  const count = [...changes.values()].reduce((sum, rows) => sum + rows.length, 0);
  if (!count) return 0;
  const workbook = await request('?fields=sheets.properties(sheetId,title,gridProperties(columnCount))');
  const requests = [];
  const label = tagging ? 'Tags' : 'Location';
  for (const [type, rows] of changes) {
    const index = type === 'sets' ? 1 : 0;
    const tab = workbook.sheets.find(sheet => sheet.properties.title === storageSheets[index])?.properties;
    const header = tabs[index][0];
    if (!tab || header.indexOf(label) !== header.lastIndexOf(label)) throw stale();
    let column = header.indexOf(label);
    if (column === -1) {
      column = tabs[index].reduce((width, row) => Math.max(width, row.length), 0);
      if (column >= tab.gridProperties.columnCount) {
        requests.push({ appendDimension: { sheetId: tab.sheetId, dimension: 'COLUMNS', length: 1 } });
      }
      requests.push(updateRows(tab.sheetId, 0, [[label]], column));
    }
    for (const [row, next] of rows) requests.push(updateRows(tab.sheetId, row, [[next]], column));
  }
  await request(':batchUpdate', { requests });
  return count;
}

export async function addStorageItems(request, existing, additions, getSetAverage) {
  const type = additions[0]?.type;
  const keys = new Set(existing.map(item => itemKey(item.type, item.id)));
  const entries = [];
  for (const item of additions) {
    if (item.type !== type) throw Object.assign(Error('Add one Storage category at a time.'), { status: 400 });
    const key = itemKey(type, item.id);
    if (keys.has(key)) continue;
    keys.add(key);
    entries.push({ item });
  }
  if (!entries.length) return 0;
  const title = storageSheets[type === 'sets' ? 1 : 0];
  const workbook = await request('?fields=sheets.properties(sheetId,title)');
  const tab = workbook.sheets?.find(sheet => sheet.properties.title === title)?.properties;
  if (!tab) throw Error(`The ${title} tab is missing.`);
  const append = await storageAppend(request, tab, type, entries, getSetAverage);
  await request(':batchUpdate', { requests: [append] });
  return entries.length;
}

export async function synchronizeWishlist(request, { pending, legacy, readOnly = false }, getSetAverage) {
  const averages = new Map();
  for (let attempt = 0; ; attempt++) {
    const workbook = await request(workbookFields);
    const tabs = new Map((workbook.sheets || []).map(({ properties }) => [properties.title, properties]));
    const metadata = workbook.developerMetadata || [];
    const existing = metadata.find(entry => entry.metadataKey === syncKey);
    const present = Object.entries(sheets).filter(([, title]) => tabs.has(title));
    const rows = {};
    if (present.length) {
      const query = new URLSearchParams({ valueRenderOption: 'UNFORMATTED_VALUE' });
      for (const [, title] of present) query.append('ranges', "'" + title + "'");
      const data = await request('/values:batchGet?' + query);
      for (const [index, [type]] of present.entries()) rows[type] = data.valueRanges[index].values || [];
    }

    const current = currentWishlist(rows, existing ? JSON.parse(existing.metadataValue) : {});
    if (readOnly) return [...current.items.values()];
    const changes = pendingChanges(current, pending, legacy);
    const items = new Map(current.items);
    const changesByType = { minifigs: new Map(), sets: new Map() };
    for (const change of changes) {
      const key = itemKey(change.type, change.id);
      current.operations.add(change.operation);
      current.known.add(key);
      current.seeded.delete(key);
      const savedTags = items.get(key)?.tags;
      const item = change.item && savedTags && !Object.hasOwn(change.item, 'tags')
        ? { ...change.item, tags: savedTags } : change.item;
      if (item) items.set(key, item);
      else items.delete(key);
      changesByType[change.type].set(key, item);
    }
    const storageMoves = [];
    for (const [index, type] of ['minifigs', 'sets'].entries()) {
      const owned = item => type === 'sets' ? item?.status === 'acquired' : item?.collectionState === 'owned';
      const moves = [...changesByType[type]].filter(([key, item]) => owned(item) && !owned(current.items.get(key))
        && changes.some(change => change.type === type && itemKey(type, change.id) === key && pending.includes(change)));
      if (!moves.length) continue;
      const title = storageSheets[index];
      const tab = tabs.get(title);
      if (!tab) throw Error(`The ${title} tab is missing. Ownership changes could not sync.`);
      const entries = moves.map(([key, item]) => {
        const source = rows[type]?.[current.rowIndices.get(key)] || [];
        const values = new Map((rows[type]?.[0] || []).map((label, column) => [label, source[column]]));
        items.delete(key);
        changesByType[type].set(key, null);
        return { item, values };
      });
      storageMoves.push(await storageAppend(request, tab, type, entries, getSetAverage, averages));
    }
    const requests = [...storageMoves];
    const sheetIds = new Set([...tabs.values()].map(tab => tab.sheetId));
    for (const [type, title] of Object.entries(sheets)) {
      const tab = tabs.get(title);
      if (tab) requests.push(...sheetEdits(tab, rows[type], type, current, items, changesByType[type]));
      else {
        let sheetId = 1;
        while (sheetIds.has(sheetId)) sheetId++;
        sheetIds.add(sheetId);
        const snapshot = [headers, ...[...items.values()].filter(item => item.type === type).map(sheetRow)];
        requests.push({ addSheet: { properties: {
          title, sheetId, gridProperties: { frozenRowCount: 1, rowCount: Math.max(1000, snapshot.length) }
        } } }, updateRows(sheetId, 0, snapshot));
      }
    }

    if (!requests.length && !changes.length) return [...items.values()];
    requests.unshift(...syncMetadata(existing, metadata, current, items));
    try {
      await request(':batchUpdate', { requests });
      return [...items.values()];
    } catch (error) {
      if (attempt === 2) throw error;
      const latest = (await request(workbookFields)).developerMetadata?.find(entry => entry.metadataKey === syncKey);
      if (latest?.metadataValue === existing?.metadataValue) throw error;
    }
  }
}
