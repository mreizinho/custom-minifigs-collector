import { app, auth } from '/collector-auth.js?v=2';
import { doc, getDocFromServer, getFirestore, runTransaction } from 'https://www.gstatic.com/firebasejs/12.16.0/firebase-firestore.js';
import { catalogueChunkSize, packCatalogue } from './bricklink-catalogue.js?v=1';

const db = getFirestore(app);
const reference = (uid, key) => doc(db, 'users', uid, 'wishlistCatalogue', key);
const chunkKey = index => `chunk-${index}`;

export async function readCatalogue(uid) {
  const user = auth.currentUser;
  if (user?.uid !== uid) throw Error('Sign in to Collector to open your imported catalogue.');
  // The REST document includes its server update time for existing imports.
  const path = `projects/${app.options.projectId}/databases/(default)/documents/users/${encodeURIComponent(uid)}/wishlistCatalogue/current`;
  const response = await fetch(`https://firestore.googleapis.com/v1/${path}`, {
    headers: { Authorization: `Bearer ${await user.getIdToken()}` },
    cache: 'no-store'
  });
  if (response.status === 404) return null;
  if (!response.ok) throw Error('Could not read the imported catalogue.');
  const { fields, updateTime } = await response.json();
  const count = Number(fields.count.integerValue);
  const revision = fields.revision.stringValue;
  const themes = fields.themes.arrayValue.values.map(({ mapValue }) => ({
    name: mapValue.fields.name.stringValue,
    start: Number(mapValue.fields.start.integerValue),
    count: Number(mapValue.fields.count.integerValue)
  }));
  const chunks = new Map();

  return {
    count, themes, uploadedAt: updateTime,
    readChunk(index) {
      if (!chunks.has(index)) {
        chunks.set(index, getDocFromServer(reference(uid, chunkKey(index))).then(result => {
          if (result.data()?.revision !== revision) {
            throw Object.assign(Error('The catalogue changed on another device.'), { code: 'catalogue-changed' });
          }
          return JSON.parse(result.data().entries);
        }).catch(error => {
          chunks.delete(index);
          throw error;
        }));
      }
      return chunks.get(index);
    }
  };
}

export async function saveCatalogue(uid, entries) {
  const { themes, chunks } = packCatalogue(entries);
  const payloads = chunks.map(chunk => JSON.stringify(chunk));
  const bytes = new TextEncoder().encode(payloads.join('')).length;
  if (bytes > 3_000_000) throw Error('The minifigure data is too large to upload as one catalogue.');
  const revision = crypto.randomUUID();
  const current = reference(uid, 'current');

  await runTransaction(db, async transaction => {
    const before = await transaction.get(current);
    if (auth.currentUser?.uid !== uid) throw Error('Sign in to Collector to update the catalogue.');
    const previousChunkCount = Math.ceil((before.data()?.count || 0) / catalogueChunkSize);

    for (const [index, payload] of payloads.entries()) {
      transaction.set(reference(uid, chunkKey(index)), { revision, entries: payload });
    }
    for (let index = payloads.length; index < previousChunkCount; index++) {
      transaction.delete(reference(uid, chunkKey(index)));
    }
    transaction.set(current, { revision, count: entries.length, themes });
  });
}
