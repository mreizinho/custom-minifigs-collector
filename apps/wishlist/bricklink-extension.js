import { maxCatalogueFileSize } from './bricklink-catalogue.js?v=1';

const extensionId = 'cdcopfjiiolgpmdaddmjlgpbgleekjcc';

function requestExport(runtime) {
  return new Promise(resolve => {
    try {
      runtime.sendMessage(extensionId, { type: 'collector-bricklink-export-v1' }, result => {
        resolve(runtime.lastError ? null : result);
      });
    } catch {
      resolve(null);
    }
  });
}

export async function fetchBrickLinkExport() {
  const runtime = globalThis.chrome?.runtime;
  let response = runtime?.sendMessage ? await requestExport(runtime) : null;
  if (!response && runtime?.sendMessage) {
    // Edge can expose the messaging API before an extension has finished starting.
    await new Promise(resolve => setTimeout(resolve, 300));
    response = await requestExport(runtime);
  }
  if (!response) {
    throw Error('Load the Collector BrickLink extension in Edge, then reload Wishlist.');
  }
  if (response.error === 'sign-in') {
    throw Object.assign(Error('Sign in to BrickLink in this Edge profile, then click Update again.'), { code: 'bricklink-sign-in' });
  }
  if (response.error === 'too-large') throw Error('BrickLink returned an export over 5 MB.');
  if (response.error === 'invalid-export') throw Error('BrickLink returned a web page. Check your BrickLink sign-in and try again.');
  if (typeof response.exportBase64 !== 'string') {
    const status = Number.isInteger(response.status) ? ` (HTTP ${response.status})` : '';
    throw Error(`The BrickLink export could not be downloaded${status}. Try again.`);
  }
  if (response.exportBase64.length > 4 * Math.ceil(maxCatalogueFileSize / 3)) {
    throw Error('BrickLink returned an export over 5 MB.');
  }
  const bytes = Uint8Array.from(atob(response.exportBase64), character => character.charCodeAt(0));
  if (bytes.length > maxCatalogueFileSize) throw Error('BrickLink returned an export over 5 MB.');
  return bytes;
}
