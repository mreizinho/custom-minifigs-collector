export function removeEdgeBackground({ data, width, height }) {
  const visited = new Uint8Array(width * height);
  const queue = new Uint32Array(visited.length);
  let end = 0;
  let changed = false;

  function visit(index) {
    if (visited[index]) return;
    visited[index] = 1;
    const offset = index * 4;
    const alpha = data[offset + 3];
    if (alpha) {
      const darkest = Math.min(data[offset], data[offset + 1], data[offset + 2]);
      const lightest = Math.max(data[offset], data[offset + 1], data[offset + 2]);
      if (darkest < 244 || lightest - darkest > 8) return;
      const nextAlpha = Math.round(alpha * Math.max(0, 250 - darkest) / 7);
      data[offset + 3] = nextAlpha;
      changed ||= nextAlpha !== alpha;
    }
    queue[end++] = index;
  }

  for (let x = 0; x < width; x++) {
    visit(x);
    visit((height - 1) * width + x);
  }
  for (let y = 0; y < height; y++) {
    visit(y * width);
    visit(y * width + width - 1);
  }
  for (let start = 0; start < end; start++) {
    const index = queue[start];
    const x = index % width;
    if (x > 0) visit(index - 1);
    if (x < width - 1) visit(index + 1);
    if (index >= width) visit(index - width);
    if (index + width < visited.length) visit(index + width);
  }
  return changed;
}

if (typeof document !== 'undefined') {
  const catalogue = document.querySelector('#catalogue, #items');
  const root = document.documentElement;
  const photoSelector = '.image-wrap > img';
  const attempted = new WeakMap();
  function syncCutoutPreference() {
    try { root.classList.toggle('grid-photo-cutouts-enabled', localStorage.getItem('minifig-photo-cutout') === 'true'); }
    catch { /* Leave the beta disabled when device storage is unavailable. */ }
  }
  syncCutoutPreference();
  window.addEventListener('storage', event => {
    if (event.key === 'minifig-photo-cutout' || event.key === null) syncCutoutPreference();
  });
  const enabled = () => root.classList.contains('grid-photo-cutouts-enabled') && (catalogue.id === 'catalogue'
    ? document.body.matches('.dark:not(.dark-white-photos)') && !catalogue.classList.contains('list')
    : root.dataset.theme === 'dark' && catalogue.dataset.view !== 'list');

  async function preparePhoto(image) {
    const src = image.currentSrc || image.src;
    if (attempted.get(image) !== src) image.style.removeProperty('--grid-photo-cutout');
    if (!enabled() || !image.complete || !image.naturalWidth || image.matches('.fallback, .fallback-image, [hidden]')) return;
    if (attempted.get(image) === src) return;
    attempted.set(image, src);
    try {
      const readable = new Image();
      readable.crossOrigin = 'anonymous';
      readable.referrerPolicy = image.referrerPolicy;
      readable.src = src;
      try {
        await readable.decode();
      } catch (error) {
        const driveFile = /^https:\/\/lh3\.googleusercontent\.com\/d\/([\w-]{20,})(?:=|\?|$)/.exec(src);
        if (!driveFile) throw error;
        readable.src = 'https://cmcollector-reminders.mreizinho.workers.dev/image/' + driveFile[1];
        await readable.decode();
      }
      if (!enabled() || !image.isConnected || (image.currentSrc || image.src) !== src) {
        if (attempted.get(image) === src) attempted.delete(image);
        return;
      }
      const canvas = document.createElement('canvas');
      const scale = Math.min(1, 512 / Math.max(readable.naturalWidth, readable.naturalHeight));
      canvas.width = Math.max(1, Math.round(readable.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(readable.naturalHeight * scale));
      const context = canvas.getContext('2d');
      context.drawImage(readable, 0, 0, canvas.width, canvas.height);
      const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
      if (removeEdgeBackground(pixels)) {
        context.putImageData(pixels, 0, 0);
        image.style.setProperty('--grid-photo-cutout', `url("${canvas.toDataURL()}")`);
      }
    } catch {
      // Keep the original photo if its host prevents reading pixels.
    }
  }

  const update = () => {
    if (enabled()) catalogue.querySelectorAll(photoSelector).forEach(preparePhoto);
  };
  catalogue.addEventListener('load', event => {
    if (event.target.matches?.(photoSelector)) preparePhoto(event.target);
  }, true);
  const observer = new MutationObserver(update);
  observer.observe(catalogue, { childList: true, attributes: true, attributeFilter: ['class', 'data-view'] });
  observer.observe(document.body, { attributes: true, attributeFilter: ['class'] });
  observer.observe(root, { attributes: true, attributeFilter: ['class', 'data-theme'] });
  update();
}
