import { cp, mkdir, rm, readFile, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outputDirectory = path.join(projectRoot, 'dist');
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
  'google-access.js',
  'brickset-collection.js',
  'brickset-photo-recovery.js',
  'brickset-collection.css',
  'demo-catalogue.js',
  'assets/demo',
  'firebase-sync.js',
  'collector-auth.js',
  'wishlist-bricklink.html',
  'wishlist-bricklink.js',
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
    force: true
  });
}

// Pin the Wishlist release that shares Collector's auth origin. Ship only its public browser files.
const wishlistRevision = '71bfcd3acb1d527410fe5cc0ae1bf7f6b7f7b0a8';
const wishlistDirectory = path.join(outputDirectory, 'wishlist');
await mkdir(wishlistDirectory);
await Promise.all(['index.html', 'app.js', 'wishlist-account.js', 'style.css', 'figure.svg', 'recent-minifigs.json'].map(async filename => {
  let contents;
  try {
    contents = execFileSync('git', ['-C', path.join(projectRoot, 'wishlist'), 'show', `${wishlistRevision}:${filename}`], {
      stdio: ['ignore', 'pipe', 'pipe']
    });
  } catch {
    const url = `https://raw.githubusercontent.com/mreizinho/wishlist/${wishlistRevision}/${filename}`;
    const response = await fetch(url, { signal: AbortSignal.timeout(20000) });
    if (!response.ok) throw new Error(`Could not build Wishlist asset ${filename} (${response.status})`);
    contents = Buffer.from(await response.arrayBuffer());
  }
  if (filename === 'index.html') contents = contents.toString('utf8').replace('<head>', '<head>\n  <base href="/wishlist/">');
  await writeFile(path.join(wishlistDirectory, filename), contents);
}));

// The install and Ferdium entry points share the root app and origin data.
const appHtml = await readFile(path.join(outputDirectory, 'index.html'), 'utf8');
for (const platform of ['mobile', 'desktop', 'ferdium']) {
  const directory = path.join(outputDirectory, platform);
  await mkdir(directory, { recursive: true });
  let html = appHtml.replace('<head>', '<head>\n  <base href="/">');
  if (platform !== 'ferdium') {
    html = html.replace('/manifest-desktop.webmanifest', `/manifest-${platform}.webmanifest`);
  }
  if (platform === 'desktop') {
    html = html.replace('</head>', '  <link rel="stylesheet" href="/desktop-window.css?v=20261120-04">\n  <script src="/desktop-window.js?v=20261120-02" defer></script>\n</head>')
      .replace('<body>', '<body>\n  <div id="desktopWindowTitlebar" aria-label="Application title bar" hidden><img src="/lego-head.svg?v=3#outline" alt=""><span class="desktop-window-title">Custom Minifigs <span class="desktop-window-accent">Collector</span></span></div>');
  }
  await writeFile(path.join(directory, 'index.html'), html);
}
console.log(`Static production site created at ${outputDirectory}`);
