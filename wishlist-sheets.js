import { app, auth } from './collector-auth.js';
import { doc, getDocFromServer, getFirestore } from 'https://www.gstatic.com/firebasejs/12.16.0/firebase-firestore.js';
import { sheets, headers, currentWishlist, changesToAppend, sheetRow, rowData } from './wishlist-sheets-data.mjs';

const origin = 'https://mreizinho.github.io';
const opener = window.opener;
const status = document.getElementById('status');
const db = getFirestore(app);
const guest = '1rDpFScTbHWIG3TEUatUNFVX7E68CoOmcgoDRQmrlwZE';
let connection;
let queue = Promise.resolve();

async function connect() {
  await auth.authStateReady();
  const user = auth.currentUser;
  if (!user) throw Error('Sign in to CMCollector, then connect the wishlist again.');
  const data = (await getDocFromServer(doc(db, 'users', user.uid))).data();
  const id = data?.spreadsheet?.id || data?.settings?.['minifig-spreadsheet-id'];
  if (!id || id === guest || !/^[a-zA-Z0-9_-]{20,}$/.test(id)) {
    throw Error('Save your personal spreadsheet in CMCollector Settings, then connect again.');
  }
  window.collectorFirebaseUser = user.uid;
  window.collectorGetIdToken = () => user.getIdToken();
  return { user, id, scope: user.uid + ':' + id };
}

async function sync(message) {
  connection ??= await connect();
  const { user, id, scope } = connection;
  if (message.scope && message.scope !== scope) throw Error('This browser has edits for a different Collector spreadsheet.');
  const { access_token: token } = await window.collectorGoogleAccess.refresh();
  const base = 'https://sheets.googleapis.com/v4/spreadsheets/' + id;
  const request = async (path, body) => {
    if (auth.currentUser?.uid !== user.uid || opener.closed) throw Error('The Collector connection changed. Reconnect to sync.');
    const response = await fetch(base + path, {
      method: body ? 'POST' : 'GET',
      headers: { Authorization: 'Bearer ' + token, ...(body && { 'Content-Type': 'application/json' }) },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(20000)
    });
    const data = await response.json();
    if (!response.ok) throw Error(data.error?.message || 'Google Sheets is unavailable.');
    return data;
  };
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
  const changes = changesToAppend(saved, message.pending, message.legacy);
  const requests = Object.entries(sheets).flatMap(([type, title]) => {
    const rows = changes.filter(change => change.type === type).map(change => rowData(sheetRow(change)));
    return rows.length ? [{ appendCells: { sheetId: tabs[title], rows, fields: 'userEnteredValue' } }] : [];
  });
  if (requests.length) {
    await request(':batchUpdate', { requests });
    saved = await read();
    if (!changes.every(change => saved.operations.has(change.operation))) throw Error('Google Sheets did not confirm every wishlist edit.');
  }
  return { scope, items: saved.items };
}

if (opener) {
  window.addEventListener('message', event => {
    const message = event.data;
    if (event.origin !== origin || event.source !== opener || message?.type !== 'wishlist-sheets-sync'
      || typeof message.requestId !== 'string' || !Array.isArray(message.pending) || !Array.isArray(message.legacy)
      || message.pending.length + message.legacy.length > 2000) return;
    queue = queue.then(async () => {
      try {
        status.textContent = 'Synchronizing the wishlist…';
        const result = await sync(message);
        opener.postMessage({ type: 'wishlist-sheets-result', requestId: message.requestId, ...result }, origin);
        status.textContent = 'Wishlist connected. Keep this window open while you use the wishlist.';
      } catch (error) {
        opener.postMessage({ type: 'wishlist-sheets-result', requestId: message.requestId, error: error.message }, origin);
        status.textContent = error.message;
      }
    });
  });
  opener.postMessage({ type: 'wishlist-sheets-ready' }, origin);
} else {
  status.textContent = 'Start the spreadsheet connection from LEGO Wishlist.';
}
