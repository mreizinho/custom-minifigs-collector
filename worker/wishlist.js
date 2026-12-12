import { refreshGoogleAccess } from './google-access.js';
import { synchronizeWishlist } from '../wishlist-sheets-sync.mjs';
import { validChange } from '../wishlist-sheets-data.mjs';

export const wishlistOrigin = 'https://mreizinho.github.io';
const guest = '1rDpFScTbHWIG3TEUatUNFVX7E68CoOmcgoDRQmrlwZE';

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
    const items = await synchronizeWishlist(async (path, body) => {
      const response = await fetch('https://sheets.googleapis.com/v4/spreadsheets/' + id + path, {
        method: body ? 'POST' : 'GET',
        headers: { Authorization: 'Bearer ' + connection.accessToken, ...(body && { 'Content-Type': 'application/json' }) },
        body: body && JSON.stringify(body),
        signal: AbortSignal.timeout(15000)
      });
      if (!response.ok) throw Error('The Collector spreadsheet could not be updated. Check access in CMCollector Settings.');
      return response.json();
    }, message);
    return reply({ scope, items }, 200);
  } catch (error) {
    return reply({ error: error.message || 'Wishlist could not sync.', code: error.code }, error.status || 503);
  }
}
