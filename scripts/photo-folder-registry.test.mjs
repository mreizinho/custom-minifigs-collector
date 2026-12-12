import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
const registryCode = source.slice(source.indexOf('async function readPhotoFolderRows('), source.indexOf('const photoFolderDialog='));
const deleteCode = source.slice(source.indexOf('async function deleteCollection('), source.indexOf('\n}', source.indexOf('async function deleteCollection(')) + 2);

function fixture(rows, { folderError } = {}) {
  const writes = [], deletedFolders = [], counter = {};
  const context = vm.createContext({
    SHEET_ID: 'sheet', PHOTO_FOLDER_REGISTRY_SHEET: '_CollectorPhotoFolders',
    photoFolderRegistryCache: {}, photoFolderRegistrySheetId: 'sheet',
    COLLECTIONS: ['Star Wars', 'Military'], activeCollection: 'Star Wars',
    clean: value => String(value ?? '').trim(),
    ensurePhotoFolderRegistrySheet: async () => {},
    restoreSheetsAccess: async () => {},
    askConfirmation: async () => true,
    closeCollectionMenu() {},
    $: () => counter,
    localStorage: { setItem() {} },
    collectionSettingsInput: {},
    rebuildCollectionChoices() {},
    async deleteDriveFileStrict(folderId) {
      deletedFolders.push(folderId);
      if (folderError) throw Error(folderError);
    },
    async sheetsRequest(url, options) {
      if (options) {
        writes.push({ url, body: JSON.parse(options.body) });
        return { json: async () => ({}) };
      }
      if (url.includes('/values/')) return { json: async () => ({ values: rows }) };
      const sheets = ['Star Wars', 'Military', '_CollectorPhotoFolders'].map((title, sheetId) => ({ properties: { title, sheetId } }));
      return { json: async () => ({ sheets }) };
    }
  });
  vm.runInContext(registryCode + '\n' + deleteCode, context);
  return { context, writes, deletedFolders, counter };
}

test('writes the actual registry row after gaps and reuses a blank row for a new registration', async () => {
  const { context, writes } = fixture([['Star Wars', 'first'], [], ['Military', 'second']]);
  await context.savePhotoFolderRegistration('Military', 'updated');
  await context.savePhotoFolderRegistration('Misc', 'new');
  assert.match(decodeURIComponent(writes[0].url), /A4:B4/);
  assert.match(decodeURIComponent(writes[1].url), /A3:B3/);
});

test('deletes the tab and all matching registry rows together while preserving a shared folder', async () => {
  const { context, writes, deletedFolders } = fixture([['Star Wars', 'shared'], [], ['Military', 'shared'], ['MILITARY', 'shared']]);
  await context.deleteCollection('Military');
  assert.equal(writes.length, 1);
  const { requests } = writes[0].body;
  assert.equal(requests[0].deleteSheet.sheetId, 1);
  assert.deepEqual(requests.slice(1).map(request => request.updateCells.start.rowIndex), [3, 4]);
  assert.deepEqual(deletedFolders, []);
});

test('keeps the registry and collection list updated when Drive folder deletion fails', async () => {
  const { context, writes, counter } = fixture([['Military', 'folder']], { folderError: 'Access denied' });
  await context.deleteCollection('Military');
  assert.equal(writes[0].body.requests.length, 2);
  assert.equal(context.COLLECTIONS.includes('Military'), false);
  assert.match(counter.textContent, /photo folder could not be deleted/);
});
