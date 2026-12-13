import assert from 'node:assert/strict';
import { test } from 'node:test';
import { allCataloguePage, packCatalogue, parseMinifigureExport } from './bricklink-catalogue.js';

const encode = value => new TextEncoder().encode(value);
const header = 'Category ID\tCategory Name\tNumber\tName\tYear Released';

test('BrickLink tab-delimited import keeps ID, name and main category only', () => {
  const rows = [
    '65\tStar Wars / Star Wars Episode 4/5/6\tSW0971\tLuke Skywalker\t2018',
    '93\tLEGO Brand\tbam006\tCaveman - Dark Brown Legs (BAM)\t'
  ];
  assert.deepEqual(parseMinifigureExport(encode('\ufeff' + [header, ...rows, ''].join('\r\n'))), [
    { id: 'bam006', name: 'Caveman - Dark Brown Legs (BAM)', theme: 'LEGO Brand' },
    { id: 'sw0971', name: 'Luke Skywalker', theme: 'Star Wars' }
  ]);
  assert.throws(() => parseMinifigureExport(encode('<CATALOG/>')), /Tab-Delimited/);
  assert.throws(() => parseMinifigureExport(encode(header)), /no minifigures/);
  assert.throws(() => parseMinifigureExport(encode([header, rows[0], rows[0]].join('\n'))), /more than once/);
  const windowsText = Buffer.from(header + '\n93\tLEGO Brand\tbam006\tCafé\t', 'latin1');
  assert.equal(parseMinifigureExport(windowsText)[0].name, 'Café');
});

test('All catalogue pages read only the chunks needed by the selected theme', async () => {
  const entries = Array.from({ length: 950 }, (_, index) => ({
    id: 'fig' + index, name: 'Figure ' + index, theme: index < 85 ? 'Star Wars' : 'Town'
  }));
  const { themes, chunks } = packCatalogue(entries);
  const reads = [];
  const catalogue = { count: entries.length, themes, readChunk: async index => {
    reads.push(index);
    return chunks[index];
  } };
  const towns = await allCataloguePage(catalogue, 'Town', '', 1, 25, () => true);
  assert.deepEqual(reads, [0, 1]);
  assert.deepEqual(towns.entries, entries.slice(85, 110));
  assert.equal(towns.pages, 35);

  reads.length = 0;
  const partial = await allCataloguePage(catalogue, '', 'figure', 2, 10, () => true);
  assert.deepEqual(reads, [0, 1, 2, 3]);
  assert.deepEqual(partial.entries, entries.slice(10, 20));
  assert.equal(partial.pages, null);

  const exact = await allCataloguePage(catalogue, 'Star Wars', 'fig10', 1, 10, () => true);
  assert.deepEqual(exact.entries, [entries[10]]);
  assert.equal(exact.pages, 1);
  const keywords = await allCataloguePage(catalogue, 'Star Wars', '10 FIGURE', 1, 10, () => true);
  assert.deepEqual(keywords.entries, [entries[10]]);
});
