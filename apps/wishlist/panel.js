const link = document.getElementById('wishlistLink');
const storage = document.createElement('button');
storage.id = 'wishlistStorage';
storage.type = 'button';
storage.disabled = true;
storage.setAttribute('aria-pressed', 'false');
storage.setAttribute('aria-label', 'Storage');
storage.title = 'Open Storage Locations';
storage.dataset.menuLabel = storage.title;
storage.innerHTML = '<span class="material-symbols-rounded" aria-hidden="true">inventory_2</span>';
const exit = document.createElement('button');
exit.id = 'wishlistExit';
exit.type = 'button';
exit.setAttribute('aria-label', 'Back to collections');
exit.title = 'Back to collections';
exit.dataset.menuLabel = 'Back to collections';
exit.innerHTML = '<span class="material-symbols-rounded" aria-hidden="true">undo</span>';
const theme = document.getElementById('theme');
const topbar = link.closest('.topbar');
const title = topbar.querySelector('.brand-name');
const accent = topbar.querySelector('.brand-accent');
const originalTitle = title.textContent;
const originalAccent = accent.textContent;
const panel = document.getElementById('collectorWishlist');
const farewell = document.getElementById('wishlistFarewellTitle');
const farewellSignOut = document.getElementById('wishlistFarewellSignOut');
const farewellStatus = document.getElementById('wishlistFarewellStatus');
const accessStatus = document.getElementById('wishlistAccessStatus');
const googleSignIn = document.getElementById('wishlistGoogleSignIn');
const ownerSettings = document.getElementById('wishlistOwnerSettings');
const demoBadge = document.getElementById('demoBadge');
const viewerBadge = document.createElement('span');
viewerBadge.className = 'demo-badge';
viewerBadge.textContent = 'VIEWER';
viewerBadge.hidden = true;
demoBadge.after(viewerBadge);
let wishlistAccess = {};
let signOutViewer;
let storageActive = false;

function updateAccess() {
  const { role, message, signIn, settings } = wishlistAccess;
  const exited = isWishlist() && history.state?.wishlistFarewell === true;
  storage.disabled = role !== 'owner';
  if (storage.disabled) setStorage(false);
  farewellSignOut.hidden = !exited || role !== 'viewer';
  document.documentElement.classList.toggle('wishlist-farewell', exited);
  document.documentElement.classList.toggle('wishlist-locked', isWishlist() && (!role || exited));
  const viewer = isWishlist() && !exited && role === 'viewer';
  document.body.classList.toggle('wishlist-viewer', viewer);
  viewerBadge.hidden = !viewer;
  const exitLabel = viewer ? 'Exit Wishlist' : 'Back to collections';
  exit.setAttribute('aria-label', exitLabel);
  exit.title = exit.dataset.menuLabel = exitLabel;
  exit.firstElementChild.textContent = viewer ? 'logout' : 'undo';
  accessStatus.textContent = message || 'Checking your Google sign-in…';
  googleSignIn.disabled = !signIn;
  ownerSettings.hidden = !settings;
}

ownerSettings.onclick = () => document.getElementById('settingsToggle').click();
const search = document.getElementById('search');
const results = document.getElementById('catalogue');
const collectionFilters = document.querySelector('.filter-collection');
const tags = document.getElementById('tagFilters');
const tagTitle = document.querySelector('.brickset-tag-static-title');
const tagButton = document.getElementById('bricksetDefaultTagButton');
const collectionRender = render;
const collectionRenderFilters = renderFilters;
let catalogueUrl = history.state?.catalogueUrl || (isWishlistPath() ? '/' : location.href);
let mounted, wishlistSource, collectionState;

render = () => isWishlist() ? wishlistSource?.render() : collectionRender();
renderFilters = () => { if (!isWishlist()) collectionRenderFilters(); };

function showWishlistSurface(root) {
  const addButton = document.getElementById('addFigure');
  const standalone = root.querySelector('main');
  const filters = [...standalone.querySelectorAll('.catalogue-options label')];
  const oldLabels = [...collectionFilters.querySelectorAll('label')];
  filters.forEach(label => label.classList.remove('priority-filter'));
  const sortBrand = document.querySelector('#sortMenu [data-sort-field="brand"]');
  const sortValue = document.querySelector('#sortMenu [data-sort-field="value"]');
  const messages = ['#spreadsheet-status', '#collector-settings', '#notice'].map(id => standalone.querySelector(id));
  standalone.replaceChildren();
  return {
    find(selector) { return [...messages, ...filters.map(label => label.firstElementChild)].find(element => element.matches(selector)); },
    enter(source) {
      collectionState = {
        sortField, sortDirection, query: search.value, placeholder: search.placeholder,
        tagTitle: tagTitle.textContent, tagButtonHidden: tagButton.hidden,
        tags: [...tags.childNodes], tagsHidden: tags.parentElement.hidden,
        addTitle: addButton.title, addLabel: addButton.getAttribute('aria-label'), disabled: addButton.disabled
      };
      oldLabels.forEach(label => label.remove());
      collectionFilters.append(...filters);
      tags.replaceChildren();
      tags.removeAttribute('data-themes');
      tagTitle.textContent = 'Themes & Tags';
      tagTitle.hidden = false;
      tagButton.hidden = true;
      sortBrand.hidden = true;
      sortValue.textContent = 'Price';
      document.querySelector('.results-summary').append(...messages);
      search.placeholder = 'Search name, ID or theme…';
      sortField = source.sort.field;
      sortDirection = source.sort.direction;
      window.collectorCatalogue.source = source;
      results.after(source.pager);
      document.body.append(source.selectionBar);
      updateSortMenu();
    },
    leave() {
      filters.forEach(label => label.remove());
      collectionFilters.append(...oldLabels);
      tags.replaceChildren(...collectionState.tags);
      tags.parentElement.hidden = collectionState.tagsHidden;
      tagTitle.textContent = collectionState.tagTitle;
      tagButton.hidden = collectionState.tagButtonHidden;
      sortBrand.hidden = false;
      sortValue.textContent = 'Value';
      messages.forEach(element => element.remove());
      search.value = collectionState.query;
      search.placeholder = collectionState.placeholder;
      sortField = collectionState.sortField;
      sortDirection = collectionState.sortDirection;
      addButton.disabled = collectionState.disabled;
      addButton.title = collectionState.addTitle;
      addButton.setAttribute('aria-label', collectionState.addLabel);
      wishlistSource.pager.remove();
      wishlistSource.clearSelection();
      wishlistSource.selectionBar.remove();
      window.collectorCatalogue.source = undefined;
      collectionState = undefined;
      updateSortMenu();
      renderFilters();
      render();
    }
  };
}
let surface;

function setStorage(active) {
  if (active === storageActive || !collectionState) return;
  storageActive = active;
  storage.title = active ? 'Close Storage' : 'Open Storage Locations';
  storage.dataset.menuLabel = storage.title;
  storage.setAttribute('aria-pressed', String(active));
  title.textContent = active ? 'STORAGE' : 'WISHLIST';
  accent.textContent = active ? 'LOCATIONS' : 'MANAGER';
  accent.dataset.accentLabel = accent.textContent;
  wishlistSource.setStorage(active);
}

storage.onclick = () => {
  if (!isWishlist() || storage.disabled) return;
  closeHeaderMenu();
  setStorage(!storageActive);
};

function isWishlistPath() {
  return /^\/wishlist(?:\/|\/index\.html)?$/.test(location.pathname);
}

function isWishlist() {
  return isWishlistPath() || history.state?.wishlistOpen === true;
}

function mountPanel() {
  if (mounted) return mounted;
  const root = panel.attachShadow({ mode: 'open' });
  root.append(document.getElementById('collectorWishlistTemplate').content.cloneNode(true));
  const stylesheet = document.createElement('link');
  stylesheet.rel = 'stylesheet';
  stylesheet.href = '/wishlist/style.css?v=125';
  const shared = stylesheet.cloneNode();
  shared.href = '/catalogue-ui.css?v=26';
  root.prepend(shared, stylesheet);
  surface = showWishlistSurface(root);
  window.collectorCatalogue.wishlist = {
    find: selector => surface.find(selector),
    connect: source => { wishlistSource = source; },
    setAccess(access) { wishlistAccess = access; updateAccess(); },
    setOwner({ name, photo: url }) {
      if (name) document.getElementById('wishlistInvitationTitle').textContent = name + ' wants to share something with you';
      if (!url) return;
      const photo = document.getElementById('wishlistOwnerPhoto');
      const larger = new URL(url);
      larger.pathname = larger.pathname.replace(/=[^/]+$/, '') + '=s256-c';
      photo.onload = () => { photo.hidden = false; };
      photo.onerror = () => { photo.onerror = null; photo.src = url; };
      photo.src = larger.href;
    },
    connectSignIn(signIn, signOut) {
      signOutViewer = signOut;
      googleSignIn.onclick = async () => {
        googleSignIn.disabled = true;
        try { await signIn(); }
        catch { accessStatus.textContent = 'Google sign-in didn’t finish. Try again.'; }
        finally { if (wishlistAccess.signIn) googleSignIn.disabled = false; }
      };
    }
  };
  mounted = import('/wishlist/app.js?v=120');
  return mounted;
}

function renderRoute({ scroll = false } = {}) {
  const open = isWishlist();
  if (!open) setStorage(false);
  const wasOpen = document.body.classList.contains('wishlist-source');
  if (open !== wasOpen) {
    closeCollectionMenu();
    if (open) {
      theme.before(storage);
      theme.after(exit);
    } else {
      storage.remove();
      exit.remove();
    }
  }
  title.textContent = open ? (storageActive ? 'STORAGE' : 'WISHLIST') : originalTitle;
  accent.textContent = open ? (storageActive ? 'LOCATIONS' : 'MANAGER') : originalAccent;
  accent.dataset.accentLabel = accent.textContent;
  document.body.classList.toggle('wishlist-source', open);
  secretSearchTooltip.toggleAttribute('inert', open);
  if (open !== wasOpen) {
    closeAccentPicker();
    setRecentCustom(savedCustomAccent());
    applyAccent(savedAccent());
  }
  panel.hidden = !open;
  updateAccess();
  if (!open) catalogueUrl = location.href;
  if (scroll) window.scrollTo({ top: 0, behavior: 'instant' });
  closeSortMenu();
  if (open) {
    if (!collectionState) {
      results.replaceChildren();
      document.getElementById('resultCount').textContent = 'Loading wishlist…';
      document.getElementById('empty').hidden = true;
    }
    mountPanel().then(() => {
      if (!isWishlist()) return;
      if (!collectionState) surface.enter(wishlistSource);
      window.dispatchEvent(new CustomEvent('collector-wishlist-route'));
    }).catch(() => {
      if (isWishlist()) accessStatus.textContent = 'Wishlist could not load. Reload the page to try again.';
    });
  } else {
    if (collectionState) surface.leave();
    else if (wasOpen) render();
    window.dispatchEvent(new CustomEvent('collector-wishlist-route'));
  }
}

function setWishlistOpen(open) {
  const url = !open && isWishlistPath() ? catalogueUrl : null;
  history.pushState({ ...history.state, catalogueUrl, wishlistOpen: open, wishlistFarewell: false }, '', url);
  renderRoute({ scroll: true });
}

link.addEventListener('click', event => {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  setWishlistOpen(true);
});
exit.addEventListener('click', () => {
  closeHeaderMenu();
  if (wishlistAccess.role === 'viewer') {
    history.replaceState({ ...history.state, wishlistFarewell: true }, '');
    farewellStatus.textContent = '';
    updateAccess();
    farewell.focus({ preventScroll: true });
    return;
  }
  setWishlistOpen(false);
  const control = link.getClientRects().length ? link : document.getElementById('mobileMenuToggle');
  control?.focus({ preventScroll: true });
});
farewellSignOut.onclick = async () => {
  farewellSignOut.disabled = true;
  try {
    await signOutViewer();
    farewellStatus.textContent = 'You’ve signed out.';
    farewell.focus({ preventScroll: true });
  } catch {
    farewellStatus.textContent = 'Could not sign out. Try again.';
  } finally {
    farewellSignOut.disabled = false;
  }
};
window.addEventListener('popstate', () => renderRoute());

renderRoute();
