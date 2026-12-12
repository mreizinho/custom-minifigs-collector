import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
const registryCode = source.slice(source.indexOf("const PHOTO_FOLDER_REGISTRY_SHEET="), source.indexOf('const photoFolderDialog='));
const deleteStart = source.indexOf('async function deleteCollection(');
const deleteCode = source.slice(deleteStart, source.indexOf('\n}', deleteStart) + 2);

function fixture({ photoFolders = {}, legacyRows = [], folderError, sheetError, cleanupError } = {}) {
  const operations = [], counter = {};
  const sheets = ['Star Wars', 'Military', '_CollectorPhotoFolders', '_CollectorSettings']
    .map((title, sheetId) => ({ properties: { title, sheetId, sheetType: 'GRID', hidden: sheetId >= 2 } }));
  const context = vm.createContext({
    SHEET_ID: 'sheet', SETTINGS_SHEET: '_CollectorSettings',
    window: {
      collectorFirebaseUser: 'user',
      collectorWorkbookPreferences: {
        async update(uid, spreadsheetId, { folder, remove }) {
          assert.equal(uid, 'user');
          assert.equal(spreadsheetId, 'sheet');
          if (folder) {
            operations.push(['register', folder.tabId, folder.folderId]);
            photoFolders[folder.tabId] = folder.folderId;
          }
          if (remove != null) {
            operations.push(['unregister', remove]);
            if (cleanupError) throw Error(cleanupError);
            delete photoFolders[remove];
          }
          return { photoFolders };
        }
      }
    },
    COLLECTIONS: ['Star Wars', 'Military'], activeCollection: 'Star Wars',
    canReadBricksetCollection: () => false,
    clean: value => String(value ?? '').trim(),
    restoreSheetsAccess: async () => {},
    askConfirmation: async () => true,
    closeCollectionMenu() {},
    $: () => counter,
    localStorage: { setItem() {} },
    collectionSettingsInput: {},
    queueWorkbookPreferencesSync() {},
    rebuildCollectionChoices() {},
    async deleteDriveFileStrict(folderId) {
      operations.push(['delete-folder', folderId]);
      if (folderError) throw Error(folderError);
    },
    async sheetsRequest(url, options) {
      if (options) {
        const { requests } = JSON.parse(options.body);
        assert.equal(requests.length, 1);
        operations.push(['delete-sheet', requests[0].deleteSheet.sheetId]);
        if (sheetError) throw Error(sheetError);
      }
      const values = url.includes('_CollectorPhotoFolders') ? legacyRows :
        [[JSON.stringify({ settings: { 'minifig-view': 'list' } }), JSON.stringify({
          collections: { Military: { accent: '#aabbcc', updatedAt: 123 } }
        })]];
      return { json: async () => ({ sheets, values }) };
    }
  });
  vm.runInContext(registryCode + '\n' + deleteCode, context);
  return { context, operations, counter, sheets };
}

test('migrates only living tabs and keeps tab ID zero', async () => {
  const { context, sheets } = fixture({ legacyRows: [
    ['Star Wars', 'folder-star-wars'],
    ['Deleted', 'folder-deleted'],
    ['military', 'folder-military'],
    ['Military', 'duplicate-folder'],
    ['_CollectorSettings', 'folder-internal']
  ] });
  const legacy = await context.readLegacyWorkbookPreferences('https://sheets.example', sheets);
  assert.deepEqual({ ...legacy.photoFolders }, { 0: 'folder-star-wars', 1: 'folder-military' });
  assert.equal(legacy.accents[1].accent, '#aabbcc');
  assert.equal(legacy.settings['minifig-view'], 'list');
});

test('registers against the stable tab ID and resolves a renamed tab', async () => {
  const { context, operations, sheets } = fixture();
  await context.savePhotoFolderRegistration('Military', 'folder-military');
  assert.deepEqual(operations, [['register', '1', 'folder-military']]);
  sheets[1].properties.title = 'Army';
  assert.deepEqual({ ...await context.loadPhotoFolderRegistry() }, { Army: 'folder-military' });
});

test('unregisters after sheet deletion and preserves a shared folder', async () => {
  const { context, operations } = fixture({ photoFolders: { 0: 'shared', 1: 'shared' } });
  await context.deleteCollection('Military');
  assert.deepEqual(operations, [['delete-sheet', 1], ['unregister', '1']]);
});

test('leaves the registry and folder intact if the spreadsheet rejects deletion', async () => {
  const { context, operations } = fixture({ photoFolders: { 1: 'folder' }, sheetError: 'Access denied' });
  await context.deleteCollection('Military');
  assert.deepEqual(operations, [['delete-sheet', 1]]);
  assert.ok(context.COLLECTIONS.includes('Military'));
});

test('removes the deleted collection from the UI even if cleanup fails', async () => {
  for (const options of [{ folderError: 'Access denied' }, { cleanupError: 'Offline' }]) {
    const { context, operations, counter } = fixture({ photoFolders: { 1: 'folder' }, ...options });
    await context.deleteCollection('Military');
    assert.deepEqual(operations.slice(0, 2), [['delete-sheet', 1], ['unregister', '1']]);
    assert.equal(context.COLLECTIONS.includes('Military'), false);
    assert.match(counter.textContent, /was deleted.*Cleanup could not finish/);
  }
});
