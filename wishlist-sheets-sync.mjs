import { sheets, headers, currentWishlist, changesToAppend, sheetRow, rowData } from './wishlist-sheets-data.mjs';

export async function synchronizeWishlist(request, { pending, legacy }) {
  const tabIds = async () => {
    const data = await request('?fields=sheets.properties(sheetId,title)');
    return Object.fromEntries(data.sheets.map(({ properties }) => [properties.title, properties.sheetId]));
  };
  let tabs = await tabIds();
  const missing = Object.values(sheets).filter(title => !Object.hasOwn(tabs, title));
  if (missing.length) {
    const used = new Set(Object.values(tabs));
    const requests = missing.flatMap(title => {
      let sheetId = 1;
      while (used.has(sheetId)) sheetId++;
      used.add(sheetId);
      return [
        { addSheet: { properties: { title, sheetId, gridProperties: { frozenRowCount: 1 } } } },
        { updateCells: { start: { sheetId, rowIndex: 0, columnIndex: 0 }, rows: [rowData(headers)], fields: 'userEnteredValue' } }
      ];
    });
    try { await request(':batchUpdate', { requests }); }
    catch (error) {
      tabs = await tabIds();
      if (missing.some(title => !Object.hasOwn(tabs, title))) throw error;
    }
    tabs = await tabIds();
  }
  const read = async () => {
    const query = new URLSearchParams({ valueRenderOption: 'UNFORMATTED_VALUE' });
    for (const title of Object.values(sheets)) query.append('ranges', "'" + title + "'!A:L");
    const data = await request('/values:batchGet?' + query);
    return currentWishlist(Object.fromEntries(Object.keys(sheets).map((type, index) => [type, data.valueRanges[index].values || []])));
  };
  let saved = await read();
  const changes = changesToAppend(saved, pending, legacy);
  const requests = Object.entries(sheets).flatMap(([type, title]) => {
    const rows = changes.filter(change => change.type === type).map(change => rowData(sheetRow(change)));
    return rows.length ? [{ appendCells: { sheetId: tabs[title], rows, fields: 'userEnteredValue' } }] : [];
  });
  if (requests.length) {
    await request(':batchUpdate', { requests });
    saved = await read();
    if (!changes.every(change => saved.operations.has(change.operation))) throw Error('Google Sheets did not confirm every wishlist edit.');
  }
  return saved.items;
}
