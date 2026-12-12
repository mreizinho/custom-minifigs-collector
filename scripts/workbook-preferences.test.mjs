import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { test } from 'node:test';

const source = readFileSync(new URL('../firebase-sync.js', import.meta.url), 'utf8');
const code = source.slice(source.indexOf('function mergeWorkbookAccents'), source.indexOf('window.collectorWorkbookPreferences'));

function fixture(initial) {
  const data = structuredClone(initial);
  const local = new Map();
  const context = vm.createContext({
    auth: { currentUser: { uid: 'user' } },
    GUEST_SPREADSHEET_ID: 'guest',
    window: {},
    db: {},
    doc: (_db, area, uid) => [area, uid],
    getDocFromServer: async () => ({ data: () => structuredClone(data) }),
    async runTransaction(_db, operation) {
      return operation({
        get: async () => ({ data: () => structuredClone(data) }),
        set(reference, patch, { mergeFields }) {
          assert.deepEqual(reference, ['users', 'user']);
          for (const { path: [section, key] } of mergeFields) {
            data[section] ??= {};
            data[section][key] = structuredClone(patch[section][key]);
          }
        }
      });
    },
    FieldPath: class { constructor(...path) { this.path = path; } },
    workbookAccentKeys: ['minifig-collection-accents', 'minifig-collection-custom-accents', 'minifig-collection-accent-updated-at'],
    isCloudSettingKey: key => ['minifig-view', 'minifig-columns', 'minifig-spreadsheet-id', 'minifig-cache'].includes(key),
    localStorage: { getItem: key => local.get(key) ?? null },
    nativeSetItem: (key, value) => local.set(key, value)
  });
  vm.runInContext(code, context);
  return { data, local, update: options => context.updateWorkbookPreferences('user', 'sheet', options) };
}

test('fills gaps from Sheets and preserves newer Firebase values', async () => {
  const { data, local, update } = fixture({
    settings: { 'minifig-view': 'grid' },
    workbookPreferences: {
      otherSheet: { migrated: true },
      sheet: { photoFolders: { 0: 'cloud-folder' }, accents: { 0: { accent: '#aabbcc', updatedAt: 200 } } }
    }
  });
  const result = await update({ readLegacy: async () => ({
    tabs: { 'Star Wars': '0', Military: '1' },
    photoFolders: { 0: 'sheet-folder', 1: 'military-folder' },
    accents: { 0: { accent: '#ffffff', updatedAt: 100 } },
    settings: { 'minifig-view': 'list', 'minifig-columns': '4', 'minifig-cache': '[]', 'minifig-spreadsheet-id': 'old' }
  }) });
  assert.equal(result.photoFolders[0], 'cloud-folder');
  assert.equal(result.photoFolders[1], 'military-folder');
  assert.equal(result.accents[0].accent, '#aabbcc');
  assert.deepEqual(data.settings, { 'minifig-view': 'grid', 'minifig-columns': '4' });
  assert.equal(local.get('minifig-columns'), '4');
  assert.deepEqual(data.workbookPreferences.otherSheet, { migrated: true });

  await update({ remove: '1' });
  const after = await update({ readLegacy: async () => assert.fail('Migration must run only once') });
  assert.equal(after.photoFolders[1], undefined);
});

test('refreshes accents by timestamp and prunes only unchanged stale registrations', async () => {
  const { update } = fixture({
    workbookPreferences: {
      sheet: { migrated: true, photoFolders: { 0: 'changed', 1: 'old' }, accents: { 0: { accent: '#ffffff', updatedAt: 100 } } }
    }
  });
  const result = await update({
    stale: { 0: 'before', 1: 'old' },
    accents: { 0: { accent: '#aabbcc', updatedAt: 106 }, 1: { accent: '#ccddee', updatedAt: 20 } }
  });
  assert.equal(result.photoFolders[0], 'changed');
  assert.equal(result.photoFolders[1], undefined);
  assert.equal(result.accents[0].accent, '#aabbcc');
  const after = await update({ accents: { 0: { accent: '#ffffff', updatedAt: 103 } } });
  assert.equal(after.accents[0].accent, '#aabbcc');
});

test('recovers the virtual Brickset accent for an already migrated workbook', async () => {
  const { update } = fixture({
    spreadsheet: { id: 'sheet' },
    settings: {
      'minifig-collection-accents': '{"Brickset":"#0070c0"}',
      'minifig-collection-custom-accents': '{"Brickset":"#ff0000"}',
      'minifig-collection-accent-updated-at': '{"Brickset":123}'
    },
    workbookPreferences: { sheet: { migrated: true, photoFolders: { 0: 'existing' }, accents: {} } }
  });
  const after = await update({ includeBrickset: true, readLegacy: () => assert.fail('Legacy sheets should not be needed') });
  assert.deepEqual({ ...after.accents.brickset }, { accent: '#0070c0', customAccent: '#ff0000', updatedAt: 123 });
  assert.deepEqual({ ...after.photoFolders }, { 0: 'existing' });
});
