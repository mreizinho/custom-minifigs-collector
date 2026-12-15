// Brickset credentials are Worker secrets. Only normalized collection data leaves this module.
export async function findBricksetSet(id, env, fetcher = fetch) {
  if (!env.BRICKSET_API_KEY) throw Error('Brickset credentials are required.');
  const number = id.includes('-') ? id : id + '-1';
  const response = await fetcher('https://brickset.com/api/v3.asmx/getSets', {
    method: 'POST',
    body: new URLSearchParams({
      apiKey: env.BRICKSET_API_KEY, userHash: env.BRICKSET_USER_HASH || '',
      params: JSON.stringify({ setNumber: number })
    }),
    signal: AbortSignal.timeout(12000)
  });
  const result = await response.json();
  if (response.status === 429 || /limit/i.test(result.message || '')) {
    throw Error('Brickset’s lookup limit has been reached. You can enter the set details manually.');
  }
  if (!response.ok || result.status !== 'success') throw Error('Brickset lookup is unavailable. You can enter the set details manually.');
  const item = result.sets?.find(set => `${set.number}-${set.numberVariant}` === number);
  if (!item) return null;
  return {
    id: number.replace(/-1$/, ''), name: item.name, group: item.theme,
    image: item.image?.imageURL || '', price: item.LEGOCom?.DE?.retailPrice ?? null
  };
}

export async function readBricksetCollection(env, fetcher = fetch) {
  if (!env.BRICKSET_API_KEY || !env.BRICKSET_USER_HASH) throw Error('Brickset connection is not configured.');
  async function get(method, extra = {}) {
    const response = await fetcher(`https://brickset.com/api/v3.asmx/${method}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ apiKey: env.BRICKSET_API_KEY, userHash: env.BRICKSET_USER_HASH, ...extra }),
      signal: AbortSignal.timeout(30000)
    });
    if (!response.ok) throw Error(`Brickset is unavailable (HTTP ${response.status}).`);
    let data;
    try { data = await response.json(); } catch { throw Error('Brickset returned an invalid response.'); }
    if (data.status !== 'success') throw Error('Brickset could not read the collection. Check the saved connection credentials.');
    return data;
  }
  const owned = await get('getMinifigCollection', { params: JSON.stringify({ owned: 1 }) });
  if (!Array.isArray(owned.minifigs)) throw Error('Brickset returned an invalid minifigure list.');
  // Notes are optional: a notes outage must not make the owned collection disappear.
  let notes = [], notesAvailable = true;
  try {
    const result = await get('getUserMinifigNotes');
    if (!Array.isArray(result.userMinifigNotes)) throw Error('Missing notes.');
    notes = result.userMinifigNotes;
  } catch { notesAvailable = false; }
  return normalizeBricksetCollection(owned.minifigs, notes, { notesAvailable });
}

export function normalizeBricksetCollection(rows, notes = [], { notesAvailable = true } = {}) {
  const notesByCode = new Map(notes.map(row => [String(row.minifigNumber).toLowerCase(), String(row.notes || '').trim()]));
  const seen = new Set(), figures = [];
  const quantity = value => Math.max(0, Math.floor(Number(value) || 0));
  for (const row of rows) {
    const code = String(row.minifigNumber || '').trim().toLowerCase();
    const ownedTotal = quantity(row.ownedTotal);
    if (!/^[a-z0-9_-]+$/.test(code) || !ownedTotal || seen.has(code)) continue;
    seen.add(code);
    const category = String(row.category || '').trim(), theme = category.split(' / ')[0].trim();
    const note = notesByCode.get(code) || '';
    const tags = [...new Set([theme, ...note.split(/[,;|\r\n]+/).map(tag => tag.trim())].filter(Boolean))];
    figures.push({ code, name: String(row.name || code), category, theme, tags, notes: note,
      ownedTotal, ownedInSets: quantity(row.ownedInSets), ownedLoose: quantity(row.ownedLoose),
      photoUrl: `https://img.bricklink.com/ItemImage/MN/0/${encodeURIComponent(code)}.png` });
  }
  figures.sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }));
  return { source: 'brickset', fetchedAt: new Date().toISOString(), notesAvailable, figures };
}

export async function bricksetResponse(request, env, user, origin, json, { cache = caches.default, fetcher = fetch } = {}) {
  if (!env.BRICKSET_ALLOWED_UID || user.localId !== env.BRICKSET_ALLOWED_UID) return json(origin, { error: 'Brickset is not connected for this account.' }, 403);
  const body = await request.json();
  const key = new Request(`${new URL(request.url).origin}/brickset-cache/v1/${encodeURIComponent(user.localId)}`);
  if (body.refresh !== true) {
    const cached = await cache.match(key);
    if (cached) return json(origin, await cached.json());
  }
  const result = await readBricksetCollection(env, fetcher);
  await cache.put(key, new Response(JSON.stringify(result), { headers: { 'Cache-Control': 'max-age=900' } }));
  return json(origin, result);
}

export async function markBricksetMinifigOwned(request, env, user, origin, json, { cache = caches.default, fetcher = fetch } = {}) {
  if (!env.BRICKSET_ALLOWED_UID || user.localId !== env.BRICKSET_ALLOWED_UID
      || user.localId !== env.WISHLIST_OWNER_UID) {
    return json(origin, { error: 'Brickset ownership updates are unavailable for this account.' }, 403);
  }
  const { code, lookup, expectedLoose } = await request.json();
  if (typeof code !== 'string' || !/^[a-z0-9][a-z0-9_-]{0,39}$/.test(code)) {
    return json(origin, { error: 'Enter a valid BrickLink minifigure code.' }, 400);
  }
  if (expectedLoose !== undefined && (!Number.isInteger(expectedLoose) || expectedLoose < 0 || expectedLoose > 999)) {
    return json(origin, { error: 'Invalid Brickset quantity.' }, 400);
  }
  if (!env.BRICKSET_API_KEY || !env.BRICKSET_USER_HASH) throw Error('Brickset connection is not configured.');

  async function call(method, fields) {
    const response = await fetcher(`https://brickset.com/api/v3.asmx/${method}`, {
      method: 'POST',
      body: new URLSearchParams({ apiKey: env.BRICKSET_API_KEY, userHash: env.BRICKSET_USER_HASH, ...fields }),
      signal: AbortSignal.timeout(12000)
    });
    const result = await response.json();
    if (!response.ok || result.status !== 'success') throw Error('Brickset could not confirm the ownership update.');
    return result;
  }

  const collection = await call('getMinifigCollection', { params: JSON.stringify({ owned: 1, query: code }) });
  if (!Array.isArray(collection.minifigs)) throw Error('Brickset returned an invalid minifigure list.');
  const existing = collection.minifigs.find(item => item.minifigNumber?.toLowerCase() === code);
  const ownedLoose = Math.max(0, Math.floor(Number(existing?.ownedLoose) || 0));
  const ownedTotal = Math.max(ownedLoose, Math.floor(Number(existing?.ownedTotal) || 0));
  if (lookup === true) return json(origin, { ownedLoose, ownedTotal }, 200);
  if (expectedLoose !== undefined && expectedLoose !== ownedLoose) {
    return json(origin, { error: 'Your Brickset quantity changed. Try again to confirm the new quantity.' }, 409);
  }
  if (expectedLoose === 999) return json(origin, { error: 'Brickset already has the maximum of 999 loose copies.' }, 400);
  // Older clients request ownership without authorizing an extra copy.
  if (expectedLoose !== undefined || ownedLoose === 0) {
    await call('setMinifigCollection', {
      minifigNumber: code,
      params: JSON.stringify({ own: 1, qtyOwned: ownedLoose + 1 })
    });
  }
  const key = new Request(`${new URL(request.url).origin}/brickset-cache/v1/${encodeURIComponent(user.localId)}`);
  await cache.delete(key).catch(() => {});
  return json(origin, { owned: true }, 200);
}
