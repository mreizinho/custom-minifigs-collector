import { auth } from '/collector-auth.js?v=2';
import { onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/12.16.0/firebase-auth.js';

export async function watchAccount(onChange, onError) {
  await auth.authStateReady();
  return onAuthStateChanged(auth, onChange, onError);
}

export async function lookupBrickLinkParts(user, code, signal) {
  if (!user) throw Error('Sign in to Collector to view parts.');
  const token = await user.getIdToken();
  const response = await fetch('https://cmcollector-reminders.mreizinho.workers.dev/bricklink/parts', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify({ code }),
    signal: AbortSignal.any([signal, AbortSignal.timeout(25000)])
  });
  const parts = await response.json();
  if (!response.ok) throw Error(response.status === 401 ? 'Sign in to Collector to view parts.' : 'BrickLink parts are unavailable.');
  return parts;
}

export async function lookupBrickLink(user, code, signal) {
  if (!user) throw Error('Sign in to Collector to import from BrickLink.');
  const token = await user.getIdToken();
  const response = await fetch('https://cmcollector-reminders.mreizinho.workers.dev/bricklink', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify({ code }),
    signal: AbortSignal.any([signal, AbortSignal.timeout(25000)])
  });
  const item = await response.json();
  if (!response.ok) throw Error(item.error || 'BrickLink lookup failed.');
  return {
    name: item.name, group: item.group, image: item.photoUrl,
    price: item.currency === 'EUR' ? item.averageNewPrice : null,
    retrievedAt: item.retrievedAt
  };
}

export async function syncAccount(user, data) {
  const token = await user.getIdToken();
  const response = await fetch('https://cmcollector-reminders.mreizinho.workers.dev/wishlist/sync', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
    signal: AbortSignal.timeout(60000)
  });
  const saved = await response.json();
  if (!response.ok) throw Object.assign(Error(saved.error || 'Google Sheets sync failed.'), { code: saved.code });
  return saved;
}

export async function lookupBrickset(user, code, signal) {
  if (!user) throw Error('Sign in to Collector to look up a set.');
  const token = await user.getIdToken();
  const response = await fetch('https://cmcollector-reminders.mreizinho.workers.dev/brickset/set', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify({ code }),
    signal: AbortSignal.any([signal, AbortSignal.timeout(20000)])
  });
  const item = await response.json();
  if (!response.ok) throw Error(item.error || 'Brickset lookup failed. You can enter the set details manually.');
  return item;
}
