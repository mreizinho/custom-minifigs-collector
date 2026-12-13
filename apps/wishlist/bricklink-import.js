import { auth } from '/collector-auth.js?v=2';

const wishlistOrigin = location.origin;
const opener = window.opener;
const status = document.getElementById('status');

async function lookup(event) {
  if (event.origin !== wishlistOrigin || event.source !== opener || event.data?.type !== 'wishlist-bricklink-lookup') return;
  const { code } = event.data;
  if (typeof code !== 'string' || !/^[a-z0-9][a-z0-9_-]{0,39}$/i.test(code)) return;
  window.removeEventListener('message', lookup);
  try {
    await auth.authStateReady();
    if (!auth.currentUser) throw Error('Sign in to CMCollector in this browser, then try the import again.');
    const token = await auth.currentUser.getIdToken();
    status.textContent = 'Looking up minifigure…';
    const response = await fetch('https://cmcollector-reminders.mreizinho.workers.dev/bricklink', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ code }),
      signal: AbortSignal.timeout(25000)
    });
    const item = await response.json();
    if (!response.ok) throw Error(item.error || 'BrickLink lookup failed.');
    opener.postMessage({
      type: 'wishlist-bricklink-result', code, name: item.name, image: item.photoUrl,
      price: item.currency === 'EUR' ? item.averageNewPrice : null, retrievedAt: item.retrievedAt,
      group: item.group
    }, wishlistOrigin);
    status.textContent = 'Minifigure found.';
  } catch (error) {
    opener.postMessage({ type: 'wishlist-bricklink-result', code, error: error.message }, wishlistOrigin);
    status.textContent = error.message;
  }
}

if (opener) {
  window.addEventListener('message', lookup);
  opener.postMessage({ type: 'wishlist-bricklink-ready' }, wishlistOrigin);
} else {
  status.textContent = 'Start BrickLink import from the wishlist.';
}
