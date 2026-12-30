import { refreshGoogleAccess, refreshWishlistOwnerAccess } from '../../worker/google-access.js';
import { addStorageItems, synchronizeWishlist, updateStorageSelection } from './wishlist-sheets-sync.mjs';
import { lookupStorageSetAverage } from '../../worker/bricklink.js';
import { validChange, readStorageItems, storageSheets, updateStorageSet } from './wishlist-sheets-data.mjs';

const guest = '1rDpFScTbHWIG3TEUatUNFVX7E68CoOmcgoDRQmrlwZE';
const sharedWorkbookKey = env => 'wishlist:workbook:' + env.WISHLIST_OWNER_UID;

function googleRequest(base, token) {
  return async (path, body) => {
    const response = await fetch(base + path, {
      method: body ? 'POST' : 'GET',
      headers: { Authorization: 'Bearer ' + token, ...(body && { 'Content-Type': 'application/json' }) },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(15000)
    });
    if (!response.ok) throw Error('Google Drive or Sheets could not open the Wishlist workbook.');
    return response.json();
  };
}

export async function hasWishlistShare(drive, id, email) {
  let pageToken;
  do {
    const query = new URLSearchParams({ fields: 'nextPageToken,permissions(type,role,emailAddress,deleted,expirationTime)' });
    if (pageToken) query.set('pageToken', pageToken);
    const page = await drive('/files/' + id + '/permissions?' + query);
    if ((page.permissions || []).some(permission => permission.type === 'user'
      && ['reader', 'commenter', 'writer', 'owner'].includes(permission.role)
      && permission.emailAddress?.toLowerCase() === email.toLowerCase()
      && !permission.deleted && (!permission.expirationTime || Date.parse(permission.expirationTime) > Date.now()))) return true;
    pageToken = page.nextPageToken;
  } while (pageToken);
  return false;
}

export async function wishlistShareResponse(env, user, origin, json, invitation) {
  const reply = (data, status = 200) => {
    const response = json(origin, data, status);
    response.headers.set('Cache-Control', 'private, no-store');
    return response;
  };
  if (!invitation && (!user?.googleId || !user.email)) return reply({ error: 'Sign in with a verified Google account.' }, 401);
  try {
    if (invitation) {
      const { accessToken } = await refreshWishlistOwnerAccess(env);
      const drive = googleRequest('https://www.googleapis.com/drive/v3', accessToken);
      const id = await env.GOOGLE_CONNECTIONS.get(sharedWorkbookKey(env));
      return reply(id ? await wishlistOwnerProfile(drive, id) : { name: '', photo: '' });
    }
    const items = await readAuthorizedSharedWishlist(env, user);
    if (!items) {
      return reply({ error: 'This Google account hasn’t been invited to view the wishlist.' }, 403);
    }
    return reply({ items });
  } catch {
    return invitation ? reply({ name: '', photo: '' }) : reply({ error: 'The shared wishlist is temporarily unavailable.' }, 503);
  }
}

export async function readAuthorizedSharedWishlist(env, user) {
  if (!user.googleId || !user.email) return null;
  const { accessToken } = await refreshWishlistOwnerAccess(env);
  const drive = googleRequest('https://www.googleapis.com/drive/v3', accessToken);
  const id = await env.GOOGLE_CONNECTIONS.get(sharedWorkbookKey(env));
  if (!id) throw Error('The shared wishlist is temporarily unavailable.');
  const file = await drive('/files/' + id + '?fields=ownedByMe,trashed');
  if (!file.ownedByMe || file.trashed || !await hasWishlistShare(drive, id, user.email)) return null;
  return synchronizeWishlist(googleRequest('https://sheets.googleapis.com/v4/spreadsheets/' + id, accessToken), { readOnly: true });
}

export async function wishlistOwnerProfile(drive, id) {
  const file = await drive('/files/' + id + '?fields=ownedByMe,trashed,owners(me,displayName,photoLink)');
  const owner = file.ownedByMe && !file.trashed && file.owners?.find(owner => owner.me);
  if (!owner) return { name: '', photo: '' };
  const photo = URL.canParse(owner.photoLink) ? new URL(owner.photoLink) : null;
  return {
    name: owner.displayName || '',
    photo: photo?.protocol === 'https:' && photo.hostname.endsWith('.googleusercontent.com') ? photo.href : ''
  };
}

export async function wishlistResponse(request, env, user, origin, json, projectId) {
  const reply = (data, status) => {
    const result = json(origin, data, status);
    result.headers.set('Cache-Control', 'private, no-store');
    return result;
  };
  if (!user.googleId) return reply({ error: 'Sign in with Google to open your wishlist.' }, 401);
  try {
    const text = await request.text();
    if (text.length > 3_000_000) return reply({ error: 'The wishlist changes are too large to sync.' }, 413);
    const message = JSON.parse(text);
    if (message.storage === true && user.localId !== env.WISHLIST_OWNER_UID) {
      return reply({ error: 'Storage is available to the workbook owner.' }, 403);
    }
    if (!Array.isArray(message.pending) || !Array.isArray(message.legacy)
      || message.pending.length + message.legacy.length > 2000
      || !message.pending.every(validChange) || !message.legacy.every(validChange)) {
      return reply({ error: 'An item has invalid wishlist data.' }, 400);
    }
    const profile = await fetch(
      'https://firestore.googleapis.com/v1/projects/' + projectId + '/databases/(default)/documents/users/' + encodeURIComponent(user.localId),
      { headers: { Authorization: request.headers.get('Authorization') }, signal: AbortSignal.timeout(10000) }
    );
    if (!profile.ok && profile.status !== 404) throw Error('Your Collector settings could not be loaded.');
    const fields = profile.ok ? (await profile.json()).fields || {} : {};
    const id = fields.spreadsheet?.mapValue?.fields?.id?.stringValue
      || fields.settings?.mapValue?.fields?.['minifig-spreadsheet-id']?.stringValue;
    if (!id || id === guest || !/^[a-zA-Z0-9_-]{20,}$/.test(id)) {
      return reply({ error: 'Save your personal spreadsheet in CMCollector Settings first.', code: 'spreadsheet_required' }, 409);
    }
    const scope = user.localId + ':' + id;
    if (message.scope && message.scope !== scope) {
      return reply({ error: 'The edits on this device belong to a different Collector spreadsheet.' }, 409);
    }
    const connection = await refreshGoogleAccess(user, env);
    const drive = googleRequest('https://www.googleapis.com/drive/v3', connection.accessToken);
    const file = await drive('/files/' + id + '?fields=ownedByMe,trashed');
    if (!file.ownedByMe || file.trashed) return reply({ error: 'Only the spreadsheet owner can edit this wishlist.' }, 403);
    const sheetsRequest = googleRequest('https://sheets.googleapis.com/v4/spreadsheets/' + id, connection.accessToken);
    const credentials = {
      consumerKey: env.BRICKLINK_CONSUMER_KEY, consumerSecret: env.BRICKLINK_CONSUMER_SECRET,
      token: env.BRICKLINK_TOKEN, tokenSecret: env.BRICKLINK_TOKEN_SECRET
    };
    const getSetAverage = env.BRICKLINK_ALLOWED_UID && user.localId === env.BRICKLINK_ALLOWED_UID
      ? code => lookupStorageSetAverage(code, credentials) : undefined;
    if (message.storage === true) {
      const query = new URLSearchParams({ valueRenderOption: 'UNFORMATTED_VALUE' });
      for (const title of storageSheets) query.append('ranges', "'" + title + "'");
      const readTabs = async () => (await sheetsRequest('/values:batchGet?' + query)).valueRanges.map(tab => tab.values || []);
      const setEdit = message.storageSetEdit;
      const additions = message.storageAdd;
      if (message.storageBatch !== undefined) {
        if (!message.scope || setEdit || additions) return reply({ error: 'Reopen Storage before editing the selection.' }, 409);
        const storageUpdated = await updateStorageSelection(sheetsRequest, await readTabs(), message.storageBatch);
        return reply({ scope, items: readStorageItems(await readTabs()), storageUpdated }, 200);
      }
      if (additions !== undefined && (!message.scope || setEdit || !Array.isArray(additions)
        || !additions.length || additions.length > 2000
        || !additions.every(item => item && validChange({ type: item.type, id: item.id, item, operation: 'add' })
          && (item.price == null || (Number.isFinite(item.price) && item.price >= 0))
          && Number.isInteger(item.quantity) && item.quantity > 0 && item.quantity <= 9999))) {
        return reply({ error: 'Invalid Storage addition. Reopen Storage and try again.' }, 400);
      }
      const deletingSet = setEdit?.after === null;
      let sheetId;
      if (deletingSet) {
        if (!message.scope) return reply({ error: 'Reopen Storage before deleting a set.' }, 409);
        const workbook = await sheetsRequest('?fields=sheets.properties(sheetId,title)');
        sheetId = workbook.sheets?.find(sheet => sheet.properties?.title === storageSheets[1])?.properties.sheetId;
      }
      let tabs = await readTabs();
      if (additions) {
        const storageAdded = await addStorageItems(sheetsRequest, readStorageItems(tabs), additions, getSetAverage);
        if (storageAdded) tabs = await readTabs();
        return reply({ scope, items: readStorageItems(tabs), storageAdded }, 200);
      }
      if (setEdit) {
        await updateStorageSet(sheetsRequest, tabs[1] || [], setEdit, sheetId);
        tabs = await readTabs();
      }
      return reply({ scope, items: readStorageItems(tabs), storageSetUpdated: Boolean(setEdit), storageSetDeleted: deletingSet }, 200);
    }
    const items = await synchronizeWishlist(sheetsRequest, message, getSetAverage);
    if (user.localId === env.WISHLIST_OWNER_UID && await env.GOOGLE_CONNECTIONS.get(sharedWorkbookKey(env)) !== id) {
      await env.GOOGLE_CONNECTIONS.put(sharedWorkbookKey(env), id);
    }
    return reply({ scope, items }, 200);
  } catch (error) {
    return reply({ error: error.message || 'Wishlist could not sync.', code: error.code }, error.status || 503);
  }
}
