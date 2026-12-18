export const catalogueChunkSize = 100;
export const maxCatalogueEntries = 30000;
export const maxCatalogueFileSize = 5_000_000;

export function parseMinifigureExport(bytes, decodeText = value => value) {
  let contents;
  try {
    contents = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    contents = new TextDecoder('windows-1252').decode(bytes);
  }
  const [header, ...lines] = contents.split(/\r\n|\n|\r/);
  const columns = header.split('\t').map(value => value.trim().toLowerCase());
  const idColumn = columns.findIndex(value => value === 'number' || value === 'item no');
  const nameColumn = columns.indexOf('name');
  const themeColumn = columns.indexOf('category name');
  if ([idColumn, nameColumn, themeColumn].includes(-1)) {
    throw Error('Choose the BrickLink Catalog Items export for Minifigures in Tab-Delimited format.');
  }

  const entries = new Map();
  for (const [index, line] of lines.entries()) {
    if (!line.trim()) continue;
    const fields = line.split('\t');
    const id = fields[idColumn]?.trim().toLowerCase();
    const name = decodeText(fields[nameColumn] || '').trim();
    const theme = decodeText(fields[themeColumn] || '').split(' / ')[0].trim();
    if (fields.length !== columns.length || !/^[a-z0-9][a-z0-9_-]{0,39}$/.test(id || '')
      || !name || name.length > 500 || !theme || theme.length > 150) {
      throw Error(`Invalid minifigure data on line ${index + 2}.`);
    }
    if (entries.has(id)) throw Error(`The export lists ${id} more than once.`);
    entries.set(id, { id, name, theme });
  }
  if (!entries.size) throw Error('The export contains no minifigures.');
  if (entries.size > maxCatalogueEntries) throw Error(`Choose an export with up to ${maxCatalogueEntries.toLocaleString()} minifigures.`);
  return [...entries.values()].sort((a, b) => {
    if (a.theme !== b.theme) return a.theme.localeCompare(b.theme) || (a.theme < b.theme ? -1 : 1);
    return a.name.localeCompare(b.name) || a.id.localeCompare(b.id);
  });
}

export function packCatalogue(entries) {
  const themes = [];
  const chunks = [];
  for (const [index, entry] of entries.entries()) {
    const previous = themes.at(-1);
    if (previous?.name === entry.theme) previous.count++;
    else themes.push({ name: entry.theme, start: index, count: 1 });
    if (index % catalogueChunkSize === 0) chunks.push([]);
    chunks.at(-1).push(entry);
  }
  return { themes, chunks };
}

export async function catalogueRange(readChunk, start, count) {
  if (!count) return [];
  const firstChunk = Math.floor(start / catalogueChunkSize);
  const lastChunk = Math.floor((start + count - 1) / catalogueChunkSize);
  const chunks = await Promise.all(Array.from({ length: lastChunk - firstChunk + 1 },
    (_, offset) => readChunk(firstChunk + offset)));
  const offset = start % catalogueChunkSize;
  return chunks.flat().slice(offset, offset + count);
}

function sortCatalogueEntries(entries, sortBy, descending) {
  if (!sortBy && !descending) return entries;
  const sorted = [...entries];
  if (sortBy) {
    const compare = (a, b) => String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: 'base' });
    sorted.sort((a, b) => compare(a[sortBy], b[sortBy]) || compare(a.id, b.id));
  }
  return descending ? sorted.reverse() : sorted;
}

export function recentCataloguePage(items, theme, size, requestedPage, sortBy = '', descending = false) {
  const filtered = theme ? items.filter(item => item.group === theme) : items;
  const pages = Math.ceil(filtered.length / size);
  const page = Math.max(1, Math.min(requestedPage, pages));
  const start = (page - 1) * size;
  return { page, pages, items: sortCatalogueEntries(filtered, sortBy, descending).slice(start, start + size) };
}

export async function allCataloguePage(catalogue, theme, query, page, size, isCurrent, sortBy = '', descending = false) {
  const range = catalogue.themes.find(entry => entry.name === theme) || { start: 0, count: catalogue.count };
  const start = (page - 1) * size;
  const needsSort = Boolean(sortBy || descending);
  if (!query && !needsSort) {
    const entries = await catalogueRange(catalogue.readChunk, range.start + start, Math.max(0, Math.min(size, range.count - start)));
    return { entries, pages: Math.ceil(range.count / size) };
  }

  const end = start + size;
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  const matches = [];
  const windowSize = 400;
  let scanned = 0;
  while (scanned < range.count && (needsSort || matches.length <= end) && isCurrent()) {
    const count = Math.min(windowSize, range.count - scanned);
    const entries = await catalogueRange(catalogue.readChunk, range.start + scanned, count);
    matches.push(...entries.filter(entry => {
      const text = `${entry.id} ${entry.name}`.toLowerCase();
      return terms.every(term => text.includes(term));
    }));
    scanned += count;
  }
  const pages = scanned === range.count ? Math.ceil(matches.length / size) : null;
  return { entries: sortCatalogueEntries(matches, sortBy, descending).slice(start, end), pages };
}
