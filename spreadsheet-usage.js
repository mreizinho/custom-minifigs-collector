// Only an account-scoped fingerprint is used to recognise a previously recorded workbook.
// The admin summary never needs the Drive ID, URL, title or collection contents.
export async function sheetKey(uid, id) {
  const bytes = new TextEncoder().encode(uid + ':' + id);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}

export async function recordSpreadsheetUsage({ db, doc, runTransaction, serverTimestamp }, uid, id, action) {
  const summary = doc(db, 'spreadsheetUsage', uid);
  const origin = id ? doc(summary, 'origins', await sheetKey(uid, id)) : null;
  await runTransaction(db, async transaction => {
    const previous = (await transaction.get(summary)).data() || {};
    const known = origin && (await transaction.get(origin)).data()?.kind;
    // Automatic discovery cannot establish who created a legacy connection.
    const newConnection = action === 'discovered' && (!previous.status || previous.status === 'none');
    let kind = known;
    if (!kind && action === 'created') kind = 'created';
    if (!kind && (action === 'linked' || newConnection)) kind = 'linked';
    const status = id ? kind || 'unknown' : 'none';
    const firstAction = origin && !known && kind;
    if (!firstAction && previous.status === status) return;
    const stamp = serverTimestamp();
    const update = { status, updatedAt: stamp };
    if (firstAction) {
      transaction.set(origin, { kind, recordedAt: stamp });
      if (kind === 'created') update.lastCreatedAt = stamp;
      else update.lastLinkedAt = stamp;
    }
    transaction.set(summary, update, { merge: true });
  });
}
