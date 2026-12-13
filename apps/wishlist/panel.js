const link = document.getElementById('wishlistLink');
const exit = document.createElement('button');
exit.id = 'wishlistExit';
exit.type = 'button';
exit.setAttribute('aria-label', 'Back to collections');
exit.title = 'Back to collections';
exit.dataset.menuLabel = 'Back to collections';
exit.innerHTML = '<span class="material-symbols-rounded" aria-hidden="true">logout</span>';
const theme = document.getElementById('theme');
const collectionToggle = document.getElementById('collectionToggle');
const collectionIcon = collectionToggle.querySelector('.material-symbols-rounded');
const collectionControl = collectionToggle.parentElement;
const collectionPosition = collectionControl.nextElementSibling;
const topbar = link.closest('.topbar');
const title = topbar.querySelector('.brand-name');
const accent = topbar.querySelector('.brand-accent');
const originalTitle = title.textContent;
const originalAccent = accent.textContent;
const panel = document.getElementById('collectorWishlist');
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
  const priority = document.createElement('button');
  priority.type = 'button';
  priority.dataset.sortField = 'priority';
  priority.textContent = 'Priority';
  priority.onclick = () => {
    sortField = 'priority';
    saveCatalogueSort();
    updateSortMenu();
    closeSortMenu();
    render();
  };
  const sortBrand = document.querySelector('#sortMenu [data-sort-field="brand"]');
  const sortValue = document.querySelector('#sortMenu [data-sort-field="value"]');
  const messages = ['#spreadsheet-status', '#collector-settings', '#notice'].map(id => standalone.querySelector(id));
  const footer = standalone.querySelector('.data-actions');
  standalone.replaceChildren(footer);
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
      tagTitle.textContent = 'Themes';
      tagTitle.hidden = false;
      tagButton.hidden = true;
      sortBrand.hidden = true;
      sortValue.textContent = 'Price';
      sortValue.after(priority);
      document.querySelector('.results-summary').append(...messages);
      search.placeholder = 'Search name, ID or theme…';
      sortField = source.sort.field;
      sortDirection = source.sort.direction;
      window.collectorCatalogue.source = source;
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
      priority.remove();
      messages.forEach(element => element.remove());
      search.value = collectionState.query;
      search.placeholder = collectionState.placeholder;
      sortField = collectionState.sortField;
      sortDirection = collectionState.sortDirection;
      addButton.disabled = collectionState.disabled;
      addButton.title = collectionState.addTitle;
      addButton.setAttribute('aria-label', collectionState.addLabel);
      window.collectorCatalogue.source = undefined;
      collectionState = undefined;
      updateSortMenu();
      renderFilters();
      render();
    }
  };
}
let surface;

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
  stylesheet.href = '/wishlist/style.css?v=77';
  const shared = stylesheet.cloneNode();
  shared.href = '/catalogue-ui.css?v=6';
  root.prepend(shared, stylesheet);
  surface = showWishlistSurface(root);
  window.collectorCatalogue.wishlist = {
    find: selector => surface.find(selector),
    connect: source => { wishlistSource = source; }
  };
  mounted = import('/wishlist/app.js?v=65');
  return mounted;
}

function renderRoute({ scroll = false } = {}) {
  const open = isWishlist();
  const wasOpen = document.body.classList.contains('wishlist-source');
  if (open !== wasOpen) {
    closeCollectionMenu();
    if (open) theme.after(collectionControl, exit);
    else {
      collectionPosition.before(collectionControl);
      exit.remove();
    }
    collectionIcon.textContent = open ? 'warehouse' : 'collections_bookmark';
  }
  title.textContent = open ? 'WISHLIST' : originalTitle;
  accent.textContent = open ? 'MANAGER' : originalAccent;
  document.body.classList.toggle('wishlist-source', open);
  panel.hidden = !open;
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
      if (isWishlist()) document.getElementById('resultCount').textContent = 'Wishlist could not load. Reload Collector to try again.';
    });
  } else {
    if (collectionState) surface.leave();
    else if (wasOpen) render();
    window.dispatchEvent(new CustomEvent('collector-wishlist-route'));
  }
}

function setWishlistOpen(open) {
  const url = !open && isWishlistPath() ? catalogueUrl : null;
  history.pushState({ ...history.state, catalogueUrl, wishlistOpen: open }, '', url);
  renderRoute({ scroll: true });
}

link.addEventListener('click', event => {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  setWishlistOpen(true);
});
exit.addEventListener('click', () => {
  closeHeaderMenu();
  setWishlistOpen(false);
  const control = link.getClientRects().length ? link : document.getElementById('mobileMenuToggle');
  control?.focus({ preventScroll: true });
});
window.addEventListener('popstate', () => renderRoute());
document.getElementById('collectionMenu').addEventListener('click', event => {
  if (!isWishlist() || !event.target.closest('button[data-collection]') || event.target.closest('[data-rename-collection], [data-delete-collection]')) return;
  closeHeaderMenu();
  setWishlistOpen(false);
}, true);

renderRoute();
