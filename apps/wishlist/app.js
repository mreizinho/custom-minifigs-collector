import { allCataloguePage, maxCatalogueFileSize, parseMinifigureExport, recentCataloguePage } from './bricklink-catalogue.js?v=3';

const panel = document.getElementById('collectorWishlist');
const root = panel?.shadowRoot || document;
const integration = panel && window.collectorCatalogue.wishlist;
const surfaceSelectors = {
  '#search': '#search', '#items': '#catalogue', '#summary': '#resultCount', '#add': '#addFigure',
  '#empty': '#empty', '#empty h2': '#empty h2', '#empty p': '#empty p', '#resetEmpty': '#resetEmpty',
  '#theme-filters': '.filter-tags', '#theme-tags': '#tagFilters'
};
const $ = selector => integration
  ? (Object.hasOwn(surfaceSelectors, selector) ? document.querySelector(surfaceSelectors[selector]) : integration.find(selector) || root.querySelector(selector))
  : root.querySelector(selector);
const asset = filename => new URL('./' + filename, import.meta.url).href;
const statuses = {
  wanted: 'Wanted', priority: 'Priority', expensive: 'Too expensive',
  acquired: 'Got it', scrapped: 'Scrapped'
};
const euroAmount = new Intl.NumberFormat('en-IE', {
  minimumFractionDigits: 2, maximumFractionDigits: 2, trailingZeroDisplay: 'stripIfInteger'
});
const formatPrice = amount => euroAmount.format(amount) + '€';
const storageKey = 'lego-wishlist-v1';
const syncStorageKey = 'lego-wishlist-sheets-v1';
const hasLocalCatalogue = !panel && ['127.0.0.1', 'localhost'].includes(location.hostname);
const patterns = {
  minifigs: /^[a-z0-9][a-z0-9_-]{0,39}$/,
  sets: /^\d{1,8}(?:-\d{1,3})?$/
};
const form = $('#form');
const editor = $('#editor');
const detail = $('#detail');
let partsRequest;
const masthead = $('.masthead');
if (masthead) {
  const updateHeaderShadow = () => masthead.classList.toggle('is-scrolled', window.scrollY > 0);
  window.addEventListener('scroll', updateHeaderShadow, { passive: true });
  updateHeaderShadow();
}
const idInput = $('#catalogue-id');
const lookupButton = $('#lookup');
const importButton = $('#open-bricklink-import');
const importEntry = $('#bricklink-entry');
const importCode = $('#bricklink-code');
const importSubmit = $('#fetch-bricklink');
const importPreview = $('#bricklink-preview');
const recentMinifigs = $('#recent-minifigs');
const editorFields = $('#editor-fields');
const recentList = $('#recent-list');
const recentTheme = $('#recent-theme');
const themeOptions = $('#recent-theme-options');
const themeToggle = $('#recent-theme-toggle');
const recentPageSize = $('#recent-page-size');
const recentSort = $('#recent-sort');
const recentSortDirection = $('#recent-sort-direction');
const catalogueSelection = new Map();
const catalogueTabs = [$('#recent-tab'), $('#all-tab')];
const catalogueUpdate = $('#update-minifig-catalogue');
const catalogueFile = $('#minifig-catalogue-file');
const catalogueStatus = $('#recent-source');
const catalogueFilters = $('#recent-filters');
const cataloguePages = $('#recent-pages');
const prevCataloguePage = $('#recent-prev');
const nextCataloguePage = $('#recent-next');
let recentCatalogue;
let catalogueSession;
let catalogueRequest = 0;
let catalogueUpload = false;
let catalogueThemes = [];
let activeThemeOption = -1;
const feedback = $('#feedback');
let editorType = 'minifigs';
const typeFilters = [$('#minifigs-filter'), $('#sets-filter')];
let storageMode;
let resultsPage = 0;
let resultsKey = '';
let pagedResults = [];
let detailMinifigs = [];
const pager = node('nav', 'wishlist-pagination');
pager.hidden = true;
pager.setAttribute('aria-label', 'Wishlist result pages');
if (!integration) $('#items').after(pager);
window.collectorCatalogue.installMobilePageSwipe($('#items'), () => integration && !window.collectorCatalogue.source ? null : pager, step => {
  const size = window.collectorCatalogue.pageSize;
  const start = (resultsPage + step) * size;
  return pagedResults.slice(start, start + size).map(item => card(item, detailMinifigs));
}, step => changeResultsPage(step, false));
const addOptions = $('#wishlist-add-options');
const backToAdd = $('#back-to-add');
const addOptionSections = [...addOptions.querySelectorAll('[data-add-option]')];
const addIdInputs = { minifigs: $('#add-minifig-id'), sets: $('#add-set-id') };
let items = [];
let syncState = { scope: '', pending: [] };
let accountApi, accountUser, syncRequest, syncTimer;
let editingEnabled = !panel;
let wishlistRole;
let invitationRequested = false;
let legacyTransfer;
const legacyOrigin = 'https://mreizinho.github.io';
const legacyOpener = new URLSearchParams(location.search).get('legacy') === '1' ? window.opener : null;
const syncStatus = $('#spreadsheet-status');
const collectorLink = $('#collector-settings');
const identity = item => item.type + ':' + (item.type === 'sets' ? item.id.replace(/-1$/, '') : item.id);
const selectionKey = item => item.fromStorage ? identity(item) + ':' + item.storageRow : identity(item);
const selectedWishlistCards = new Set();
let selectionView = 'filters';
const wishlistSelectionBar = node('div', 'batch-tag-bar wishlist-selection-bar');
wishlistSelectionBar.hidden = true;
wishlistSelectionBar.innerHTML = '<strong role="status"><span data-batch-count></span></strong><button type="button">Mark as owned</button><button type="button" data-batch-add>Add tag</button><button type="button">Clear</button>';
const wishlistSelectionCount = wishlistSelectionBar.querySelector('[data-batch-count]');
const [, markWishlistSelectionButton, tagWishlistSelectionButton, clearWishlistSelectionButton] = wishlistSelectionBar.children;
tagWishlistSelectionButton.prepend(icon('new_label'));
const locationSelectionButton = node('button', '', 'Location');
locationSelectionButton.type = 'button';
locationSelectionButton.hidden = true;
locationSelectionButton.prepend(icon('garage_home'));
const selectionActions = node('div', 'selection-actions');
selectionActions.append(markWishlistSelectionButton, locationSelectionButton, tagWishlistSelectionButton, clearWishlistSelectionButton);
wishlistSelectionBar.append(selectionActions);
const wishlistBatchDialog = node('dialog', 'wishlist-batch-dialog');
wishlistBatchDialog.setAttribute('aria-labelledby', 'wishlist-batch-title');
wishlistBatchDialog.innerHTML = '<form method="dialog"><h2 id="wishlist-batch-title"></h2><div class="wishlist-batch-fields"></div><div class="wishlist-batch-buttons"><button type="button">Cancel</button><button type="submit" value="confirm">Confirm</button></div></form>';
const batchFields = wishlistBatchDialog.querySelector('.wishlist-batch-fields');
const [cancelBatch, submitBatch] = wishlistBatchDialog.querySelector('.wishlist-batch-buttons').children;
cancelBatch.onclick = () => wishlistBatchDialog.close('cancel');
(integration ? root : document.body).append(wishlistBatchDialog);
let batchOwnershipBusy = false;
if (!integration) document.body.append(wishlistSelectionBar);

function selectedWishlistItems() {
  return (storageMode?.items ?? items).filter(item => selectedWishlistCards.has(selectionKey(item)));
}

function selectionNoun(targets) {
  if (targets.every(item => item.type === 'sets')) return 'set';
  if (targets.every(item => item.type === 'minifigs')) return 'minifig';
  return 'item';
}

function updateWishlistSelectionCount() {
  const count = selectedWishlistCards.size;
  if (!count) selectionView = 'filters';
  wishlistSelectionBar.hidden = !count;
  wishlistSelectionCount.textContent = count ? `${count} item${count === 1 ? '' : 's'} selected` : '';
  if (count && selectionView === 'filters') {
    const matches = new Set(pagedResults.map(selectionKey));
    let hiddenCount = 0;
    for (const key of selectedWishlistCards) if (!matches.has(key)) hiddenCount++;
    if (hiddenCount) wishlistSelectionCount.textContent += ` · ${hiddenCount} hidden by filters`;
  }
  const canEdit = editingEnabled && count > 0;
  markWishlistSelectionButton.hidden = !canEdit || Boolean(storageMode);
  tagWishlistSelectionButton.hidden = !canEdit;
  locationSelectionButton.hidden = !canEdit || !storageMode;
  const busy = batchOwnershipBusy || Boolean(storageMode && (!storageMode.scope || storageMode.savingBatch || storageMode.adding));
  markWishlistSelectionButton.disabled = tagWishlistSelectionButton.disabled = locationSelectionButton.disabled = busy;
}

function clearWishlistSelection() {
  if (wishlistBatchDialog.open) wishlistBatchDialog.close('cancel');
  selectedWishlistCards.clear();
  updateWishlistSelectionCount();
}

clearWishlistSelectionButton.onclick = () => {
  clearWishlistSelection();
  render();
  $('#items').querySelector('.batch-selection-toggle')?.focus({ preventScroll: true });
};

document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !event.defaultPrevented && selectedWishlistCards.size && !detail.open && !editor.open
      && !wishlistBatchDialog.open && !document.querySelector('dialog[open]')) clearWishlistSelectionButton.click();
});

function confirmWishlistBatch(title, action, fields) {
  wishlistBatchDialog.querySelector('h2').textContent = title;
  submitBatch.textContent = action;
  batchFields.replaceChildren(...fields);
  wishlistBatchDialog.returnValue = '';
  wishlistBatchDialog.showModal();
  return new Promise(resolve => wishlistBatchDialog.addEventListener('close', () => {
    resolve(wishlistBatchDialog.returnValue === 'confirm');
  }, { once: true }));
}

locationSelectionButton.onclick = () => editStorageSelection('location');

async function editStorageSelection(field) {
  const session = storageMode;
  const owner = accountUser;
  if (!session?.scope || session.savingBatch || session.adding || savingStorageSet || !editingEnabled || !owner) return;
  const targets = selectedWishlistItems();
  if (!targets.length || targets.length !== selectedWishlistCards.size) return;
  const location = field === 'location';
  const input = node('input');
  input.required = true;
  input.autofocus = true;
  input.maxLength = location ? 500 : 40;
  input.pattern = '.*\\S.*';
  const label = node('label', '', location ? 'New location' : 'Tag name');
  label.append(input);
  const fields = [label];
  if (location) {
    const picker = node('button', 'batch-location-picker', 'Choose existing location');
    picker.type = 'button';
    picker.onclick = () => showStorageLocations(input);
    bindLocationPicker(input);
    fields.push(picker);
  }
  const title = location ? 'Change location' : 'Add tag';
  const count = targets.length;
  const active = () => storageMode === session && accountUser === owner && editingEnabled;
  if (!await confirmWishlistBatch(title + ' · ' + count + (count === 1 ? ' item' : ' items'),
      location ? 'Set location' : 'Add tag', fields) || !active() || !input.value.trim()) return;
  session.savingBatch = true;
  updateWishlistSelectionCount();
  $('#add').disabled = true;
  $('#notice').textContent = 'Saving Storage changes…';
  try {
    const saved = await accountApi.syncAccount(owner, {
      storage: true, scope: session.scope, pending: [], legacy: [],
      storageBatch: {
        field, value: input.value.trim(),
        targets: targets.map(({ type, id, storageRow, location }) => ({ type, id, storageRow, location }))
      }
    });
    if (!active()) return;
    if (!Number.isInteger(saved.storageUpdated)) throw Error('Storage batch editing is temporarily unavailable.');
    session.items = saved.items;
    const updated = saved.storageUpdated;
    $('#notice').textContent = updated
      ? 'Updated ' + updated + (updated === 1 ? ' item' : ' items') + ' in Storage.'
      : 'The selected items already have this ' + field + '.';
  } catch (error) {
    if (active()) $('#notice').textContent = error.message || 'Could not save Storage changes.';
  } finally {
    session.savingBatch = false;
    if (active()) {
      updateWishlistSelectionCount();
      render();
    }
  }
}

tagWishlistSelectionButton.onclick = async () => {
  if (storageMode) return editStorageSelection('tag');
  const targets = selectedWishlistItems();
  const selected = new Set(targets.map(identity));
  if (!editingEnabled || !selected.size || batchOwnershipBusy) return;
  const owner = accountUser;
  const input = node('input');
  input.required = true;
  input.maxLength = 40;
  input.autofocus = true;
  input.pattern = '.*\\S.*';
  const label = node('label', '', 'Tag name');
  label.append(input);
  if (!await confirmWishlistBatch('Add tag', 'Add tag', [label])
      || !editingEnabled || accountUser !== owner) return;
  const tag = input.value.trim();
  if (!tag) return;
  let count = 0;
  try {
    persist(items.map(item => {
      if (!selected.has(identity(item))) return item;
      const tags = item.tags || [];
      if (tags.some(existing => themeKey(existing) === themeKey(tag))) return item;
      count++;
      return { ...item, tags: [...tags, tag] };
    }));
    render();
    const noun = selectionNoun(targets);
    $('#notice').textContent = count ? `Added “${tag}” to ${count} ${noun}${count === 1 ? '' : 's'}.` : `The selected ${noun}s already have this tag.`;
  } catch {
    $('#notice').textContent = 'Your browser could not save the tags.';
  }
};

markWishlistSelectionButton.onclick = async () => {
  if (storageMode) return;
  const targets = selectedWishlistItems();
  if (!editingEnabled || !targets.length || batchOwnershipBusy || targets.some(item => pendingBricksetOwnership.has(identity(item)))) return;
  const owner = accountUser;
  const minifigs = targets.filter(item => item.type === 'minifigs');
  const syncBrickset = minifigs.length && integration && wishlistRole === 'owner' && owner;
  const noun = selectionNoun(targets);
  const label = noun + (targets.length === 1 ? '' : 's');
  const sameAccount = () => editingEnabled && accountUser === owner;
  const stillActive = () => sameAccount() && (!integration || window.collectorCatalogue.source)
    && targets.every(item => selectedWishlistCards.has(identity(item)));
  batchOwnershipBusy = true;
  targets.forEach(item => pendingBricksetOwnership.add(identity(item)));
  updateWishlistSelectionCount();
  try {
    const newCopies = [], duplicates = [];
    if (syncBrickset) {
      $('#notice').textContent = 'Checking Brickset quantities…';
      for (const item of minifigs) {
        if (!stillActive()) return;
        const quantity = await accountApi.readBricksetMinifigOwnership(owner, item.id);
        const entry = { item, ...quantity };
        (quantity.ownedTotal ? duplicates : newCopies).push(entry);
      }
    }
    if (!stillActive()) return;
    const description = node('p', '', syncBrickset
      ? `${targets.length} ${label} will move to Storage. Brickset will receive one loose copy for each new minifig (${newCopies.length}).`
      : `Mark ${targets.length} selected ${label} as owned and move to Storage?`);
    const fields = [description];
    if (duplicates.length) {
      const group = node('fieldset');
      group.append(node('legend', '', 'Already owned in Brickset. Select any that should get another loose copy.'));
      for (const entry of duplicates) {
        entry.addCopy = node('input');
        entry.addCopy.type = 'checkbox';
        entry.addCopy.disabled = entry.ownedLoose >= 999;
        const label = node('label');
        label.append(entry.addCopy, node('span', '', `${entry.item.name} (${entry.item.id}) · ${entry.ownedTotal} owned, ${entry.ownedLoose} loose`));
        group.append(label);
      }
      fields.push(group);
    }
    $('#notice').textContent = '';
    if (!await confirmWishlistBatch(`Mark selected ${label} as owned`, 'Mark as owned', fields) || !stillActive()) return;
    const completed = new Set(), failed = [];
    const additions = [...newCopies, ...duplicates.filter(entry => entry.addCopy.checked)];
    for (const item of targets) completed.add(identity(item));
    if (additions.length) $('#notice').textContent = 'Updating Brickset…';
    for (const entry of additions) {
      if (!sameAccount()) return;
      try {
        await accountApi.markMinifigOwnedInBrickset(owner, entry.item.id, entry.ownedLoose);
        window.collectorInvalidateBricksetSnapshot?.();
      } catch {
        completed.delete(identity(entry.item));
        failed.push(entry.item.id);
      }
    }
    if (!sameAccount()) return;
    if (completed.size) {
      persist(items.map(item => {
        if (!completed.has(identity(item))) return item;
        return item.type === 'sets' ? { ...item, status: 'acquired' } : { ...item, collectionState: 'owned' };
      }));
      completed.forEach(key => selectedWishlistCards.delete(key));
    }
    render();
    $('#notice').textContent = failed.length
      ? `Could not confirm Brickset ownership for ${failed.join(', ')}. These minifigs remain selected.`
      : `Marked ${completed.size} ${label} as owned.`;
  } catch (error) {
    $('#notice').textContent = error.message || `Could not update the selected ${noun}s.`;
  } finally {
    targets.forEach(item => pendingBricksetOwnership.delete(identity(item)));
    batchOwnershipBusy = false;
    updateWishlistSelectionCount();
  }
};
let editing = null;
let draftImage = '';
let lookupRequest;
let priceRequest;
let draftPriceInfo;
let draftThemeInfo;
const selectedThemes = new Set();
const sortFields = { id: 'ID', name: 'Name', price: 'Price' };
let sortField = 'id';
let sortDirection = 'asc';
const themeKey = theme => theme.trim().toLowerCase();
const wishlistTagValues = item => [item.group, ...(item.tags || [])].filter(Boolean);

function normalizeItem(item) {
  if (item.type !== 'minifigs') return item;
  const { status, ...minifig } = item;
  let group = minifig.group;
  if (/^priorit(?:y|ário)$/i.test(group)) group = '';
  const collectionState = ['owned', 'wishlist', 'none'].includes(minifig.collectionState) ? minifig.collectionState : 'wishlist';
  return { ...minifig, group, collectionState, priority: minifig.priority ?? status === 'priority' };
}

function node(tag, className = '', content = '') {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = content;
  return element;
}

function icon(name) {
  const symbol = node('span', 'material-symbols-rounded', name);
  symbol.setAttribute('aria-hidden', 'true');
  return symbol;
}

function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
  const dark = theme === 'dark';
  $('#theme .material-symbols-rounded').textContent = dark ? 'light_mode' : 'dark_mode';
  $('#theme').setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
}

function setView(view) {
  if (integration) return;
  $('#items').dataset.view = view;
  for (const button of root.querySelectorAll('.view-buttons button')) {
    button.setAttribute('aria-pressed', String(button.dataset.view === view));
  }
}

function saveWishlist(next, state) {
  localStorage.setItem(syncStorageKey, JSON.stringify({ ...state, items: next }));
  syncState = state;
  items = next;
}

function changeFor(item, value = item) {
  return { type: item.type, id: item.id, item: value, operation: crypto.randomUUID() };
}

function applyPending(remote, pending) {
  const next = new Map(remote.map(item => [identity(item), item]));
  for (const change of pending) {
    const key = identity(change);
    if (change.item) next.set(key, change.item);
    else next.delete(key);
  }
  return [...next.values()];
}

function persist(next) {
  if (!editingEnabled) return;
  const pending = [...syncState.pending];
  if (syncState.scope || syncRequest) {
    const before = new Map(items.map(item => [identity(item), item]));
    for (const item of next) {
      const key = identity(item);
      if (JSON.stringify(before.get(key)) !== JSON.stringify(item)) pending.push(changeFor(item));
      before.delete(key);
    }
    for (const item of before.values()) pending.push(changeFor(item, null));
  }
  saveWishlist(next, { ...syncState, pending });
  if (accountUser || syncState.scope) {
    clearTimeout(syncTimer);
    syncTimer = setTimeout(syncWishlist, 250);
  }
}

async function syncWishlist() {
  const user = accountUser;
  if (!user || syncRequest) return;
  if (integration && !accountApi.isWishlistOwner(user)) return loadSharedWishlist(user);
  if (!ownsCachedWishlist(user)) return;
  const pending = syncState.pending.slice(0, 1000);
  const legacy = syncState.scope ? [] : items.map(item => changeFor(item));
  const transfer = legacyTransfer;
  const sent = new Set(pending.map(change => change.operation));
  const request = {};
  syncRequest = request;
  let uploaded = false;
  try {
    const data = await accountApi.syncAccount(user, transfer ? {
      scope: transfer.scope || syncState.scope,
      pending: [...transfer.pending, ...pending],
      legacy: [...legacy, ...transfer.items.map(item => changeFor(normalizeItem(item)))]
    } : { scope: syncState.scope, pending, legacy });
    if (syncRequest !== request || accountUser !== user) return;
    const remaining = syncState.pending.filter(change => !sent.has(change.operation));
    saveWishlist(applyPending(data.items.map(normalizeItem), remaining), { scope: data.scope, pending: remaining });
    syncStatus.textContent = '';
    collectorLink.hidden = true;
    if (integration && !editingEnabled && legacyOpener) {
      legacyOpener.postMessage({ type: 'wishlist-legacy-ready' }, legacyOrigin);
    }
    setEditingEnabled(true);
    uploaded = true;
    render();
    if (transfer) {
      legacyTransfer = undefined;
      legacyOpener.postMessage({ type: 'wishlist-legacy-saved' }, legacyOrigin);
    }
  } catch (error) {
    if (syncRequest !== request || accountUser !== user) return;
    syncStatus.textContent = syncState.pending.length
      ? 'Wishlist couldn’t sync. Your edits are saved on this device and will be retried.'
      : error.message || 'Wishlist couldn’t load. It will retry automatically.';
    collectorLink.hidden = !['google_reconnect_required', 'spreadsheet_required'].includes(error.code);
    if (transfer) legacyOpener.postMessage({ type: 'wishlist-legacy-error', error: syncStatus.textContent }, legacyOrigin);
  } finally {
    if (syncRequest === request) {
      syncRequest = null;
      if (uploaded && (syncState.pending.length || legacyTransfer)) syncWishlist();
    }
  }
}

async function loadSharedWishlist(user) {
  const request = {};
  syncRequest = request;
  try {
    const shared = await accountApi.readSharedWishlist(user);
    if (syncRequest !== request) return;
    items = shared.map(normalizeItem);
    wishlistRole = 'viewer';
    integration.setAccess({ role: wishlistRole });
    render();
  } catch (error) {
    if (syncRequest !== request) return;
    items = [];
    wishlistRole = undefined;
    if (detail.open) detail.close();
    integration.setAccess({ message: error.message, signIn: true });
    render();
  } finally {
    if (syncRequest === request) syncRequest = null;
  }
}

function ownsCachedWishlist(user) {
  return !syncState.scope || !!user && syncState.scope.split(':')[0] === user.uid;
}

function accountChanged(user) {
  if (integration && accountUser === user && syncRequest) return;
  syncRequest = null;
  accountUser = user;
  if (integration) {
    const owner = accountApi.isWishlistOwner(user);
    const canUseCache = owner && ownsCachedWishlist(user);
    wishlistRole = owner ? 'owner' : undefined;
    items = [];
    if (canUseCache) {
      const cached = JSON.parse(localStorage.getItem(syncStorageKey) || 'null');
      items = (cached?.items || JSON.parse(localStorage.getItem(storageKey) || '[]')).map(normalizeItem);
    }
    setEditingEnabled(false);
    if (editor.open) editor.close();
    if (detail.open) detail.close();
    collectorLink.hidden = true;
    if (owner) {
      syncStatus.textContent = canUseCache
        ? 'Syncing your wishlist…'
        : 'The saved edits on this device are linked to a different Google account.';
      integration.setAccess({ role: wishlistRole });
    } else {
      syncStatus.textContent = '';
      integration.setAccess(user
        ? { message: 'Checking your access…' }
        : { message: 'Sign in by clicking in the button bellow', signIn: true });
      if (!invitationRequested) {
        invitationRequested = true;
        accountApi.invitationOwner().then(integration.setOwner).catch(() => { invitationRequested = false; });
      }
    }
    render();
    if (user && (!owner || canUseCache)) syncWishlist();
    return;
  }
  collectorLink.hidden = !!user;
  const allowed = ownsCachedWishlist(user);
  if (syncState.scope) items = allowed ? JSON.parse(localStorage.getItem(syncStorageKey)).items.map(normalizeItem) : [];
  setEditingEnabled(allowed && (!panel || !!user && !!syncState.scope));
  if (editor.open) editor.close();
  if (detail.open) detail.close();
  syncStatus.textContent = user && !allowed ? 'Sign in with the account that saved the wishlist on this device.'
    : user ? '' : 'Sign in to Collector to open your wishlist.';
  render();
  if (legacyOpener && allowed && user) legacyOpener.postMessage({ type: 'wishlist-legacy-ready' }, legacyOrigin);
  if (legacyOpener && !user) legacyOpener.postMessage({
    type: 'wishlist-legacy-error', error: 'Sign in to Collector, then try moving the saved edits again.'
  }, legacyOrigin);
  if (allowed && user) syncWishlist();
}
function canAddItem() {
  return editingEnabled && (!storageMode || Boolean(storageMode.scope && !storageMode.adding && !storageMode.savingBatch));
}

function setEditingEnabled(enabled) {
  editingEnabled = enabled;
  if (!integration || window.collectorCatalogue.source) $('#add').disabled = !canAddItem();
  updateWishlistSelectionCount();
}

if (legacyOpener) window.addEventListener('message', event => {
  const data = event.data;
  if (event.origin !== legacyOrigin || event.source !== legacyOpener || data?.type !== 'wishlist-legacy-edits'
    || !accountUser || (integration && wishlistRole !== 'owner')
    || typeof data.scope !== 'string' || !Array.isArray(data.pending) || !Array.isArray(data.items)) return;
  legacyTransfer = data;
  syncWishlist();
});

window.addEventListener('online', syncWishlist);
function refreshVisibleWishlist() {
  if (!document.hidden && !editor.open && !detail.open && (!panel?.hidden || syncState.pending.length)) syncWishlist();
}
document.addEventListener('visibilitychange', refreshVisibleWishlist);
setInterval(refreshVisibleWishlist, 60000);
if (panel) {
  window.addEventListener('collector-wishlist-route', () => {
    if (editor.open) editor.close();
    if (detail.open) detail.close();
    if (!panel.hidden) {
      switchSection();
      refreshVisibleWishlist();
    }
  });
  collectorLink.addEventListener('click', event => {
    event.preventDefault();
    document.getElementById('settingsToggle').click();
  });
}

function catalogueLink(item, className, useBrickLink = item.type === 'minifigs') {
  const link = node('a', className);
  const code = encodeURIComponent(item.id);
  const isSet = item.type === 'sets';
  const setNumber = item.id.includes('-') ? code : code + '-1';
  const brickLinkItem = isSet ? 'S=' + setNumber : 'M=' + code;
  link.href = useBrickLink ? 'https://www.bricklink.com/v2/catalog/catalogitem.page?' + brickLinkItem : 'https://brickset.com/sets/' + setNumber;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  const site = useBrickLink ? 'BrickLink' : 'Brickset';
  link.setAttribute('aria-label', 'Open ' + item.name + ' on ' + site);
  link.title = 'Open on ' + site;
  const overlay = link.classList.contains('bricklink-catalogue-link');
  const symbol = icon(overlay || className === 'detail-link' ? 'exit_to_app' : 'open_in_new');
  if (overlay && integration) symbol.classList.add('collection-preorder-jump-icon');
  link.append(symbol);
  return link;
}

function itemPhoto(item, expanded = false, img = node('img')) {
  const code = encodeURIComponent(item.id);
  const setNumber = item.id.includes('-') ? code : code + '-1';
  img.alt = expanded ? item.name : '';
  if (!expanded) img.loading = 'lazy';
  img.decoding = 'async';
  img.referrerPolicy = 'no-referrer';
  img.addEventListener('error', () => {
    img.src = asset('figure.svg');
    img.classList.add('fallback');
  }, { once: true });
  img.src = item.image?.startsWith('https://') ? item.image : item.type === 'sets'
    ? 'https://images.brickset.com/sets/images/' + setNumber + '.jpg'
    : 'https://img.bricklink.com/ItemImage/MN/0/' + code + '.png';
  return img;
}

function setDetailPhotoZoom(zoomed, control = detail.querySelector('.detail-photo-zoom[aria-pressed="true"]')) {
  if (!control) return;
  const isPart = control.classList.contains('part-photo-zoom');
  if (isPart) {
    (zoomed ? $('#detail-photo') : $('#part-photo .part-photo-frame')).prepend(control);
    detail.classList.toggle('part-photo-zoomed', zoomed);
  }
  detail.classList.toggle('photo-zoomed', zoomed);
  control.setAttribute('aria-pressed', String(zoomed));
  $('#close-detail').setAttribute('aria-label', zoomed ? 'Close photo zoom' : 'Close details');
  if (isPart) control.focus({ preventScroll: true });
}

function photoZoomControl(label, className) {
  const control = node('button', 'detail-photo-zoom ' + className);
  control.type = 'button';
  control.setAttribute('aria-label', label);
  control.setAttribute('aria-pressed', 'false');
  control.onclick = () => {
    if (control.getAttribute('aria-disabled') === 'true' || performance.now() < Number(control.dataset.suppressZoomUntil)) return;
    setDetailPhotoZoom(control.getAttribute('aria-pressed') !== 'true', control);
  };
  return control;
}

detail.addEventListener('cancel', event => {
  if (!detail.classList.contains('photo-zoomed')) return;
  event.preventDefault();
  setDetailPhotoZoom(false);
});

function detailFieldRows(entries) {
  return entries.filter(([, value]) => value !== '').map(([label, value, className = '']) => {
    const row = node('div', className);
    row.append(node('dt', '', label), node('dd', '', value));
    return row;
  });
}

function openDetail(item, minifigs = []) {
  const isSet = item.type === 'sets';
  const storageSet = isSet && item.fromStorage;
  detail.classList.toggle('storage-set-detail', storageSet);
  detail.classList.remove('photo-zoomed', 'part-photo-zoomed');
  $('#close-detail').setAttribute('aria-label', 'Close details');
  detail.classList.add('wishlist-minifig-detail');
  const title = $('#detail-title .detail-figure-title');
  title.textContent = item.name;
  title.title = item.name;
  const photo = itemPhoto(item, true);
  const pane = $('#detail-photo');
  pane.replaceChildren(photo, node('span', 'detail-id', item.id));
  if (!isSet) {
    const zoom = photoZoomControl('Zoom minifig photo', 'figure-photo-zoom');
    photo.addEventListener('error', () => {
      if (pane.contains(zoom) && detail.classList.contains('photo-zoomed') && !detail.classList.contains('part-photo-zoomed')) {
        setDetailPhotoZoom(false);
      }
      zoom.setAttribute('aria-disabled', 'true');
    }, { once: true });
    photo.replaceWith(zoom);
    zoom.append(photo);
    addDetailNavigation(item, minifigs);
    addDetailSwipe(zoom, photo, item, minifigs);
  }
  const price = item.price == null ? '' : formatPrice(item.price);
  const averagePrice = item.averageBrickLinkPrice;
  const setFields = storageSet ? [
    item.price == null && averagePrice != null
      ? ['Price BL AVG', formatPrice(averagePrice), 'storage-set-price']
      : ['Price RRP', price, 'storage-set-price'],
    ['Location', item.location || '', 'storage-set-location'],
    ['Notes', item.notes || '', 'detail-field-notes']
  ] : isSet ? [['Price', price]] : [];
  const fields = item.fromStorage && !isSet ? [
    ['Theme', item.group],
    ['Unit price', price],
    ['Quantity', item.quantity],
    ['Location', item.location || '']
  ] : [['Theme', item.group]];
  $('#detail-fields').replaceChildren(...detailFieldRows(fields));
  const setDetails = $('#detail-storage-fields');
  const setDetailRows = detailFieldRows(setFields);
  setDetails.replaceChildren(...setDetailRows);
  setDetails.hidden = !setDetailRows.length;
  const notes = $('#detail-notes');
  const actions = detail.querySelector('.detail-actions');
  (isSet && !storageSet ? setDetails : actions).after(notes);
  notes.hidden = storageSet || !item.notes;
  notes.textContent = item.notes;
  const tags = $('#detail-wishlist-tags');
  tags.replaceChildren(...(item.tags || []).map(tag => node('li', '', tag)));
  tags.hidden = !item.tags?.length;
  const link = catalogueLink(item, 'detail-link', true);
  link.append(storageSet ? 'Open on BrickLink' : 'Open in BrickLink');
  $('#detail-catalogue').replaceChildren(link);
  prepareDetailParts(item);
  $('#edit-detail').onclick = () => {
    const edit = () => {
      detail.close();
      openEditor(item, item.type, { returnToDetail: saved => openDetail(saved, minifigs.map(entry => entry === item ? saved : entry)) });
    };
    transitionWishlistEdit(detail, '.detail-copy', editor, 'form', edit);
  };
  $('#edit-detail').hidden = !editingEnabled || (item.fromStorage && !storageSet);
  if (!detail.open) detail.showModal();
  detail.querySelector('.detail-copy').scrollTop = 0;
}

async function transitionWishlistEdit(from, fromPanel, to, toPanel, renderNext, reverse = false) {
  const current = from.querySelector(fromPanel);
  if (!current?.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    renderNext();
    return;
  }
  if (current.getAnimations().some(animation => animation.id === 'wishlist-edit-exit')) return;
  const exit = current.animate([{ opacity: 1, transform: 'translateX(0)' }, {
    opacity: 0, transform: `translateX(${reverse ? 8 : -6}px)`
  }], { duration: 90, easing: 'ease-in', fill: 'forwards' });
  exit.id = 'wishlist-edit-exit';
  try { await exit.finished; } catch { return; }
  exit.cancel();
  if (!from.open) return;
  renderNext();
  to.querySelector(toPanel).animate([{ opacity: 0, transform: `translateX(${reverse ? -8 : 8}px)` }, {
    opacity: 1, transform: 'translateX(0)'
  }], { duration: 150, easing: 'cubic-bezier(.2,.8,.2,1)' });
}

function addDetailNavigation(item, minifigs) {
  const index = minifigs.indexOf(item);
  const pane = $('#detail-photo');
  const photo = pane.querySelector('img');
  let navigating = false;
  for (const direction of [-1, 1]) {
    const target = minifigs[index + direction];
    if (!target) continue;
    const previous = direction < 0;
    const button = node('button', `part-arrow detail-minifig-arrow ${previous ? 'previous' : 'next'}`);
    button.type = 'button';
    button.setAttribute('aria-label', `${previous ? 'Previous' : 'Next'} minifig: ${target.name}`);
    const points = previous ? '15 4 7 12 15 20' : '9 4 17 12 9 20';
    button.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><polyline points="${points}"/></svg>`;
    button.onclick = async () => {
      if (navigating) return;
      navigating = true;
      const animate = !matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (animate) {
        await photo.animate([{ opacity: 1 }, { opacity: 0, transform: `translateX(${-72 * direction}%)` }], {
          duration: 190, easing: 'ease-out', fill: 'forwards'
        }).finished;
      }
      if (!detail.open || !pane.contains(photo)) return;
      const hadFocus = button.matches(':focus');
      openDetail(target, minifigs);
      if (hadFocus) (pane.querySelector(`.${previous ? 'previous' : 'next'}`) || pane.querySelector('button'))?.focus();
      if (animate) pane.querySelector('img').animate([{ opacity: 0, transform: 'scale(.96)' }, { opacity: 1, transform: 'scale(1)' }], {
        duration: 230, easing: 'ease'
      });
    };
    pane.append(button);
  }
}

function addDetailSwipe(zoom, photo, item, minifigs) {
  const index = minifigs.indexOf(item);
  if (index < 0) return;
  const mobile = matchMedia('(max-width: 600px)');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const pointers = new Set();
  let start, tracking = false, navigating = false;

  function showPosition(x, opacity) {
    photo.style.transform = `translate3d(${x}px, 0, 0)`;
    photo.style.opacity = String(opacity);
  }

  async function settleSwipe(target, direction) {
    navigating = true;
    if (!reducedMotion.matches) {
      const width = zoom.clientWidth;
      const animation = photo.animate([
        { transform: photo.style.transform || 'none', opacity: photo.style.opacity || 1 },
        { transform: `translate3d(${target ? direction * width * .72 : 0}px, 0, 0)`, opacity: target ? 0 : 1 }
      ], { duration: 190, easing: 'ease-out', fill: 'forwards' });
      await animation.finished;
      animation.cancel();
    }
    photo.style.removeProperty('transform');
    photo.style.removeProperty('opacity');
    navigating = false;
    if (!target || !detail.open || !detail.contains(zoom) || detail.classList.contains('photo-zoomed')) return;
    openDetail(target, minifigs);
    if (!reducedMotion.matches) {
      $('#detail-photo img').animate(
        [{ opacity: 0, transform: 'scale(.96)' }, { opacity: 1, transform: 'scale(1)' }],
        { duration: 230, easing: 'ease' }
      );
    }
  }

  zoom.addEventListener('pointerdown', event => {
    if (!mobile.matches || event.pointerType === 'mouse' || navigating || detail.classList.contains('photo-zoomed')) return;
    pointers.add(event.pointerId);
    if (pointers.size > 1) {
      start = undefined;
      zoom.dataset.suppressZoomUntil = String(performance.now() + 600);
      if (tracking) settleSwipe();
      tracking = false;
      return;
    }
    delete zoom.dataset.suppressZoomUntil;
    start = { x: event.clientX, y: event.clientY, time: performance.now() };
    tracking = false;
  });
  zoom.addEventListener('pointermove', event => {
    if (!start || !pointers.has(event.pointerId) || navigating) return;
    const dx = event.clientX - start.x, dy = event.clientY - start.y;
    if (!tracking && Math.abs(dx) > 8) tracking = Math.abs(dx) > Math.abs(dy) * 1.15;
    if (!tracking || reducedMotion.matches) return;
    const x = minifigs[index + (dx < 0 ? 1 : -1)] ? dx : dx * .18;
    showPosition(x, 1 - Math.min(.68, Math.abs(x) / Math.max(1, zoom.clientWidth) * .78));
  });
  zoom.addEventListener('pointerup', event => {
    if (!pointers.delete(event.pointerId) || !start || navigating) return;
    const dx = event.clientX - start.x, dy = event.clientY - start.y;
    const direction = dx < 0 ? -1 : 1;
    const qualifies = performance.now() - start.time <= 700
      && Math.abs(dx) >= Math.max(56, zoom.clientWidth * .12) && Math.abs(dx) > Math.abs(dy) * 1.35;
    start = undefined;
    if (!tracking && !qualifies) return;
    tracking = false;
    zoom.dataset.suppressZoomUntil = String(performance.now() + 600);
    settleSwipe(qualifies ? minifigs[index - direction] : undefined, direction);
  });
  zoom.addEventListener('pointercancel', event => {
    if (!pointers.delete(event.pointerId)) return;
    start = undefined;
    if (tracking && !navigating) settleSwipe();
    tracking = false;
  });
}

function prepareDetailParts(item) {
  partsRequest?.abort();
  const toggle = $('#toggle-parts');
  const section = $('#minifig-parts');
  const details = $('#minifig-details');
  const figureTitle = $('#detail-title .detail-figure-title');
  const partsTitle = $('#parts-title');
  const copy = section.parentElement;
  const status = $('#parts-status');
  const photo = $('#part-photo');
  const previous = $('#previous-part');
  const next = $('#next-part');
  const close = $('#close-parts');
  toggle.hidden = item.type !== 'minifigs';
  toggle.setAttribute('aria-expanded', 'false');
  section.hidden = partsTitle.hidden = close.hidden = true;
  details.hidden = figureTitle.hidden = false;
  photo.replaceChildren();
  if (toggle.hidden) return;

  let parts;
  let index = 0;
  let detailsScroll = 0;
  let leavingFrame;
  function showStatus(message) {
    status.textContent = message;
    status.hidden = !message;
  }
  function showPart(animate = false) {
    const focused = section.getRootNode().activeElement;
    const showKeyboardFocus = focused?.matches(':focus-visible');
    previous.disabled = index === 0;
    next.disabled = index >= parts.length - 1;
    if (showKeyboardFocus && focused === previous && previous.disabled) next.focus({ preventScroll: true });
    if (showKeyboardFocus && focused === next && next.disabled) previous.focus({ preventScroll: true });
    photo.replaceChildren();
    if (!parts.length) {
      showStatus('BrickLink has no parts listed for this minifig.');
      return;
    }
    showStatus('');
    const part = parts[index];
    const frame = node('div', 'part-photo-frame');
    const zoom = photoZoomControl('Zoom part photo', 'part-photo-zoom');
    const image = node('img');
    image.alt = decodeBrickLinkName(part.name || part.id);
    image.referrerPolicy = 'no-referrer';
    const fullSize = part.image.replace(/^https:\/\/img\.bricklink\.com\/ItemImage\/PT\/(.+)\.t1\.png$/, 'https://img.bricklink.com/ItemImage/PN/$1.png');
    if (animate) {
      frame.style.opacity = '0';
      image.addEventListener('load', () => {
        if (!photo.contains(frame) || section.hidden || !detail.open) return;
        frame.animate([{ opacity: 0, transform: 'scale(.96)' }, { opacity: 1, transform: 'scale(1)' }], {
          duration: 230, easing: 'ease'
        });
        frame.style.removeProperty('opacity');
      }, { once: true });
    }
    image.addEventListener('error', () => {
      if (!detail.contains(image)) return;
      if (image.getAttribute('src') !== part.image) image.src = part.image;
      else {
        if (detail.classList.contains('part-photo-zoomed')) setDetailPhotoZoom(false);
        zoom.remove();
        showStatus('Photo unavailable for this part.');
      }
    });
    image.src = fullSize;
    zoom.append(image);
    frame.append(zoom);
    if (part.colorName) {
      const badge = node('span', 'part-color-badge');
      badge.append(icon('palette'), node('span', '', part.colorName));
      frame.append(badge);
    }
    photo.append(frame);
  }
  async function movePart(direction) {
    const target = index + direction;
    const frame = photo.firstElementChild;
    if (!parts?.[target] || detail.classList.contains('photo-zoomed') || (frame && frame === leavingFrame)) return;
    if (!frame || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      index = target;
      showPart();
      return;
    }
    leavingFrame = frame;
    frame.querySelector('.part-photo-zoom')?.setAttribute('aria-disabled', 'true');
    const outgoing = frame.animate([
      { opacity: 1, transform: 'translateX(0)' },
      { opacity: 0, transform: `translateX(${-72 * direction}%)` }
    ], { duration: 190, easing: 'ease-out', fill: 'forwards' });
    await outgoing.finished;
    if (leavingFrame === frame) leavingFrame = null;
    if (!photo.contains(frame) || section.hidden || !detail.open) return;
    index = target;
    showPart(true);
  }
  function activatePartArrow(event, direction) {
    if (event && (event.pointerType || event.detail > 0)) event.currentTarget.blur();
    return movePart(direction);
  }
  previous.onclick = event => activatePartArrow(event, -1);
  next.onclick = event => activatePartArrow(event, 1);
  let partSwipeStart;
  photo.onpointerdown = event => {
    if (event.pointerType === 'mouse') return;
    const zoom = photo.querySelector('.part-photo-zoom');
    if (zoom && event.isPrimary && !leavingFrame) delete zoom.dataset.suppressZoomUntil;
    partSwipeStart = event.isPrimary && !leavingFrame
      ? { id: event.pointerId, x: event.clientX, y: event.clientY, time: performance.now() }
      : undefined;
  };
  photo.onpointerup = event => {
    if (partSwipeStart?.id !== event.pointerId) return;
    const { x, y, time } = partSwipeStart;
    partSwipeStart = undefined;
    if (section.hidden || !detail.open || performance.now() - time > 700) return;
    const dx = event.clientX - x, dy = event.clientY - y;
    if (Math.abs(dx) >= Math.max(56, photo.clientWidth * .12) && Math.abs(dx) > Math.abs(dy) * 1.35) {
      const zoom = photo.querySelector('.part-photo-zoom');
      if (zoom) zoom.dataset.suppressZoomUntil = String(performance.now() + 600);
      movePart(dx < 0 ? 1 : -1);
    }
  };
  photo.onpointercancel = () => { partSwipeStart = undefined; };
  detail.onkeydown = event => {
    if (section.hidden) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      if (detail.classList.contains('photo-zoomed')) setDetailPhotoZoom(false);
      else close.click();
      return;
    }
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    (event.key === 'ArrowLeft' ? previous : next).click();
  };
  close.onclick = () => {
    partSwipeStart = undefined;
    partsRequest?.abort();
    section.hidden = partsTitle.hidden = close.hidden = true;
    details.hidden = figureTitle.hidden = false;
    toggle.setAttribute('aria-expanded', 'false');
    toggle.focus({ preventScroll: true });
    copy.scrollTop = detailsScroll;
  };
  toggle.onclick = async () => {
    detailsScroll = copy.scrollTop;
    details.hidden = figureTitle.hidden = true;
    section.hidden = partsTitle.hidden = close.hidden = false;
    toggle.setAttribute('aria-expanded', 'true');
    close.focus({ preventScroll: true });
    copy.scrollTop = 0;
    index = 0;
    if (parts) { showPart(); return; }
    previous.disabled = next.disabled = true;
    const request = new AbortController();
    partsRequest = request;
    showStatus('Loading parts…');
    try {
      let inventory;
      if (!hasLocalCatalogue) {
        if (!accountApi || !accountUser) throw Error('Sign in to Collector to view parts.');
        inventory = await accountApi.lookupBrickLinkParts(accountUser, item.id, request.signal);
      } else {
        const response = await fetch('./api/minifig-parts?' + new URLSearchParams({ id: item.id }), { signal: request.signal });
        inventory = await response.json();
        if (!response.ok) throw Error(inventory.error);
      }
      if (request.signal.aborted) return;
      if (!Array.isArray(inventory)) throw Error('BrickLink parts are unavailable.');
      parts = inventory;
      showPart();
    } catch (error) {
      if (!request.signal.aborted) showStatus(error.message || 'BrickLink parts are unavailable.');
    }
  };
}

const pendingBricksetOwnership = new Set();

async function confirmWishlistOwnership(item, owner) {
  const name = `${item.name} (${item.id})`;
  if (item.type === 'minifigs' && integration && wishlistRole === 'owner' && owner) {
    const { ownedLoose, ownedTotal } = await accountApi.readBricksetMinifigOwnership(owner, item.id);
    if (accountUser !== owner || !editingEnabled || !window.collectorCatalogue.source) return;
    const message = ownedTotal
      ? `Mark ${name} as owned and move it to Storage? Brickset already shows ${ownedTotal} owned (${ownedLoose} loose). You can also add another loose copy to Brickset.`
      : `Mark ${name} as owned and move it to Storage? You can also add one owned loose copy to Brickset.`;
    const confirmed = await askConfirmation(
      message,
      ownedTotal ? 'Move and add another copy' : 'Move and add to Brickset',
      'Move to Storage only'
    );
    if (!confirmed || accountUser !== owner || !editingEnabled || !window.collectorCatalogue.source) return;
    if (confirmed === true) {
      await accountApi.markMinifigOwnedInBrickset(owner, item.id, ownedLoose);
      window.collectorInvalidateBricksetSnapshot?.();
      return { bricksetUpdated: true };
    }
    return { bricksetUpdated: false };
  }
  const message = node('p', '', `Mark ${name} as owned and move it to Storage?`);
  if (await confirmWishlistBatch('Mark as owned', 'Mark as owned', [message])) return { bricksetUpdated: false };
}

function cardStatusAction(item, state, symbol, label) {
  const button = window.collectorCatalogue.statusButton(integration ? (state === 'owned' ? 'own' : 'wish') : 'card-action collection-action', symbol);
  const isSet = item.type === 'sets';
  const active = isSet ? item.status === 'acquired' : item.collectionState === state;
  button.disabled = !editingEnabled;
  button.dataset.state = state;
  button.title = label;
  button.setAttribute('aria-label', label + ' for ' + item.name);
  button.setAttribute('aria-pressed', String(active));
  button.classList.toggle('selected', active);
  button.addEventListener('click', async () => {
    if (!editingEnabled || pendingBricksetOwnership.has(identity(item))) return;
    let current = item;
    let bricksetUpdated = false;
    if (state === 'owned' && !active) {
      const owner = accountUser;
      pendingBricksetOwnership.add(identity(item));
      button.disabled = true;
      try {
        const result = await confirmWishlistOwnership(item, owner);
        if (!result || accountUser !== owner || !editingEnabled || storageMode || (integration && !window.collectorCatalogue.source)) return;
        bricksetUpdated = result.bricksetUpdated;
        current = items.find(entry => entry.type === item.type && entry.id === item.id);
        if (!current) return;
      } catch (error) {
        $('#notice').textContent = error.message || 'Could not mark this item as owned.';
        return;
      } finally {
        pendingBricksetOwnership.delete(identity(item));
        button.disabled = false;
      }
    }
    const updated = isSet
      ? { ...current, status: active ? 'wanted' : 'acquired' }
      : { ...current, collectionState: active ? 'none' : state };
    try {
      persist(items.map(entry => entry === current ? updated : entry));
    } catch {
      $('#notice').textContent = bricksetUpdated
        ? 'Brickset confirmed ownership, but your browser could not save the Wishlist. Try again.'
        : 'Your browser could not save the wishlist.';
      return;
    }
    const keyboardFocus = button.matches(':focus-visible');
    render();
    if (keyboardFocus) {
      const cardSelector = isSet ? 'data-set-id' : 'data-minifig-id';
      $('#items').querySelector('[' + cardSelector + '="' + CSS.escape(item.id) + '"] [data-state="' + state + '"]')?.focus();
    }
  });
  return button;
}

function card(item, minifigs) {
  const isMinifig = item.type === 'minifigs';
  const setBadge = item.status === 'wanted' ? '' : statuses[item.status] || '';
  const { card: result, title, description, image, actions } = window.collectorCatalogue.createCard({
    name: item.name, metadata: item.group ? item.id + ' · ' + item.group : item.id,
    badge: isMinifig ? (item.priority ? 'Priority' : '') : setBadge,
    open: () => openDetail(item, minifigs)
  });
  result.dataset.itemType = item.type;
  const key = selectionKey(item);
  const updateSelection = window.collectorCatalogue.selectionButton(result, item.name, toggleSelection);
  window.collectorCatalogue.installMobileCardLongPress(result, toggleSelection);
  updateSelection(selectedWishlistCards.has(key));
  function toggleSelection() {
    const refresh = selectionView !== 'filters';
    if (selectedWishlistCards.has(key)) selectedWishlistCards.delete(key);
    else selectedWishlistCards.add(key);
    updateSelection(selectedWishlistCards.has(key));
    updateWishlistSelectionCount();
    if (refresh) render();
  }
  title.title = item.name;
  if (!integration) description.className = 'card-meta';
  description.title = description.textContent;
  title.after(description);
  result.querySelector('.placeholder').hidden = true;
  result.querySelector('.condition-list').hidden = true;
  itemPhoto(item, false, image);
  const overlayClass = integration ? 'collection-preorder-jump bricklink-catalogue-link' : 'bricklink-catalogue-link';
  const link = catalogueLink(item, isMinifig ? overlayClass : 'card-action set-list-action');
  if (isMinifig) {
    link.title = 'Open ' + item.id + ' on BrickLink';
    link.setAttribute('aria-label', link.title);
  }
  const quantity = result.querySelector('.price');
  if (!integration) quantity.className = 'card-meta';
  quantity.textContent = item.quantity > 1 ? 'Qty ' + item.quantity : '';
  actions.classList.add('card-actions');
  if (isMinifig) {
    result.dataset.minifigId = item.id;
    if ((editingEnabled || wishlistRole === 'owner') && !item.fromStorage) {
      actions.append(cardStatusAction(item, 'owned', 'check', 'Owned'),
        cardStatusAction(item, 'wishlist', item.collectionState === 'wishlist' ? 'favorite' : 'heart_plus', 'Wishlist'));
    }
    result.append(link);
  } else {
    result.dataset.setId = item.id;
    const edit = node('button', 'card-action set-list-action');
    edit.type = 'button';
    edit.title = 'Edit item';
    edit.append(icon('edit'));
    edit.setAttribute('aria-label', 'Edit ' + item.name);
    edit.addEventListener('click', () => openEditor(item));
    if (editingEnabled && !item.fromStorage) {
      const owned = cardStatusAction(item, 'owned', 'check', item.status === 'acquired' ? 'Owned' : 'Mark as owned');
      owned.classList.add('set-grid-action');
      actions.append(owned, edit);
    }
    actions.append(link);
    result.append(catalogueLink(item, overlayClass + ' set-grid-action', true));
  }
  return result;
}

function selectedTypes() {
  const checked = typeFilters.filter(input => input.checked).map(input => input.value);
  return checked.length ? checked : typeFilters.map(input => input.value);
}

function isPriority(item) {
  return item.type === 'minifigs' ? Boolean(item.priority) : item.status === 'priority';
}

function changeResultsPage(direction, scroll = true) {
  resultsPage += direction;
  render();
  if (!scroll) return;
  const first = $('#items').querySelector('.image-button');
  first?.focus({ preventScroll: true });
  $('#items').scrollIntoView({ block: 'start' });
}

function pageResults(visible, key) {
  const { pageSize, renderPagination } = window.collectorCatalogue;
  key = JSON.stringify([key, pageSize]);
  if (key !== resultsKey) {
    resultsKey = key;
    resultsPage = 0;
  }
  const pages = Math.ceil(visible.length / pageSize);
  resultsPage = Math.max(0, Math.min(resultsPage, pages - 1));
  const start = resultsPage * pageSize;
  const pageIndicator = integration ? document.getElementById('cataloguePageIndicator') : $('#cataloguePageIndicator');
  renderPagination(pager, resultsPage, pages, changeResultsPage);
  renderPagination(pageIndicator, resultsPage, pages, step => changeResultsPage(step, false));
  return visible.slice(start, start + pageSize);
}

function render() {
  if (integration && !window.collectorCatalogue.source) return;
  const forSale = Boolean(storageMode && $('#for-sale-filter').checked);
  const explicitTypes = typeFilters.some(input => input.checked);
  const types = forSale && !explicitTypes ? ['sets'] : selectedTypes();
  const catalogue = storageMode?.items ?? items;
  const all = catalogue.filter(item => {
    if (item.type === 'sets' && storageMode) {
      if (themeKey(item.status || '') === 'for sale') return forSale;
      if (forSale && !explicitTypes) return false;
    }
    return types.includes(item.type);
  });
  const addLabel = types.length > 1 ? 'Add item' : types[0] === 'sets' ? 'Add set' : 'Add minifig';
  $('#add').setAttribute('aria-label', addLabel);
  $('#add').title = addLabel;
  $('#add').disabled = !canAddItem();
  renderThemes(all);
  if (integration) renderStorageTags(all);
  const query = $('#search').value.trim().toLowerCase();
  const priorityOnly = !storageMode && $('#priority-filter').checked;
  const storageFilters = storageMode?.tagFilters ?? [];
  let visible = all.filter(item => (!selectedThemes.size || wishlistTagValues(item).some(tag => selectedThemes.has(themeKey(tag))))
    && (!priorityOnly || isPriority(item))
    && storageFilters.every(({ field, selected }) => !selected.size || selected.has(themeKey(item[field] || '')))
    && [item.id, item.name, item.group, item.notes, item.location, ...(item.tags || [])].some(value => (value || '').toLowerCase().includes(query)));
  if (selectionView !== 'filters' && selectedWishlistCards.size) {
    const selected = selectedWishlistItems();
    if (selectionView === 'only') visible = selected;
    else {
      const matches = new Set(visible);
      visible.push(...selected.filter(item => !matches.has(item)));
    }
  }
  const sorters = {
    id: (a, b) => a.id.localeCompare(b.id, undefined, { numeric: true }),
    name: (a, b) => a.name.localeCompare(b.name),
    price: (a, b) => a.price - b.price
  };
  const direction = sortDirection === 'asc' ? 1 : -1;
  const grouped = types.includes('minifigs') && (types.includes('sets') || forSale);
  visible.sort((a, b) => {
    if (grouped && a.type !== b.type) return a.type === 'minifigs' ? -1 : 1;
    const priorityDifference = Number(b.type === 'minifigs' && isPriority(b))
      - Number(a.type === 'minifigs' && isPriority(a));
    if (priorityDifference) return priorityDifference;
    if (sortField === 'price' && (a.price === null || b.price === null)) {
      return Number(a.price === null) - Number(b.price === null);
    }
    return direction * sorters[sortField](a, b);
  });
  const total = selectionView === 'filters' ? all.length : catalogue.length;
  const count = visible.length === total ? String(total) : visible.length + ' of ' + total;
  $('#summary').textContent = count + (total === 1 ? ' item' : ' items');
  if (storageMode?.status) $('#summary').textContent += ' · ' + storageMode.status;
  pagedResults = visible;
  if (selectedWishlistCards.size) updateWishlistSelectionCount();
  detailMinifigs = visible.filter(item => item.type === 'minifigs');
  const selectedStorageTags = storageFilters.map(({ selected }) => [...selected].sort());
  const key = JSON.stringify([Boolean(storageMode), selectionView, types, query, priorityOnly, forSale, [...selectedThemes].sort(), selectedStorageTags, sortField, sortDirection]);
  $('#items').replaceChildren(...pageResults(visible, key).map(item => card(item, detailMinifigs)));
  $('#empty').hidden = visible.length !== 0;
  const emptyTitle = all.length ? 'No items match these filters.' : storageMode ? 'No Storage items to display' : 'Wishlist is empty';
  if (integration) {
    $('#empty h2').textContent = emptyTitle;
    const addHint = storageMode ? 'Add an item to Storage.' : 'Add an item to your wishlist.';
    $('#empty p').textContent = all.length ? 'Try a different search or clear the active filters.' : canAddItem() ? addHint : '';
    $('#resetEmpty').hidden = !all.length;
    const reconnect = document.getElementById('reconnectGoogleAccess');
    if (reconnect) reconnect.hidden = true;
    const active = typeFilters.filter(input => input.checked).length + selectedThemes.size + Number(priorityOnly) + Number(forSale)
      + storageFilters.reduce((count, { selected }) => count + selected.size, 0);
    document.getElementById('filterCount').textContent = active ? '(' + active + ')' : '';
    document.getElementById('clearFilters').hidden = !active;
  } else $('#empty').textContent = all.length ? emptyTitle : 'Add an item to your wishlist.';
}

function renderThemes(itemsInSection) {
  const byKey = new Map();
  for (const item of itemsInSection) {
    const key = themeKey(item.group);
    if (key && (!byKey.has(key) || item.themeInfo?.source === 'bricklink')) byKey.set(key, item.group.trim());
    for (const tag of item.tags || []) {
      const tagKey = themeKey(tag);
      if (tagKey && !byKey.has(tagKey)) byKey.set(tagKey, tag.trim());
    }
  }
  for (const key of selectedThemes) {
    if (!byKey.has(key)) selectedThemes.delete(key);
  }
  const themes = [...byKey].sort((a, b) => a[1].localeCompare(b[1]));
  const list = $('#theme-tags');
  const signature = JSON.stringify(themes);
  if (list.dataset.themes !== signature) {
    list.replaceChildren(...themes.map(([key, title]) => {
      const label = node('label', integration ? '' : 'theme-tag');
      const input = node('input');
      input.type = 'checkbox';
      input.dataset.key = key;
      label.append(input, title);
      label.addEventListener('click', event => {
        if (storageMode || (!event.ctrlKey && !event.metaKey)) return;
        event.preventDefault();
        for (const item of items) {
          if (item.type === 'minifigs' && wishlistTagValues(item).some(tag => themeKey(tag) === key)) {
            selectedWishlistCards.add(selectionKey(item));
          }
        }
        updateWishlistSelectionCount();
        render();
      });
      input.addEventListener('change', () => {
        if (selectedThemes.has(key)) selectedThemes.delete(key);
        else selectedThemes.add(key);
        render();
      });
      return label;
    }));
    list.dataset.themes = signature;
  }
  for (const input of list.querySelectorAll('input')) input.checked = selectedThemes.has(input.dataset.key);
  $('#theme-filters').hidden = !themes.length;
}

function storageTagValues(catalogue, field) {
  const values = new Map();
  for (const item of catalogue) {
    if ((field === 'status' && item.type !== 'sets') || !item[field]?.trim()) continue;
    const value = item[field].trim();
    values.set(themeKey(value), field === 'status' ? statuses[value] || value : value);
  }
  return values;
}

function renderStorageTags(catalogue) {
  const themeList = $('#theme-tags');
  const section = $('#theme-filters');
  let groups = section.querySelector('.storage-tag-groups');
  if (!storageMode || !catalogue.length) {
    groups?.remove();
    return;
  }
  if (!groups) {
    groups = node('div', 'storage-tag-groups');
    themeList.after(groups);
  }
  for (const { field, title, selected } of storageMode.tagFilters) {
    let group = groups.querySelector('[data-storage-field="' + field + '"]');
    const values = storageTagValues(catalogue, field);
    for (const key of selected) if (!values.has(key)) selected.delete(key);
    if (!values.size) {
      group?.remove();
      continue;
    }
    if (!group) {
      group = node('div', 'storage-tag-group');
      group.dataset.storageField = field;
      const tags = node('div', 'tag-filters');
      tags.setAttribute('role', 'group');
      tags.setAttribute('aria-label', title);
      group.append(node('h3', '', title), tags);
      groups.append(group);
    }
    const tags = group.lastElementChild;
    const entries = [...values].sort((a, b) => a[1].localeCompare(b[1]));
    const signature = JSON.stringify(entries);
    if (tags.dataset.options !== signature) {
      tags.dataset.options = signature;
      tags.replaceChildren(...entries.map(([key, title]) => {
        const label = node('label');
        const input = node('input');
        input.type = 'checkbox';
        input.dataset.key = key;
        input.onchange = () => {
          if (input.checked) selected.add(key);
          else selected.delete(key);
          render();
        };
        label.append(input, title);
        return label;
      }));
    }
    for (const input of tags.querySelectorAll('input')) input.checked = selected.has(input.dataset.key);
  }
  if (groups.children.length) section.hidden = false;
}

function switchSection() {
  if (integration && !window.collectorCatalogue.source) return;
  if (!integration) closeSortMenu();
  resultsPage = 0;
  const type = location.hash === '#sets' ? 'sets' : 'minifigs';
  for (const input of typeFilters) input.checked = input.value === type;
  $('#search').value = '';
  selectedThemes.clear();
  $('#priority-filter').checked = false;
  render();
}

function field(name) { return form.elements.namedItem(name); }

const locationPicker = $('#storage-locations');
const locationInput = field('location');
function showStorageLocations(input = locationInput) {
  if (!storageMode || !(input === locationInput ? editor.open : wishlistBatchDialog.open) || locationPicker.open) return;
  const locations = [...storageTagValues(storageMode.items, 'location').values()].sort((a, b) => a.localeCompare(b));
  const options = locationPicker.querySelector('.theme-tags');
  options.replaceChildren(...locations.map(location => {
    const button = node('button', 'theme-tag', location);
    button.type = 'button';
    button.onclick = () => {
      input.value = location;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      locationPicker.close();
      input.focus({ preventScroll: true });
    };
    return button;
  }));
  if (!locations.length) options.append(node('p', '', 'No locations saved yet.'));
  locationPicker.showModal();
}

function bindLocationPicker(input) {
  let lastLocationTap = 0;
  input.addEventListener('dblclick', event => {
    event.preventDefault();
    showStorageLocations(input);
  });
  input.addEventListener('pointerup', event => {
    if (event.pointerType !== 'touch') return;
    const now = Date.now();
    if (now - lastLocationTap < 350) {
      event.preventDefault();
      setTimeout(() => showStorageLocations(input), 0);
    }
    lastLocationTap = now;
  });
}
bindLocationPicker(locationInput);
$('#show-locations').addEventListener('click', () => showStorageLocations());
$('#close-locations').addEventListener('click', () => locationPicker.close());
locationPicker.addEventListener('click', event => {
  if (event.target === locationPicker) locationPicker.close();
});

function setEditorNamePrefix(id = '') {
  const prefix = $('#editor-name-prefix');
  prefix.hidden = !id;
  prefix.textContent = id ? id + ' -' : '';
}

function showImportReview(visible, code = '') {
  editor.classList.toggle('bricklink-review-dialog', visible);
  setEditorNamePrefix(code);
}

let returnFromItemEdit;
let initialItemEdit;
let savingStorageSet;
const editFooterCancel = $('#edit-footer-cancel');
const editScrapped = $('#edit-scrapped');
const removeItemButton = $('#remove');
const editorSubmit = form.querySelector('[type="submit"]');

function itemEditState() {
  return JSON.stringify([[...new FormData(form)], draftPriceInfo]);
}

function updateItemEditFooter() {
  if (!editor.classList.contains('minifig-edit-dialog')) return;
  const dirty = itemEditState() !== initialItemEdit;
  form.classList.toggle('is-dirty', dirty);
  editorSubmit.disabled = !dirty || Boolean(savingStorageSet && savingStorageSet === editing);
  editFooterCancel.textContent = dirty ? 'Cancel' : 'Close';
}

function finishItemEdit(item) {
  editorSubmit.disabled = true;
  transitionWishlistEdit(editor, 'form', detail, '.detail-copy', () => {
    editor.close();
    returnFromItemEdit?.(item);
  }, true);
}
async function changeStorageSet(item, after) {
  const session = storageMode;
  if (!session || session.savingBatch || savingStorageSet === item) return;
  const deleting = after === null;
  savingStorageSet = item;
  editorSubmit.disabled = removeItemButton.disabled = true;
  feedback.textContent = deleting ? 'Deleting…' : 'Saving…';
  const before = { ...item, price: item.price ?? null, location: item.location || '', notes: item.notes || '' };
  try {
    const saved = await accountApi.syncAccount(accountUser, {
      storage: true, scope: session.scope, pending: [], legacy: [], storageSetEdit: { id: item.id, before, after }
    });
    if (!saved.storageSetUpdated || (deleting && !saved.storageSetDeleted)) {
      throw Error('Storage changes are temporarily unavailable.');
    }
    if (storageMode !== session) return;
    session.items = saved.items;
    if (deleting) clearWishlistSelection();
    render();
    if (editor.open && editing === item) {
      if (deleting) editor.close();
      else finishItemEdit({ ...item, ...after });
    }
  } catch (error) {
    if (editor.open && editing === item) {
      feedback.textContent = error.message || (deleting ? 'The Storage set could not be deleted.' : 'The Storage set could not be saved.');
    }
  } finally {
    if (savingStorageSet === item) savingStorageSet = undefined;
    if (editor.open && editing === item) {
      removeItemButton.disabled = false;
      if (feedback.textContent !== 'Saving…') updateItemEditFooter();
    }
  }
}
editFooterCancel.addEventListener('click', () => finishItemEdit(editing));
editScrapped.addEventListener('click', () => {
  if (editing?.type !== 'sets' || editing.fromStorage) return;
  const status = field('status');
  const scrapped = status.value !== 'scrapped';
  status.value = scrapped ? 'scrapped' : editing.status === 'scrapped' ? 'wanted' : editing.status;
  editScrapped.setAttribute('aria-pressed', String(scrapped));
  updateItemEditFooter();
});
form.addEventListener('input', updateItemEditFooter);
form.addEventListener('change', updateItemEditFooter);

function openEditor(item = null, type = item?.type || 'minifigs', { code = '', fromOptions = false, returnToDetail } = {}) {
  if (!editingEnabled) return;
  editorType = type;
  editing = item;
  draftImage = item?.image || '';
  draftPriceInfo = item?.priceInfo;
  draftThemeInfo = item?.themeInfo;
  form.reset();
  showImportReview(false);
  feedback.textContent = '';
  idInput.readOnly = Boolean(item);
  const isSet = editorType === 'sets';
  const storageSet = isSet && Boolean(item?.fromStorage);
  const addingSet = isSet && !item;
  const editingItem = Boolean(item);
  editor.classList.toggle('minifig-edit-dialog', editingItem);
  const editorPhoto = $('#editor-photo');
  editorPhoto.hidden = !editingItem;
  editorPhoto.replaceChildren();
  if (editingItem) editorPhoto.append(itemPhoto(item, true), node('span', 'detail-id', item.id));
  editor.classList.toggle('add-set-dialog', addingSet);
  const setPreview = addingSet && Boolean(code);
  const showImport = !item && !isSet;
  const directMinifigLookup = showImport && Boolean(code);
  addOptions.hidden = true;
  backToAdd.hidden = !fromOptions;
  recentMinifigs.hidden = !showImport || directMinifigLookup;
  editorFields.hidden = showImport;
  $('#bricklink-import').hidden = !showImport;
  setImportEntry(false, directMinifigLookup ? code : '');
  importButton.disabled = false;
  importCode.value = directMinifigLookup ? code : '';
  importPreview.hidden = true;
  importPreview.removeAttribute('src');
  lookupButton.hidden = !item || isSet || !hasLocalCatalogue;
  lookupButton.textContent = 'Get BrickLink theme';
  editScrapped.parentElement.hidden = !editingItem;
  removeItemButton.disabled = Boolean(item && savingStorageSet === item);
  const removeLabel = storageSet ? 'Delete from Storage' : 'Remove from Wishlist';
  removeItemButton.title = removeLabel;
  removeItemButton.setAttribute('aria-label', removeLabel);
  editScrapped.hidden = !editingItem || !isSet || storageSet;
  editScrapped.setAttribute('aria-pressed', String(item?.status === 'scrapped'));
  $('#quantity-field').hidden = addingSet;
  $('#priority-field').hidden = isSet || Boolean(storageMode);
  field('price').readOnly = !isSet;
  $('#editor-price-label').textContent = storageSet || (addingSet && storageMode) ? 'Price RRP (€)' : 'Price (€)';
  $('#storage-editor-fields').hidden = !storageSet;
  for (const name of ['name', 'group', 'quantity']) field(name).readOnly = storageSet;
  if (storageSet) {
    field('location').value = item.location || '';
    field('storageStatus').value = statuses[item.status] || item.status || '';
    field('storageAverage').value = item.averageBrickLinkPrice == null ? '' : formatPrice(item.averageBrickLinkPrice);
    field('storageMinimum').value = item.minimumPriceEur == null ? '' : formatPrice(item.minimumPriceEur);
  }
  field('price').placeholder = !isSet && !hasLocalCatalogue && item ? 'Import a price from the local wishlist' : '';
  $('#refresh-price').hidden = isSet || !hasLocalCatalogue;
  $('#editor-title').textContent = editingItem ? 'Edit Info' : (item ? 'Edit ' : 'Add ') + (isSet ? 'set' : 'minifig');
  const idLabel = $('#id-label');
  idLabel.textContent = isSet ? 'LEGO set ID' : 'BrickLink ID';
  idLabel.hidden = setPreview;
  idInput.parentElement.hidden = setPreview;
  idInput.placeholder = isSet ? 'e.g. 10300' : 'e.g. sw0971';
  const values = item ?? { id: code, name: '', group: '', status: 'wanted', price: '', quantity: 1, notes: '' };
  for (const name of ['id', 'name', 'group', 'price', 'quantity', 'notes']) field(name).value = values[name] ?? '';
  if (setPreview) setEditorNamePrefix(normalizedId());
  field('status').value = values.status ?? 'wanted';
  field('priority').checked = Boolean(item?.priority);
  returnFromItemEdit = editingItem ? returnToDetail : undefined;
  editFooterCancel.hidden = !editingItem;
  editorSubmit.hidden = editorSubmit.disabled = false;
  if (editingItem) {
    initialItemEdit = itemEditState();
    updateItemEditFooter();
  }
  if (!editor.open) editor.showModal();
  editor.scrollTop = 0;
  editorFields.scrollTop = 0;
  if (code) addIdInputs[type].value = code;
  if (showImport) {
    catalogueSelection.clear();
    catalogueSession = { tab: 'recent', page: 1, query: '', sortBy: '', descending: false, returnToOptions: directMinifigLookup };
    recentSort.value = '';
    updateCatalogueSortDirection();
    if (!directMinifigLookup) openCatalogueTab('recent');
  }
  const initialControl = showImport && !directMinifigLookup ? importButton : backToAdd;
  (editingItem ? $('#cancel') : item ? field('name') : initialControl).focus({ preventScroll: true });
  if (directMinifigLookup) {
    lookup({ fromImport: true, direct: true });
  } else if (code && isSet) {
    lookup();
  }
  if (item && !isSet && hasLocalCatalogue && item.price === null) refreshPrice();
}

function updateCatalogueSelection() {
  const count = catalogueSelection.size;
  const add = $('#add-recent');
  add.disabled = !count;
  add.textContent = count ? 'Add selected (' + count + ')' : 'Add selected';
}

function existingMinifigIds() {
  return new Set((storageMode?.items ?? items).filter(item => item.type === 'minifigs').map(item => item.id));
}

function renderCatalogueRows(entries, page, pages) {
  const existing = existingMinifigIds();
  recentList.replaceChildren(...entries.map(item => {
    const row = node('label', 'recent-row');
    const checkbox = node('input');
    checkbox.type = 'checkbox';
    checkbox.value = item.id;
    checkbox.disabled = existing.has(item.id);
    checkbox.checked = !checkbox.disabled && catalogueSelection.has(item.id);
    checkbox.addEventListener('change', () => {
      if (checkbox.checked) catalogueSelection.set(item.id, item);
      else catalogueSelection.delete(item.id);
      updateCatalogueSelection();
    });
    const description = node('span', 'recent-description');
    description.append(node('strong', '', item.name),
      node('span', 'card-meta', [item.id, item.group, checkbox.disabled ? 'Already added' : ''].filter(Boolean).join(' · ')));
    row.append(checkbox, itemPhoto(item), description);
    return row;
  }));
  $('#recent-page-count').textContent = pages === null ? `Page ${page}` : pages ? `Page ${page} of ${pages}` : 'No results';
  prevCataloguePage.disabled = page <= 1;
  nextCataloguePage.disabled = pages !== null && page >= pages;
  recentList.scrollTop = 0;
}

function openCatalogueTab(tab, { reload = false, query = '', lookupError = '' } = {}) {
  lookupRequest?.abort();
  catalogueSession.tab = tab;
  catalogueSession.page = 1;
  catalogueSession.query = query;
  catalogueSession.lookupError = lookupError;
  importCode.value = query;
  feedback.textContent = '';
  if (tab === 'recent' && reload) recentCatalogue = undefined;
  for (const button of catalogueTabs) {
    const active = button.id === tab + '-tab';
    button.setAttribute('aria-selected', String(active));
    button.tabIndex = active ? 0 : -1;
  }
  $('#minifig-catalogue-panel').setAttribute('aria-labelledby', tab + '-tab');
  $('#minifig-upload-feedback').textContent = tab === 'all' && catalogueUpload ? 'Uploading the BrickLink catalogue…' : '';
  catalogueSession.theme = '';
  catalogueThemes = [];
  closeThemeOptions();
  catalogueFilters.hidden = true;
  cataloguePages.hidden = true;
  recentList.replaceChildren();
  catalogueUpdate.disabled = tab === 'all' && (!accountUser || catalogueUpload);
  catalogueUpdate.title = tab === 'all' ? 'Upload a BrickLink minifigure export' : 'Reload the published recent snapshot';
  updateCatalogueSelection();
  renderCataloguePage({ reloadRecent: reload });
}

function catalogueLinkForSource(url, label) {
  const link = node('a', '', label);
  link.href = url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  return link;
}

async function loadRecentCatalogue(reload) {
  return recentCatalogue ||= fetch(asset('recent-minifigs.json'), { cache: reload ? 'reload' : 'no-cache' })
    .then(response => {
      if (!response.ok) throw Error('Recent catalogue unavailable. Try Update or use Search to look up a BrickLink ID.');
      return response.json();
    }).then(catalogue => ({
      checkedOn: catalogue.checkedOn,
      entries: catalogue.items.map(entry => ({
        ...entry, type: 'minifigs', name: decodeBrickLinkName(entry.name), group: decodeBrickLinkName(entry.group || '').trim()
      }))
    })).catch(error => {
      recentCatalogue = undefined;
      throw error;
    });
}

const loadCatalogueStore = () => import('./wishlist-catalogue-store.js?v=2');
const brickLinkMinifigureExport = 'https://www.bricklink.com/catalogDownload.asp?a=a&viewType=0&itemType=M&downloadType=T';
const catalogueDate = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

async function renderCataloguePage({ reloadRecent = false, retry = true } = {}) {
  const session = catalogueSession;
  if (!session) return;
  const request = ++catalogueRequest;
  const isCurrent = () => request === catalogueRequest && editor.open && !recentMinifigs.hidden;
  const page = session.page;
  const size = Number(recentPageSize.value);
  const { theme, sortBy, descending } = session;
  const { query, lookupError } = session;
  const all = session.tab === 'all';
  const uid = accountUser?.uid;
  prevCataloguePage.disabled = true;
  nextCataloguePage.disabled = true;
  recentList.replaceChildren();
  $('#recent-page-count').textContent = '';
  catalogueStatus.textContent = all ? (query ? 'Searching minifigures…' : 'Loading minifigures…') : 'Loading recent minifigs…';
  if (all && !uid) {
    catalogueStatus.textContent = 'Sign in to Collector to open your imported catalogue.';
    return;
  }

  try {
    if (all) {
      const catalogue = await (session.all ||= loadCatalogueStore().then(store => store.readCatalogue(uid)));
      if (!isCurrent()) return;
      if (!catalogue) {
        feedback.textContent = lookupError;
        catalogueStatus.replaceChildren('Download the ',
          catalogueLinkForSource(brickLinkMinifigureExport, 'BrickLink Minifig Catalogue'),
          ', then choose Update.');
        return;
      }
      const themeNames = catalogue.themes.map(entry => entry.name);
      showCatalogueFilters(themeNames, theme);
      const { entries, pages } = await allCataloguePage(catalogue, theme, query, page, size, isCurrent, sortBy, descending);
      if (!isCurrent()) return;
      catalogueStatus.replaceChildren(`Uploaded ${catalogueDate.format(new Date(catalogue.uploadedAt))} · `,
        catalogueLinkForSource(brickLinkMinifigureExport, 'BrickLink Minifig Catalogue'));
      feedback.textContent = pages === 0 ? lookupError : '';
      renderCatalogueRows(entries.map(entry => ({ ...entry, group: entry.theme, type: 'minifigs' })), page, pages);
    } else {
      const { entries, checkedOn } = await loadRecentCatalogue(reloadRecent);
      if (!isCurrent()) return;
      const themes = [...new Set(entries.map(item => item.group).filter(Boolean))].sort((a, b) => a.localeCompare(b));
      showCatalogueFilters(themes, theme);
      const result = recentCataloguePage(entries, theme, size, page, sortBy, descending);
      session.page = result.page;
      catalogueStatus.replaceChildren(`Checked ${checkedOn} · `,
        catalogueLinkForSource('https://www.bricklink.com/catalogList.asp?catType=M&pg=1&sortAsc=D&sortBy=D&v=2', 'BrickLink Newest Items'));
      renderCatalogueRows(result.items, result.page, result.pages);
    }
  } catch (error) {
    if (!isCurrent()) return;
    feedback.textContent = lookupError;
    if (all) session.all = undefined;
    if (error.code === 'catalogue-changed' && retry) {
      session.page = 1;
      return renderCataloguePage({ retry: false });
    }
    catalogueStatus.textContent = all ? 'Could not load the imported catalogue. Reopen All to retry.' : error.message;
  }
}

function showCatalogueFilters(themes, selected) {
  if (themes.length !== catalogueThemes.length || themes.some((theme, index) => theme !== catalogueThemes[index])) {
    catalogueThemes = themes;
    catalogueSession.theme = themes.includes(selected) ? selected : '';
    closeThemeOptions();
  }
  catalogueFilters.hidden = false;
  cataloguePages.hidden = false;
}

function closeThemeOptions() {
  themeOptions.hidden = true;
  recentTheme.setAttribute('aria-expanded', 'false');
  recentTheme.removeAttribute('aria-activedescendant');
  recentTheme.value = catalogueSession?.theme || '';
  themeToggle.setAttribute('aria-label', 'Show themes');
}

function showThemeOptions(query = '') {
  const term = query.trim().toLowerCase();
  const choices = ['', ...catalogueThemes].filter(theme => (theme || 'All themes').toLowerCase().includes(term));
  const options = choices.map((theme, index) => {
    const option = node('div', '', theme || 'All themes');
    option.id = 'recent-theme-option-' + index;
    option.dataset.theme = theme;
    option.setAttribute('role', 'option');
    option.setAttribute('aria-selected', 'false');
    return option;
  });
  if (!options.length) {
    const empty = node('div', '', 'No matching themes');
    empty.setAttribute('role', 'option');
    empty.setAttribute('aria-disabled', 'true');
    options.push(empty);
  }
  themeOptions.replaceChildren(...options);
  themeOptions.hidden = false;
  themeOptions.scrollTop = 0;
  activeThemeOption = -1;
  recentTheme.setAttribute('aria-expanded', 'true');
  recentTheme.removeAttribute('aria-activedescendant');
  themeToggle.setAttribute('aria-label', 'Hide themes');
}

function selectCatalogueTheme(theme) {
  catalogueSession.theme = theme;
  catalogueSession.page = 1;
  closeThemeOptions();
  renderCataloguePage();
}

recentTheme.addEventListener('focus', () => {
  recentTheme.select();
  showThemeOptions();
});
recentTheme.addEventListener('click', () => {
  if (themeOptions.hidden) showThemeOptions();
});
recentTheme.addEventListener('input', () => showThemeOptions(recentTheme.value));
recentTheme.addEventListener('blur', closeThemeOptions);
recentTheme.addEventListener('keydown', event => {
  if (event.isComposing) return;
  if (event.key === 'Escape' && !themeOptions.hidden) {
    event.preventDefault();
    closeThemeOptions();
  } else if (event.key === 'Enter') {
    event.preventDefault();
    if (themeOptions.hidden) return;
    const option = themeOptions.children[Math.max(0, activeThemeOption)];
    if (option?.dataset.theme !== undefined) selectCatalogueTheme(option.dataset.theme);
  } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault();
    if (themeOptions.hidden) showThemeOptions();
    const choices = themeOptions.querySelectorAll('[data-theme]');
    if (!choices.length) return;
    choices[activeThemeOption]?.setAttribute('aria-selected', 'false');
    activeThemeOption = event.key === 'ArrowDown' ? Math.min(activeThemeOption + 1, choices.length - 1)
      : activeThemeOption === -1 ? choices.length - 1 : Math.max(activeThemeOption - 1, 0);
    const option = choices[activeThemeOption];
    option.setAttribute('aria-selected', 'true');
    recentTheme.setAttribute('aria-activedescendant', option.id);
    option.scrollIntoView({ block: 'nearest' });
  }
});
themeToggle.addEventListener('mousedown', event => event.preventDefault());
themeToggle.addEventListener('click', () => {
  if (!themeOptions.hidden) return closeThemeOptions();
  recentTheme.focus();
  showThemeOptions();
});
themeOptions.addEventListener('mousedown', event => event.preventDefault());
themeOptions.addEventListener('click', event => {
  const option = event.target.closest('[data-theme]');
  if (option) selectCatalogueTheme(option.dataset.theme);
});

function decodeBrickLinkName(name) {
  const decoder = document.createElement('textarea');
  decoder.innerHTML = name;
  return decoder.value;
}

for (const tab of catalogueTabs) {
  const activate = button => openCatalogueTab(button.id === 'all-tab' ? 'all' : 'recent');
  tab.addEventListener('click', () => activate(tab));
  tab.addEventListener('keydown', event => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const next = event.key === 'Home' ? catalogueTabs[0] : event.key === 'End' ? catalogueTabs[1]
      : catalogueTabs.find(button => button !== tab);
    activate(next);
    next.focus();
  });
}
function updateCatalogueSortDirection() {
  const descending = catalogueSession.descending;
  recentSortDirection.setAttribute('aria-pressed', String(descending));
  recentSortDirection.querySelector('.material-symbols-rounded').textContent = descending ? 'arrow_downward' : 'arrow_upward';
  recentSortDirection.title = descending ? 'Sort ascending' : 'Sort descending';
  recentSortDirection.setAttribute('aria-label', recentSortDirection.title);
}
recentSort.addEventListener('change', () => {
  catalogueSession.sortBy = recentSort.value;
  catalogueSession.page = 1;
  renderCataloguePage();
});
recentSortDirection.addEventListener('click', () => {
  catalogueSession.descending = !catalogueSession.descending;
  updateCatalogueSortDirection();
  catalogueSession.page = 1;
  renderCataloguePage();
});
recentPageSize.addEventListener('change', () => {
  catalogueSession.page = 1;
  renderCataloguePage();
});
prevCataloguePage.addEventListener('click', () => {
  catalogueSession.page--;
  renderCataloguePage();
});
nextCataloguePage.addEventListener('click', () => {
  catalogueSession.page++;
  renderCataloguePage();
});
catalogueUpdate.addEventListener('click', () => {
  if (catalogueSession.tab === 'all') catalogueFile.click();
  else openCatalogueTab('recent', { reload: true });
});
catalogueFile.addEventListener('change', async () => {
  const file = catalogueFile.files[0];
  catalogueFile.value = '';
  const uid = accountUser?.uid;
  if (!file || !uid || catalogueUpload) return;
  catalogueUpload = true;
  catalogueUpdate.disabled = true;
  const showUploadMessage = () => editor.open && !recentMinifigs.hidden && catalogueSession?.tab === 'all' && accountUser?.uid === uid;
  const message = $('#minifig-upload-feedback');
  message.textContent = 'Uploading the BrickLink catalogue…';
  try {
    if (file.size > maxCatalogueFileSize) throw Error('Choose an export under 5 MB.');
    const entries = parseMinifigureExport(await file.arrayBuffer(), decodeBrickLinkName);
    const store = await loadCatalogueStore();
    await store.saveCatalogue(uid, entries);
    if (accountUser?.uid === uid && catalogueSession) {
      catalogueSession.all = undefined;
      if (showUploadMessage()) {
        catalogueSelection.clear();
        openCatalogueTab('all');
        message.textContent = `Imported ${entries.length.toLocaleString()} minifigures.`;
      }
    }
  } catch (error) {
    if (showUploadMessage()) message.textContent = error.code
      ? 'Could not save the export to Firebase. Try the upload again.' : error.message;
  } finally {
    catalogueUpload = false;
    if (catalogueSession?.tab === 'all') catalogueUpdate.disabled = !accountUser;
  }
});
$('#add-recent').addEventListener('click', () => {
  if (!catalogueSelection.size) return;
  const existing = existingMinifigIds();
  const added = [...catalogueSelection.values()].filter(item => !existing.has(item.id)).map(item => ({
    type: 'minifigs', id: item.id, name: item.name, group: item.group, image: item.image || '',
    collectionState: 'wishlist', priority: false, quantity: 1, notes: '', price: null, addedAt: Date.now()
  }));
  try {
    if (storageMode) {
      void saveStorageAdditions(added);
      return;
    }
    persist([...added, ...items]);
    editor.close();
    render();
    $('#notice').textContent = added.length + (added.length === 1 ? ' minifig added.' : ' minifigs added.');
  } catch {
    feedback.textContent = 'Your browser could not save the wishlist.';
  }
});

function normalizedId() {
  const id = idInput.value.trim().toLowerCase();
  return editorType === 'sets' ? id.replace(/-1$/, '') : id;
}

function validateId() {
  if (patterns[editorType].test(normalizedId())) return true;
  feedback.textContent = 'Enter a valid ' + (editorType === 'sets' ? 'LEGO set ID.' : 'BrickLink ID.');
  idInput.focus();
  return false;
}

function setImportEntry(open, matchedId) {
  importEntry.hidden = !open;
  importButton.hidden = open;
  importButton.setAttribute('aria-expanded', String(open));
  if (matchedId !== undefined) {
    importButton.querySelector('.bricklink-search-label').textContent = matchedId || 'Search';
    importButton.title = matchedId;
    importButton.parentElement.style.setProperty('--search-id-length', matchedId.length);
  }
}

async function lookupCatalogue(code, signal) {
  const query = new URLSearchParams({ type: editorType, id: code });
  const response = await fetch('./api/lookup?' + query, { signal });
  const item = await response.json();
  if (!response.ok) throw Error(item.error);
  return item;
}

async function lookup({ fromImport = false, catalogueFallback = false, direct = false } = {}) {
  if (!fromImport && !validateId()) return;
  const code = fromImport ? importCode.value.trim().toLowerCase() : normalizedId();
  if (fromImport && !patterns.minifigs.test(code)) {
    feedback.textContent = 'Enter a valid BrickLink ID.';
    importCode.focus();
    return;
  }
  const request = new AbortController();
  lookupRequest?.abort();
  lookupRequest = request;
  const button = direct ? importButton : fromImport ? importSubmit : lookupButton;
  button.disabled = true;
  feedback.textContent = 'Looking up catalogue details…';
  try {
    const item = !hasLocalCatalogue && editorType === 'sets'
      ? await accountApi.lookupBrickset(accountUser, code, request.signal)
      : fromImport && !hasLocalCatalogue
        ? await accountApi.lookupBrickLink(accountUser, code, request.signal)
        : await lookupCatalogue(code, request.signal);
    if (request.signal.aborted) return;
    if (fromImport) {
      priceRequest?.abort();
      idInput.value = code;
      field('group').value = '';
      field('price').value = '';
      draftThemeInfo = undefined;
      draftPriceInfo = undefined;
      if (typeof item.image === 'string' && item.image.startsWith('https://')) importPreview.src = item.image;
      else importPreview.removeAttribute('src');
      importPreview.hidden = !importPreview.hasAttribute('src');
      recentMinifigs.hidden = true;
      editorFields.hidden = false;
      showImportReview(true, code);
      setImportEntry(false, code);
      importButton.disabled = false;
      editorFields.scrollTop = 0;
      $('#editor-title').focus({ preventScroll: true });
    } else if (editorType === 'sets' && !editing) {
      if (typeof item.image === 'string' && item.image.startsWith('https://')) importPreview.src = item.image;
      else importPreview.removeAttribute('src');
      importPreview.hidden = !importPreview.hasAttribute('src');
    }
    if (!editing) {
      field('name').value = editorType === 'minifigs' ? decodeBrickLinkName(item.name) : item.name;
    }
    if (item.group && (editorType === 'minifigs' || !field('group').value)) {
      field('group').value = item.group;
      if (editorType === 'minifigs') draftThemeInfo = { source: 'bricklink', retrievedAt: new Date().toISOString() };
    }
    if (!field('price').value && item.price != null) {
      field('price').value = Number(item.price).toFixed(2);
      if (fromImport && !hasLocalCatalogue) {
        draftPriceInfo = { condition: 'new', retrievedAt: item.retrievedAt };
      }
    }
    if (!editing) draftImage = item.image || '';
    feedback.textContent = !fromImport && editorType === 'minifigs' && !item.group
      ? 'BrickLink theme unavailable. You can enter it manually.'
      : 'Details found. Review them and save when ready.';
    if (editorType === 'minifigs' && !editing && hasLocalCatalogue) refreshPrice();
  } catch (error) {
    if (request.signal.aborted) return;
    const message = error.message || 'Lookup failed. Try the BrickLink ID again.';
    if (direct) showAddOptions();
    if (catalogueFallback) openCatalogueTab('all', { query: code, lookupError: message });
    else feedback.textContent = message;
  } finally {
    if (!direct || lookupRequest === request) button.disabled = false;
  }
}

async function refreshPrice() {
  if (!validateId()) return;
  const showFeedback = !editor.classList.contains('bricklink-review-dialog');
  priceRequest?.abort();
  const request = new AbortController();
  priceRequest = request;
  const button = $('#refresh-price');
  button.disabled = true;
  if (showFeedback) feedback.textContent = 'Getting BrickLink price…';
  try {
    const query = new URLSearchParams({ id: normalizedId() });
    const response = await fetch('./api/minifig-price?' + query, { signal: request.signal });
    const result = await response.json();
    if (!response.ok) throw Error(result.error);
    if (request.signal.aborted) return;
    draftPriceInfo = { condition: result.priceCondition, retrievedAt: result.retrievedAt };
    field('price').value = result.averagePrice?.toFixed(2) ?? '';
    updateItemEditFooter();
    if (showFeedback) {
      feedback.textContent = result.averagePrice === null
        ? 'No BrickLink sales price found.'
        : 'BrickLink average sold price over six months (' + result.priceCondition + ', EUR).';
    }
  } catch (error) {
    if (showFeedback && !request.signal.aborted) feedback.textContent = error.message;
  } finally {
    if (priceRequest === request) button.disabled = false;
  }
}

$('#refresh-price').addEventListener('click', refreshPrice);
importButton.addEventListener('click', () => {
  setImportEntry(true);
  importCode.focus();
});
function submitImportSearch() {
  const query = importCode.value.trim();
  if (patterns.minifigs.test(query.toLowerCase()) && /\d/.test(query)) {
    lookup({ fromImport: true, catalogueFallback: true });
  } else if (query || catalogueSession.tab === 'all') {
    openCatalogueTab('all', { query });
  }
}
importSubmit.addEventListener('click', () => {
  const query = importCode.value.trim();
  const appliedQuery = editorFields.hidden ? catalogueSession.query : normalizedId();
  if (!query || query.toLowerCase() === appliedQuery.toLowerCase()) {
    importCode.value = appliedQuery;
    setImportEntry(false);
    importButton.focus();
    return;
  }
  submitImportSearch();
});
importCode.addEventListener('input', () => {
  lookupRequest?.abort();
  feedback.textContent = '';
});
importCode.addEventListener('keydown', event => {
  if (event.key !== 'Enter' || event.isComposing) return;
  event.preventDefault();
  if (!importSubmit.disabled) submitImportSearch();
});
importPreview.addEventListener('error', () => { importPreview.hidden = true; });
field('group').addEventListener('input', () => { draftThemeInfo = undefined; });
idInput.addEventListener('input', () => {
  lookupRequest?.abort();
  priceRequest?.abort();
  if (editorType === 'minifigs') {
    if (draftThemeInfo) field('group').value = '';
    draftThemeInfo = undefined;
    draftPriceInfo = undefined;
    field('price').value = '';
  }
  draftImage = '';
  importPreview.hidden = true;
  feedback.textContent = '';
});
idInput.addEventListener('keydown', event => {
  if (event.key === 'Enter' && !event.isComposing && !editing && hasLocalCatalogue) {
    event.preventDefault();
    lookup();
  }
});
lookupButton.addEventListener('click', () => lookup());
$('#cancel').addEventListener('click', () => editor.close());
$('#cancel-add-options').addEventListener('click', () => editor.close());
$('#close-detail').addEventListener('click', () => {
  if (detail.classList.contains('photo-zoomed')) setDetailPhotoZoom(false);
  else detail.close();
});
detail.addEventListener('close', () => { if (!detail.open) partsRequest?.abort(); });
backToAdd.addEventListener('click', () => {
  if (!editor.classList.contains('bricklink-review-dialog') || catalogueSession.returnToOptions) {
    showAddOptions();
    return;
  }
  lookupRequest?.abort();
  priceRequest?.abort();
  for (const name of ['id', 'name', 'group', 'price', 'notes']) field(name).value = '';
  field('priority').checked = false;
  draftImage = '';
  draftPriceInfo = undefined;
  draftThemeInfo = undefined;
  importPreview.hidden = true;
  importPreview.removeAttribute('src');
  showImportReview(false);
  editorFields.hidden = true;
  recentMinifigs.hidden = false;
  importCode.value = catalogueSession.query;
  setImportEntry(false, '');
  feedback.textContent = '';
  renderCataloguePage();
  importButton.focus();
});
editor.addEventListener('close', () => {
  lastLocationTap = 0;
  locationPicker.close();
  catalogueRequest++;
  catalogueSession = undefined;
  closeThemeOptions();
  lookupRequest?.abort();
  priceRequest?.abort();
  lookupButton.disabled = false;
});

form.addEventListener('submit', event => {
  event.preventDefault();
  if (editorFields.hidden) return;
  if (editor.classList.contains('minifig-edit-dialog') && editorSubmit.disabled) return;
  if (editing?.fromStorage) {
    void changeStorageSet(editing, {
      price: field('price').value === '' ? null : field('price').valueAsNumber,
      location: field('location').value.trim(),
      notes: field('notes').value.trim()
    });
    return;
  }
  if (!validateId()) return;
  const id = normalizedId();
  const name = field('name').value.trim();
  if (!name) {
    feedback.textContent = 'Enter a name.';
    field('name').focus();
    return;
  }
  const key = identity({ type: editorType, id });
  if (!editing && (storageMode?.items ?? items).some(item => identity(item) === key)) {
    feedback.textContent = storageMode ? 'That ID is already in Storage.' : 'That ID is already on this wishlist. Edit it to change its details or quantity.';
    return;
  }
  const item = normalizeItem({
    type: editorType, id, name, image: draftImage, group: field('group').value.trim(),
    status: editorType === 'sets' ? field('status').value : undefined,
    priority: editorType === 'minifigs' ? field('priority').checked : undefined,
    collectionState: editorType === 'minifigs' ? editing?.collectionState ?? 'wishlist' : undefined,
    tags: editing?.tags,
    price: field('price').value === '' ? null : field('price').valueAsNumber,
    priceInfo: editorType === 'minifigs' ? draftPriceInfo : undefined,
    themeInfo: editorType === 'minifigs' ? draftThemeInfo : undefined,
    quantity: field('quantity').valueAsNumber, notes: field('notes').value.trim(),
    addedAt: editing ? editing.addedAt : Date.now()
  });
  try {
    if (!editing && storageMode) {
      void saveStorageAdditions([item]);
      return;
    }
    persist(editing ? items.map(old => old === editing ? item : old) : [item, ...items]);
    if (returnFromItemEdit) {
      editorSubmit.disabled = true;
      finishItemEdit(item);
    } else editor.close();
    render();
    $('#notice').textContent = item.name + ' saved.';
  } catch {
    feedback.textContent = 'Your browser could not save the wishlist.';
  }
});

removeItemButton.addEventListener('click', () => {
  if (!editing) return;
  if (editing.fromStorage) {
    if (confirm(`Delete “${editing.name}” (${editing.id}) from Storage Sets?`)) void changeStorageSet(editing, null);
    return;
  }
  if (!confirm('Remove ' + editing.name + ' from your wishlist?')) return;
  try {
    persist(items.filter(item => item !== editing));
    editor.close();
    render();
    $('#notice').textContent = editing.name + ' removed.';
  } catch {
    feedback.textContent = 'Your browser could not save the wishlist.';
  }
});

function showAddOptions(type = '') {
  lookupRequest?.abort();
  priceRequest?.abort();
  catalogueRequest++;
  catalogueSession = undefined;
  editor.classList.remove('add-set-dialog', 'minifig-edit-dialog');
  showImportReview(false);
  editorFields.hidden = true;
  recentMinifigs.hidden = true;
  $('#bricklink-import').hidden = true;
  closeThemeOptions();
  addOptions.hidden = false;
  backToAdd.hidden = !type;
  const destination = storageMode ? 'Storage' : 'Wishlist';
  $('#editor-title').textContent = type === 'sets' ? 'Search sets' : 'Add to ' + destination;
  backToAdd.setAttribute('aria-label', 'Back to Add to ' + destination);
  $('#add-set-manually').hidden = type !== 'sets';
  $('#add-options-actions').hidden = Boolean(type);
  feedback.textContent = type === 'sets' ? 'Enter a set ID to look it up.' : '';
  for (const section of addOptionSections) section.hidden = Boolean(type && section.dataset.addOption !== type);
  for (const button of addOptions.querySelectorAll('[data-browse-type]')) button.hidden = Boolean(type);
  if (!editor.open) editor.showModal();
  editor.scrollTop = 0;
  addIdInputs[type || 'minifigs'].focus();
}

async function saveStorageAdditions(added) {
  const session = storageMode;
  if (!session || !canAddItem() || !added.length) return;
  session.adding = true;
  $('#add').disabled = true;
  form.inert = true;
  feedback.textContent = 'Adding to Storage…';
  try {
    const saved = await accountApi.syncAccount(accountUser, {
      storage: true, scope: session.scope, pending: [], legacy: [], storageAdd: added
    });
    if (session !== storageMode) return;
    if (!Number.isInteger(saved.storageAdded)) throw Error('Storage additions are temporarily unavailable.');
    session.items = saved.items;
    if (saved.storageAdded && !selectedTypes().includes(added[0].type)) {
      for (const input of typeFilters) input.checked = input.value === added[0].type;
    }
    if (editor.open) editor.close();
    const count = saved.storageAdded;
    $('#notice').textContent = count ? `${count} item${count === 1 ? '' : 's'} added to Storage.` : 'Already in Storage.';
  } catch (error) {
    if (session === storageMode) (editor.open ? feedback : $('#notice')).textContent = error.message || 'Could not add to Storage.';
  } finally {
    session.adding = false;
    form.inert = false;
    if (session === storageMode) render();
  }
}

function addItem() {
  if (!canAddItem()) return;
  form.reset();
  showAddOptions();
}
if (integration) {
  $('#add').addEventListener('click', event => {
    if (!window.collectorCatalogue.source) return;
    event.stopImmediatePropagation();
    addItem();
  }, true);
} else $('#add').addEventListener('click', addItem);
$('#add-set-manually').addEventListener('click', () => openEditor(null, 'sets', { fromOptions: true }));
for (const [type, input] of Object.entries(addIdInputs)) {
  const find = () => {
    const code = input.value.trim().toLowerCase();
    if (!patterns[type].test(code)) {
      feedback.textContent = type === 'sets' ? 'Enter a valid LEGO set ID.' : 'Enter a valid BrickLink minifigure ID.';
      input.focus();
      return;
    }
    openEditor(null, type, { code, fromOptions: true });
  };
  addOptions.querySelector(`[data-find-type="${type}"]`).addEventListener('click', find);
  input.addEventListener('keydown', event => {
    if (event.key !== 'Enter' || event.isComposing) return;
    event.preventDefault();
    find();
  });
}
addOptions.querySelector('[data-browse-type="minifigs"]').addEventListener('click', () => openEditor(null, 'minifigs', { fromOptions: true }));
addOptions.querySelector('[data-browse-type="sets"]').addEventListener('click', () => showAddOptions('sets'));
for (const input of typeFilters) input.addEventListener('change', render);
if (!integration) $('#search').addEventListener('input', render);
$('#priority-filter').addEventListener('change', render);
$('#for-sale-filter').addEventListener('change', render);

function updateSortMenu() {
  $('#sort-label').textContent = sortFields[sortField];
  $('#sort-toggle').setAttribute('aria-label', 'Sort items by ' + sortFields[sortField]);
  $('#reverse-sort').setAttribute('aria-label', 'Reverse sort order, currently ' + (sortDirection === 'asc' ? 'ascending' : 'descending'));
  for (const button of $('#sort-menu').querySelectorAll('button')) {
    const active = button.dataset.sortField === sortField || button.dataset.sortDirection === sortDirection;
    button.setAttribute('aria-checked', String(active));
    button.tabIndex = -1;
  }
}

function closeSortMenu() {
  $('#sort-menu').hidden = true;
  $('#sort-toggle').setAttribute('aria-expanded', 'false');
}

function saveWishlistSort() {
  try { localStorage.setItem('lego-wishlist-sort', JSON.stringify([sortField, sortDirection])); } catch { /* Sorting still applies. */ }
}

function applySort() {
  saveWishlistSort();
  updateSortMenu();
  closeSortMenu();
  render();
}

function openSortMenu() {
  $('#sort-menu').hidden = false;
  $('#sort-toggle').setAttribute('aria-expanded', 'true');
  $('#sort-menu').querySelector('[data-sort-field="' + sortField + '"]').focus();
}

if (!integration) {
$('#sort-toggle').addEventListener('click', () => {
  if ($('#sort-menu').hidden) openSortMenu();
  else closeSortMenu();
});
$('#sort-toggle').addEventListener('keydown', event => {
  if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
  event.preventDefault();
  openSortMenu();
});
$('#reverse-sort').addEventListener('click', () => {
  sortDirection = sortDirection === 'asc' ? 'desc' : 'asc';
  applySort();
});
$('#sort-menu').addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  sortField = button.dataset.sortField || sortField;
  sortDirection = button.dataset.sortDirection || sortDirection;
  applySort();
  $('#sort-toggle').focus();
});
$('#sort-menu').addEventListener('keydown', event => {
  const buttons = [...event.currentTarget.querySelectorAll('button')];
  const index = buttons.indexOf(root.activeElement);
  const offsets = { ArrowDown: 1, ArrowUp: -1 };
  if (event.key === 'Escape') {
    event.preventDefault();
    closeSortMenu();
    $('#sort-toggle').focus();
  } else if (event.key === 'Home' || event.key === 'End' || Object.hasOwn(offsets, event.key)) {
    event.preventDefault();
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1
      : (index + offsets[event.key] + buttons.length) % buttons.length;
    buttons[next].focus();
  }
});
root.addEventListener('click', event => {
  if (!event.target.closest('.sort-control')) closeSortMenu();
});
$('.sort-control').addEventListener('focusout', event => {
  if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) closeSortMenu();
});
$('.view-buttons').addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  setView(button.dataset.view);
  try { localStorage.setItem('lego-wishlist-view', button.dataset.view); } catch { /* The view still applies. */ }
});
}
window.addEventListener('hashchange', () => {
  if (panel?.hidden) return;
  if (editor.open) editor.close();
  if (detail.open) detail.close();
  $('#notice').textContent = '';
  switchSection();
});
$('#theme')?.addEventListener('click', () => {
  const theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  setTheme(theme);
  try { localStorage.setItem('lego-wishlist-theme', theme); } catch { /* Theme still applies for this visit. */ }
});

if (!integration) $('#add').disabled = true;
try {
  const [field, direction, lastField] = JSON.parse(localStorage.getItem('lego-wishlist-sort') || '[]');
  const restoredField = field === 'items' ? lastField : field;
  if (Object.hasOwn(sortFields, restoredField)) sortField = restoredField;
  if (direction === 'desc') sortDirection = direction;
} catch { /* Use default sort preferences. */ }
if (!integration) updateSortMenu();
try {
  if (!panel) setTheme(localStorage.getItem('lego-wishlist-theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
  setView(localStorage.getItem('lego-wishlist-view') === 'list' ? 'list' : 'grid');
  const synced = JSON.parse(localStorage.getItem(syncStorageKey) || 'null');
  const saved = localStorage.getItem(storageKey);
  if (synced && Array.isArray(synced.items) && Array.isArray(synced.pending)) {
    items = synced.items;
    syncState = { scope: synced.scope, pending: synced.pending };
  } else if (saved !== null) {
    items = JSON.parse(saved);
  } else if (hasLocalCatalogue) {
    const response = await fetch('./api/seed');
    if (!response.ok) throw Error('Could not load the wishlist.');
    persist(await response.json());
  }
  if (!Array.isArray(items)) throw Error('Invalid saved wishlist.');
  items = items.map(normalizeItem);
  setEditingEnabled(!panel);
  if (!hasLocalCatalogue) {
    if (syncState.scope) {
      items = [];
    }
    import('./wishlist-account.js?v=10').then(module => {
      accountApi = module;
      if (integration) {
        integration.connectSignIn(async () => {
          const { user } = await module.signInToWishlist();
          if (accountUser === user && !wishlistRole) accountChanged(user);
        }, module.exitWishlist);
      }
      return module.watchAccount(accountChanged);
    }).catch(error => {
      syncStatus.textContent = error.message;
      integration?.setAccess({ message: 'Google sign-in is unavailable. Reload the page to try again.' });
    });
  }
} catch {
  items = [];
  $('#notice').textContent = 'The wishlist could not be loaded. Reload to try again.';
}
if (integration) integration.connect({
  render,
  pager,
  selectionBar: wishlistSelectionBar,
  get selectionView() { return selectionView; },
  setSelectionView(view) {
    selectionView = view;
    render();
  },
  clearSelection: clearWishlistSelection,
  setStorage(active) {
    if (active === Boolean(storageMode)) return;
    if (editor.open) editor.close();
    clearWishlistSelection();
    const inputs = [...typeFilters, $('#priority-filter')];
    if (integration) {
      const forSaleFilter = $('#for-sale-filter');
      forSaleFilter.checked = false;
      forSaleFilter.closest('label').hidden = !active;
      $('#priority-filter').closest('label').hidden = active;
    }
    if (active) {
      const session = {
        filters: inputs.map(input => input.checked),
        themes: [...selectedThemes],
        query: $('#search').value,
        tagFilters: [
          { field: 'status', title: 'Status', selected: new Set() },
          { field: 'location', title: 'Locations', selected: new Set() }
        ],
        items: [],
        status: 'Loading Storage…'
      };
      storageMode = session;
      inputs.forEach(input => { input.checked = input.value === 'sets'; });
      selectedThemes.clear();
      $('#search').value = '';
      accountApi.syncAccount(accountUser, { storage: true, pending: [], legacy: [] }).then(({ items, scope }) => {
        if (storageMode !== session) return;
        session.items = items;
        session.scope = scope;
        session.status = '';
        render();
      }).catch(() => {
        if (storageMode !== session) return;
        session.status = 'Storage couldn’t load';
        render();
      });
    } else {
      inputs.forEach((input, index) => { input.checked = storageMode.filters[index]; });
      selectedThemes.clear();
      storageMode.themes.forEach(theme => selectedThemes.add(theme));
      $('#search').value = storageMode.query;
      storageMode = undefined;
    }
    render();
  },
  get sort() { return { field: sortField === 'price' ? 'value' : sortField, direction: sortDirection }; },
  setSort(field, direction) {
    sortField = field === 'value' ? 'price' : field;
    sortDirection = direction;
    saveWishlistSort();
  },
  clearFilters() {
    for (const input of [...typeFilters, $('#priority-filter'), $('#for-sale-filter')]) input.checked = false;
    selectedThemes.clear();
    for (const { selected } of storageMode?.tagFilters ?? []) selected.clear();
  }
});
else {
  window.collectorCatalogue.setupFilterPin($('#theme-sidebar'));
  window.collectorCatalogue.setupPageSize($('#cataloguePageIndicator'), render);
}
switchSection();
