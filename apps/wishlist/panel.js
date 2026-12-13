const link = document.getElementById('wishlistLink');
const topbar = link.closest('.topbar');
const title = topbar.querySelector('.brand-name');
const accent = topbar.querySelector('.brand-accent');
const originalTitle = title.textContent;
const originalAccent = accent.textContent;
const panel = document.getElementById('collectorWishlist');
const wishlistPath = '/wishlist/';
const search = document.getElementById('search');
const results = document.getElementById('catalogue');
const collectionFilters = document.querySelector('.filter-collection');
const tags = document.getElementById('tagFilters');
const tagTitle = document.querySelector('.brickset-tag-static-title');
const tagButton = document.getElementById('bricksetDefaultTagButton');
const collectionRender = render;
const collectionRenderFilters = renderFilters;
let catalogueUrl = history.state?.catalogueUrl || (isWishlist() ? '/' : location.href);
let mounted, wishlistSource, collectionState;

render = () => isWishlist() ? wishlistSource?.render() : collectionRender();
renderFilters = () => { if (!isWishlist()) collectionRenderFilters(); };

function showWishlistSurface(root) {
  const addButton = document.getElementById('addFigure');
  const standalone = root.querySelector('main');
  const filters = [...standalone.querySelectorAll('.catalogue-options label')];
  const status = standalone.querySelector('.select-control');
  status.classList.add('sort-control', 'wishlist-status-control');
  const select = status.querySelector('select');
  select.classList.add('sort-menu-toggle');
  select.setAttribute('aria-label', 'Filter by status');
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
    find(selector) { return [...messages, select, ...filters.map(label => label.firstElementChild)].find(element => element.matches(selector)); },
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
      document.querySelector('.results-controls .sort-control').before(status);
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
      status.remove();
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

function isWishlist() {
  return /^\/wishlist(?:\/|\/index\.html)?$/.test(location.pathname);
}

function mountPanel() {
  if (mounted) return mounted;
  const root = panel.attachShadow({ mode: 'open' });
  root.append(document.getElementById('collectorWishlistTemplate').content.cloneNode(true));
  const stylesheet = document.createElement('link');
  stylesheet.rel = 'stylesheet';
  stylesheet.href = '/wishlist/style.css?v=38';
  const shared = stylesheet.cloneNode();
  shared.href = '/catalogue-ui.css?v=2';
  root.prepend(shared, stylesheet);
  surface = showWishlistSurface(root);
  window.collectorCatalogue.wishlist = {
    find: selector => surface.find(selector),
    connect: source => { wishlistSource = source; }
  };
  mounted = import('/wishlist/app.js?v=32');
  return mounted;
}

function renderRoute({ scroll = false } = {}) {
  const open = isWishlist();
  const wasOpen = document.body.classList.contains('wishlist-source');
  topbar.classList.toggle('wishlist-view', open);
  title.textContent = open ? 'DATABASE MANAGER' : originalTitle;
  accent.textContent = open ? 'WISHLIST' : originalAccent;
  document.body.classList.toggle('wishlist-source', open);
  panel.hidden = !open;
  if (!open) catalogueUrl = location.href;
  link.href = open ? catalogueUrl : wishlistPath;
  const label = open ? 'Back to collection' : 'Open Wishlist';
  link.setAttribute('aria-label', label);
  link.title = label;
  link.dataset.menuLabel = open ? label : 'Wishlist';
  if (open) link.setAttribute('aria-current', 'page');
  else link.removeAttribute('aria-current');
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

link.addEventListener('click', event => {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  history.pushState({ catalogueUrl }, '', link.href);
  renderRoute({ scroll: true });
});
window.addEventListener('popstate', () => renderRoute());
document.getElementById('collectionMenu').addEventListener('click', event => {
  if (!isWishlist() || !event.target.closest('button[data-collection]') || event.target.closest('[data-rename-collection], [data-delete-collection]')) return;
  history.pushState({ catalogueUrl }, '', catalogueUrl);
  renderRoute({ scroll: true });
}, true);

renderRoute();
