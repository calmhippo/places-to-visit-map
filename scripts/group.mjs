import cities from 'all-the-cities';

export function meters(a, b) {
  const r = Math.PI / 180;
  const h = Math.sin((b.lat - a.lat) * r / 2) ** 2 +
    Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin((b.lng - a.lng) * r / 2) ** 2;
  return 12742000 * Math.asin(Math.sqrt(h));
}

// Places join a group when they are within `limit` metres of any member.
export function group(places, limit) {
  const left = new Set(places), out = [];
  for (const first of places) {
    if (!left.delete(first)) continue;
    const members = [first];
    for (const m of members) for (const p of left) if (meters(m, p) <= limit) { left.delete(p); members.push(p); }
    out.push(members);
  }
  return out.sort((a, b) => b.length - a.length);
}

function nearestCity(places) {
  const mean = k => places.reduce((s, p) => s + p[k], 0) / places.length;
  const c = { lat: mean('lat'), lng: mean('lng') };
  let best, top = -1;
  for (const city of cities) {
    const [lng, lat] = city.loc.coordinates;
    if (Math.abs(lat - c.lat) > 1) continue;
    const km = meters(c, { lat, lng }) / 1000;
    const score = city.population / (1 + (km / 8) ** 2);
    if (km < 60 && score > top) { best = city; top = score; }
  }
  return best;
}

export function buildAreas(places, { areaRadiusKm, walkMeters, renameAreas = {} }) {
  const countries = new Intl.DisplayNames('en', { type: 'region' });
  const used = new Set();
  return group(places, areaRadiusKm * 1000).map(members => {
    const city = nearestCity(members);
    const name = renameAreas[city?.name] ?? city?.name ?? 'Elsewhere';
    const base = name.normalize('NFD').replace(/\p{M}/gu, '').replace(/[^\w]+/g, '-').toLowerCase();
    let id = base;
    for (let n = 2; used.has(id); n++) id = `${base}-${n}`;
    used.add(id);
    return { id, name, country: city ? countries.of(city.country) : '', groups: group(members, walkMeters) };
  });
}
