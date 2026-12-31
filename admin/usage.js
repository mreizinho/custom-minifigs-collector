export function usageRows(profiles, summaries) {
  const rows = new Map();
  for (const item of summaries) {
    const data = item.data();
    rows.set(item.id, {
      email: data.email,
      lastSeen: data.lastSignInAt,
      status: data.status,
      created: data.lastCreatedAt,
      linked: data.lastLinkedAt
    });
  }
  for (const item of profiles) {
    const profile = item.data();
    const row = rows.get(item.id) || { status: 'none' };
    row.email = profile.email || row.email;
    if ((profile.lastSeenAt?.seconds ?? 0) >= (row.lastSeen?.seconds ?? 0)) row.lastSeen = profile.lastSeenAt;
    rows.set(item.id, row);
  }
  return [...rows.values()].sort((a, b) => (b.lastSeen?.seconds || 0) - (a.lastSeen?.seconds || 0));
}

const labels = {
  created: 'Created here',
  linked: 'Linked existing',
  unknown: 'Origin unknown',
  none: 'No sheet recorded'
};

export function setupUsage(fetchRows, displayDate) {
  const byId = id => document.getElementById(id);
  const page = byId('usagePage');
  const search = byId('usageSearch');
  const filter = byId('usageFilter');
  const refresh = byId('refreshUsage');
  const message = byId('usageMessage');
  const body = byId('usageRows');
  let rows = [];
  let generation = 0;

  function render() {
    const query = search.value.trim().toLowerCase();
    const visible = rows.filter(row => (row.email || '').toLowerCase().includes(query)
      && (!filter.value || row[filter.value]));
    body.replaceChildren(...visible.map(row => {
      const tr = document.createElement('tr');
      tr.insertCell().textContent = row.email || 'Email unavailable';
      tr.insertCell().textContent = displayDate(row.lastSeen);
      const badge = document.createElement('span');
      badge.className = 'status';
      badge.textContent = labels[row.status] || labels.unknown;
      tr.insertCell().append(badge);
      tr.insertCell().textContent = displayDate(row.created);
      tr.insertCell().textContent = displayDate(row.linked);
      return tr;
    }));
    message.textContent = visible.length ? '' : 'No matching accounts.';
    byId('usageTotal').textContent = rows.length;
    byId('usageCreated').textContent = rows.filter(row => row.created).length;
    byId('usageLinked').textContent = rows.filter(row => row.linked).length;
  }

  async function load() {
    const request = ++generation;
    refresh.disabled = true;
    message.textContent = 'Loading accounts…';
    try {
      const result = await fetchRows();
      if (request !== generation) return;
      rows = result;
      render();
    } catch {
      if (request === generation) message.textContent = 'Could not load usage. Try refreshing.';
    } finally {
      if (request === generation) refresh.disabled = false;
    }
  }

  function navigate() {
    const active = location.hash === '#usage';
    page.hidden = !active;
    byId('adminOverview').hidden = active;
    byId('usageNav').setAttribute('aria-current', active ? 'page' : 'false');
    byId('overviewNav').setAttribute('aria-current', active ? 'false' : 'page');
    if (active) load();
  }

  function reset() {
    generation++;
    window.removeEventListener('hashchange', navigate);
    refresh.onclick = search.oninput = filter.onchange = null;
    search.value = filter.value = '';
    rows = [];
    render();
    page.hidden = true;
  }

  function start() {
    refresh.onclick = load;
    search.oninput = filter.onchange = render;
    window.addEventListener('hashchange', navigate);
    navigate();
  }
  return { start, reset };
}
