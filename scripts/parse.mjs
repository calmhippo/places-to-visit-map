// Google has no official API for saved lists. This reads the same response the
// Google Maps web page uses, so every assumption is checked and fails loudly.
export const PAGE_SIZE = 500;

export function listIdFromUrl(url) {
  const m = decodeURIComponent(url).match(/!2s([\w-]{15,})/) ??
    url.match(/\/placelists\/list\/([\w-]+)/);
  if (!m) throw new Error(`No list id found in: ${url}`);
  return m[1];
}

export function parseList(text) {
  const root = JSON.parse(text.replace(/^\)\]\}'\s*/, ''))[0];
  const rows = root?.[8];
  if (!Array.isArray(rows) || rows.length === 0) throw new Error('List has no places, or the format changed');
  if (rows.length >= PAGE_SIZE) throw new Error(`List reached ${PAGE_SIZE} places; paging is needed`);

  const places = rows.map((row, i) => {
    const [lat, lng] = [row?.[1]?.[5]?.[2], row?.[1]?.[5]?.[3]];
    const name = row?.[2];
    if (typeof name !== 'string' || !Number.isFinite(lat) || !Number.isFinite(lng)) {
      throw new Error(`Place ${i} has no name or coordinates; the format may have changed`);
    }
    const address = row[1][4] || '';
    const id = row[1][6]?.join(':') || `${lat},${lng}`;
    const feature = row[1][6]?.[1];
    const url = feature
      ? `https://maps.google.com/?cid=${BigInt.asUintN(64, BigInt(feature))}`
      : `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
    return { id, name, note: row[3] || '', address, lat, lng, url };
  });
  places.sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
  return { title: root[4] || 'Places', places };
}

// A saved street address with no business name is usually someone's home or a rental.
export const isBareAddress = p => /^\d/.test(p.name) && p.address.startsWith(p.name);
