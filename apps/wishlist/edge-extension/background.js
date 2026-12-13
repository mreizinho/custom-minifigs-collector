const exportUrl = 'https://www.bricklink.com/catalogDownload.asp?a=a&viewType=0&itemType=M&downloadType=T';
const maxExportBytes = 5_000_000;
let download;

async function fetchExport() {
  const response = await fetch(exportUrl, {
    credentials: 'include',
    redirect: 'manual',
    cache: 'no-store',
    signal: AbortSignal.timeout(25000)
  });
  if (response.type === 'opaqueredirect' || response.status === 401) {
    return { error: 'sign-in' };
  }
  if (!response.ok) return { error: 'unavailable', status: response.status };
  const html = response.headers.get('content-type')?.toLowerCase().includes('text/html');
  const attachment = /^attachment\b/i.test(response.headers.get('content-disposition') || '');
  if (!response.body || (html && !attachment)) {
    return { error: 'invalid-export' };
  }

  const reader = response.body.getReader();
  const parts = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxExportBytes) {
      await reader.cancel();
      return { error: 'too-large' };
    }
    for (let offset = 0; offset < value.length; offset += 16384) {
      parts.push(String.fromCharCode(...value.subarray(offset, offset + 16384)));
    }
  }
  return { exportBase64: btoa(parts.join('')) };
}

chrome.runtime.onMessageExternal.addListener((message, sender, sendResponse) => {
  if (message?.type !== 'collector-bricklink-export-v1' || sender.origin !== 'https://cmcollector.com'
    || !/^https:\/\/cmcollector\.com\/wishlist\/(?:index\.html)?(?:[?#]|$)/.test(sender.url || '')
    || sender.frameId !== 0) return;

  download ||= fetchExport().catch(() => ({ error: 'unavailable' })).finally(() => { download = undefined; });
  download.then(sendResponse);
  return true;
});
