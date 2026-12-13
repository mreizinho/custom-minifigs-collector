const link = document.getElementById('wishlistLink');
const topbar = link.closest('.topbar');
const title = topbar.querySelector('.brand-name');
const accent = topbar.querySelector('.brand-accent');
const originalTitle = title.textContent;
const originalAccent = accent.textContent;
const panel = document.getElementById('collectorWishlist');
const catalogue = document.querySelector('main');
const wishlistPath = '/wishlist/';
let catalogueUrl = history.state?.catalogueUrl || (isWishlist() ? '/' : location.href);
let mounted;

function isWishlist() {
  return /^\/wishlist(?:\/|\/index\.html)?$/.test(location.pathname);
}

function mountPanel() {
  if (mounted) return mounted;
  const root = panel.attachShadow({ mode: 'open' });
  root.append(document.getElementById('collectorWishlistTemplate').content.cloneNode(true));
  const stylesheet = document.createElement('link');
  stylesheet.rel = 'stylesheet';
  stylesheet.href = '/wishlist/style.css?v=37';
  const shared = stylesheet.cloneNode();
  shared.href = '/catalogue-ui.css?v=2';
  root.prepend(shared, stylesheet);
  mounted = import('/wishlist/app.js?v=31');
  return mounted;
}

function renderRoute({ scroll = false } = {}) {
  const open = isWishlist();
  topbar.classList.toggle('wishlist-view', open);
  title.textContent = open ? 'DATABASE MANAGER' : originalTitle;
  accent.textContent = open ? 'WISHLIST' : originalAccent;
  catalogue.hidden = open;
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
  if (open) mountPanel().catch(() => {
    panel.shadowRoot.querySelector('#spreadsheet-status').textContent = 'Wishlist could not load. Reload Collector to try again.';
  });
  window.dispatchEvent(new CustomEvent('collector-wishlist-route'));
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
});

renderRoute();
