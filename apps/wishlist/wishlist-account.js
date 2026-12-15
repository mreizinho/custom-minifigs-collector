import { auth, administratorUid, completeGoogleSignInWithMfa } from '/collector-auth.js?v=2';
import { GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut } from 'https://www.gstatic.com/firebasejs/12.16.0/firebase-auth.js';

const wishlistApi = 'https://cmcollector-reminders.mreizinho.workers.dev/wishlist/';

export function isWishlistOwner(user) {
  return user?.uid === administratorUid;
}

export function exitWishlist() {
  return signOut(auth);
}

export async function signInToWishlist() {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  try { return await signInWithPopup(auth, provider); }
  catch (error) {
    if (error.code === 'auth/multi-factor-auth-required') return completeGoogleSignInWithMfa(error);
    throw error;
  }
}

export async function invitationOwner() {
  const response = await fetch(wishlistApi + 'invitation', { method: 'POST', signal: AbortSignal.timeout(10000) });
  return response.ok ? response.json() : {};
}

export async function readSharedWishlist(user) {
  const response = await fetch(wishlistApi + 'share', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + await user.getIdToken() },
    signal: AbortSignal.timeout(30000)
  });
  const result = await response.json();
  if (!response.ok) throw Error(result.error || 'Could not open the shared wishlist.');
  return result.items;
}

export async function watchAccount(onChange, onError) {
  await auth.authStateReady();
  return onAuthStateChanged(auth, onChange, onError);
}

async function bricksetOwnershipRequest(user, body) {
  const response = await fetch('https://cmcollector-reminders.mreizinho.workers.dev/brickset/minifig/owned', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + await user.getIdToken(), 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(30000)
  });
  const result = await response.json();
  if (!response.ok) throw Error(result.error || 'Brickset could not confirm the ownership update.');
  return result;
}

export async function readBricksetMinifigOwnership(user, code) {
  const result = await bricksetOwnershipRequest(user, { code, lookup: true });
  if (!Number.isInteger(result.ownedLoose) || !Number.isInteger(result.ownedTotal)) {
    throw Error('Brickset could not check the current quantity.');
  }
  return result;
}

export async function markMinifigOwnedInBrickset(user, code, expectedLoose) {
  const result = await bricksetOwnershipRequest(user, { code, expectedLoose });
  if (result.owned !== true) throw Error('Brickset could not confirm the ownership update.');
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
