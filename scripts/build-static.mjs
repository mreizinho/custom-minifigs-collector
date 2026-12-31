import { cp, mkdir, rm, readdir, readFile, stat, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outputDirectory = path.join(projectRoot, 'dist');
const deploymentBudgetBytes = 8_000_000;
const productionFiles = [
  'index.html',
  'manifest.webmanifest',
  'manifest-mobile.webmanifest',
  'manifest-desktop.webmanifest',
  'pwa-install.js',
  'pwa-theme.js',
  'pwa-theme.css',
  'pwa-splash.js',
  'pwa-splash.css',
  'desktop-window.js',
  'desktop-window.css',
  'desktop-scrollbars.css',
  'desktop-modal-chrome.js',
  'assets/splash',
  'icons',
  'app.js',
  'catalogue-ui.js',
  'catalogue-ui.css',
  'google-access.js',
  'brickset-collection.js',
  'brickset-photo-recovery.js',
  'grid-photo-cutout.mjs',
  'brickset-collection.css',
  'demo-catalogue.js',
  'assets/demo',
  'firebase-sync.js',
  'spreadsheet-usage.js',
  'collector-auth.js',
  'ferdium-access.js',
  'sign-in',
  'release-calendar.js',
  'OneSignalSDKWorker.js',
  'mobile-tag-behavior.js',
  'mobile-keyboard-dismiss.js',
  'date-time-format.js',
  'date-time-picker.js',
  'date-time-picker.css',
  'header.css',
  'palette.css',
  'styles.css',
  'release-calendar.css',
  'lego-head.svg',
  'notification-lego-head.png',
  'notification-lego-head-white.png',
  'color-picker-24.png',
  'lego-figure.svg',
  'lego-figure-dark.svg',
  'lego-figure-outline.svg',
  'lego-figure-outline-dark.svg',
  'privacy.html',
  'buymecoffee.png',
  'buymecoffee-inverted.png',
  'admin'
];

await rm(outputDirectory, { recursive: true, force: true });
await mkdir(outputDirectory, { recursive: true });

for (const entry of productionFiles) {
  await cp(path.join(projectRoot, entry), path.join(outputDirectory, entry), {
    recursive: true,
    force: true,
    // Keep the original demo PNGs in the repository and ship the WebP copies.
    filter: source => entry !== 'assets/demo' || path.extname(source) !== '.png'
  });
}

// Ship only Wishlist's public browser files.
const wishlistSource = path.join(projectRoot, 'apps', 'wishlist');
const wishlistDirectory = path.join(outputDirectory, 'wishlist');
await mkdir(wishlistDirectory);
await Promise.all([
  'app.js', 'panel.js', 'wishlist-account.js', 'bricklink-catalogue.js', 'wishlist-catalogue-store.js',
  'style.css', 'figure.svg', 'recent-minifigs.json'
].map(filename => cp(path.join(wishlistSource, filename), path.join(wishlistDirectory, filename))));
const wishlistHtml = await readFile(path.join(wishlistSource, 'index.html'), 'utf8');
function wishlistFragment(name) {
  const start = `<!-- collector:${name} -->`;
  const end = `<!-- /collector:${name} -->`;
  const from = wishlistHtml.indexOf(start);
  const to = wishlistHtml.indexOf(end);
  if (from < 0 || to < from) throw new Error(`Wishlist fragment missing: ${name}`);
  return wishlistHtml.slice(from + start.length, to).trim();
}
const wishlistDialogs = wishlistHtml.slice(wishlistHtml.indexOf('<dialog'), wishlistHtml.indexOf('</body>'));
const wishlistContents = `<main class="shell">
  ${wishlistFragment('messages')}
  <div class="catalogue-options">${wishlistFragment('filters')}</div>
</main>
${wishlistDialogs}`;
const collectorHtml = await readFile(path.join(outputDirectory, 'index.html'), 'utf8');
const appHtml = collectorHtml.replace('<head>', '<head>\n  <base href="/">')
  .replace('</body>', `<template id="collectorWishlistTemplate">\n${wishlistContents}</template>\n</body>`);
await writeFile(path.join(outputDirectory, 'index.html'), appHtml);
await writeFile(path.join(wishlistDirectory, 'index.html'), appHtml);

// The install and Ferdium entry points share the root app and origin data.
for (const platform of ['mobile', 'desktop', 'ferdium']) {
  const directory = path.join(outputDirectory, platform);
  await mkdir(directory, { recursive: true });
  let html = appHtml;
  if (platform !== 'ferdium') {
    html = html.replace('/manifest-desktop.webmanifest', `/manifest-${platform}.webmanifest`);
  }
  if (platform === 'desktop') {
    html = html.replace('</head>', '  <link rel="stylesheet" href="/desktop-window.css?v=20261120-04">\n  <script src="/desktop-window.js?v=20261120-02" defer></script>\n</head>')
      .replace('<body>', '<body>\n  <div id="desktopWindowTitlebar" aria-label="Application title bar" hidden><img src="/lego-head.svg?v=3#outline" alt=""><span class="desktop-window-title">Custom Minifigs <span class="desktop-window-accent">Collector</span></span></div>');
  }
  await writeFile(path.join(directory, 'index.html'), html);
}
const files = await readdir(outputDirectory, { recursive: true, withFileTypes: true });
const sizes = await Promise.all(files.filter(file => file.isFile()).map(async file =>
  (await stat(path.join(file.parentPath, file.name))).size
));
const deploymentBytes = sizes.reduce((total, size) => total + size, 0);
if (deploymentBytes > deploymentBudgetBytes) {
  throw new Error(`Production output is ${deploymentBytes} bytes, above the ${deploymentBudgetBytes}-byte Vercel storage budget. Review packaged assets before deploying.`);
}
console.log(`Static production site created at ${outputDirectory} (${deploymentBytes} bytes)`);
