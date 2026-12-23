import { style } from './map-style.js';

const $ = id => document.getElementById(id);
const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};
const fold = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const calm = matchMedia('(prefers-reduced-motion: reduce)');

const data = await fetch('data/places.json', { cache: 'no-cache' }).then(r => r.json());
const areas = data.areas;
const places = areas.flatMap(a => a.groups.flatMap((g, i) => g.map(p => ({ ...p, area: a, group: i }))));
const byId = new Map(places.map(p => [p.id, p]));
let area = null, selected = null;

document.title = data.title.toLowerCase();
$('title').textContent = data.title;
$('summary').textContent = `${places.length} places, ${areas.length} areas`;
$('legend').lastElementChild.textContent = `Touching circles are within ${data.walkMeters} m`;

/* ---------- map ---------- */
const point = (p, props) => ({ type: 'Feature', properties: props, geometry: { type: 'Point', coordinates: [p.lng, p.lat] } });
const fc = features => ({ type: 'FeatureCollection', features });
const middle = ps => ({ lat: ps.reduce((s, p) => s + p.lat, 0) / ps.length, lng: ps.reduce((s, p) => s + p.lng, 0) / ps.length });
const bounds = ps => ps.reduce((b, p) => b.extend([p.lng, p.lat]), new maplibregl.LngLatBounds());
const disc = p => {
  const r = data.walkMeters / 2 / 111320, ring = [];
  for (let i = 0; i <= 48; i++) {
    const t = i / 24 * Math.PI;
    ring.push([p.lng + r * Math.cos(t) / Math.cos(p.lat * Math.PI / 180), p.lat + r * Math.sin(t)]);
  }
  return { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [ring] } };
};

const map = new maplibregl.Map({
  container: 'map', style, bounds: bounds(places), fitBoundsOptions: { padding: 40 },
  dragRotate: false, pitchWithRotate: false, attributionControl: { compact: true },
});
map.touchZoomRotate.disableRotation();
map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');

const CITY = 7.5, STREET = 12.5; // zooms where cities become groups, and groups become places
const font = ['Noto Sans Bold'];
map.on('load', () => {
  map.addSource('areas', { type: 'geojson', data: fc(areas.map(a => {
    const ps = a.groups.flat();
    return point(middle(ps), { id: a.id, name: a.name, n: ps.length });
  })) });
  map.addSource('groups', { type: 'geojson', data: fc(areas.flatMap(a => a.groups.map((g, i) =>
    point(middle(g), { area: a.id, group: i, n: g.length, name: g.length === 1 ? g[0].name : '' })))) });
  map.addSource('places', { type: 'geojson', data: fc(places.map(p => point(p, { id: p.id, name: p.name }))) });
  map.addSource('discs', { type: 'geojson', data: fc(places.map(disc)) });

  map.addLayer({ id: 'discs', type: 'fill', source: 'discs', minzoom: 9, paint: { 'fill-color': ['interpolate', ['linear'], ['zoom'], 13.5, '#f9dd84', 15.5, '#fbeabb'], 'fill-antialias': false } }, 'streets');

  const size = ['interpolate', ['linear'], ['get', 'n'], 1, 6, 10, 12, 40, 19];
  map.addLayer({ id: 'areas', type: 'circle', source: 'areas', maxzoom: CITY, layout: { 'circle-sort-key': ['get', 'n'] },
    paint: { 'circle-color': '#f8d259', 'circle-radius': size, 'circle-stroke-width': 1, 'circle-stroke-color': '#1c1410' } });
  map.addLayer({ id: 'area-names', type: 'symbol', source: 'areas', maxzoom: CITY,
    layout: { 'text-field': ['get', 'name'], 'text-font': font, 'text-size': 13, 'text-variable-anchor': ['left', 'right', 'top', 'bottom'],
      'text-radial-offset': ['interpolate', ['linear'], ['get', 'n'], 1, .8, 10, 1.25, 40, 1.8], 'text-justify': 'auto', 'symbol-sort-key': ['-', ['get', 'n']] },
    paint: { 'text-color': '#1c1410', 'text-halo-color': '#f3eee6', 'text-halo-width': 1.6 } });
  map.addLayer({ id: 'groups', type: 'circle', source: 'groups', minzoom: CITY, maxzoom: STREET, layout: { 'circle-sort-key': ['get', 'n'] },
    paint: { 'circle-color': ['case', ['>', ['get', 'n'], 1], '#3a2419', '#b5502b'],
      'circle-radius': ['case', ['>', ['get', 'n'], 1], ['+', 9, ['min', 7, ['get', 'n']]], 5], 'circle-stroke-width': 1.5, 'circle-stroke-color': '#fff' } });
  map.addLayer({ id: 'places', type: 'circle', source: 'places', minzoom: STREET,
    paint: { 'circle-color': '#b5502b', 'circle-radius': 6, 'circle-stroke-width': 1.5, 'circle-stroke-color': '#fff' } });
  map.addLayer({ id: 'selected', type: 'circle', source: 'places', minzoom: CITY, filter: ['==', ['get', 'id'], ''],
    paint: { 'circle-color': '#1c1410', 'circle-radius': 9, 'circle-stroke-width': 3, 'circle-stroke-color': '#fff' } });
  const label = (id, source, zooms, filter) => map.addLayer({ id, type: 'symbol', source, ...zooms, ...(filter && { filter }),
    layout: { 'text-field': ['get', 'name'], 'text-font': font, 'text-size': 12.5, 'text-max-width': 11,
      'text-variable-anchor': ['left', 'right', 'top', 'bottom'], 'text-radial-offset': .9, 'text-justify': 'auto' },
    paint: { 'text-color': '#1c1410', 'text-halo-color': '#fff', 'text-halo-width': 1.6 } });
  label('single-names', 'groups', { minzoom: 10, maxzoom: STREET }, ['==', ['get', 'n'], 1]);
  label('place-names', 'places', { minzoom: STREET });
  // Last, so names make room for the counts.
  map.addLayer({ id: 'group-counts', type: 'symbol', source: 'groups', minzoom: CITY, maxzoom: STREET, filter: ['>', ['get', 'n'], 1],
    layout: { 'text-field': ['to-string', ['get', 'n']], 'text-font': font, 'text-size': 12, 'text-allow-overlap': true, 'text-padding': 9 },
    paint: { 'text-color': '#fff' } });

  const click = (layers, fn) => layers.forEach(l => {
    map.on('click', l, e => { if (!e.defaultPrevented) { e.preventDefault(); fn(e.features[0].properties); } });
    map.on('mouseenter', l, () => { map.getCanvas().style.cursor = 'pointer'; });
    map.on('mouseleave', l, () => { map.getCanvas().style.cursor = ''; });
  });
  click(['places', 'place-names'], p => openPlace(byId.get(p.id)));
  click(['groups', 'single-names'], p => {
    const a = areas.find(x => x.id === p.area), g = a.groups[p.group];
    if (g.length === 1) openPlace(byId.get(g[0].id));
    else openGroup(a, p.group);
  });
  click(['areas', 'area-names'], p => go(p.id));
  map.on('zoom', chrome);
  route(false);
  if (!location.hash) locate(true);
});

const chrome = () => {
  $('world').hidden = map.getZoom() < CITY - 1.5;
  $('legend').hidden = map.getZoom() < 10.5;
};
const fit = (ps, animate = true, maxZoom = 14.5) => {
  const small = map.getContainer().clientWidth < 600;
  map.fitBounds(bounds(ps), { padding: small ? 45 : 90, maxZoom, animate: animate && !calm.matches });
};
const select = p => {
  selected = p;
  map.setFilter('selected', ['==', ['get', 'id'], p?.id ?? '']);
};

/* ---------- your location (not stored or sent by this site) ---------- */
const NEAR = 50000; // metres; further than this from every place, opening the page keeps the world view
let me = null, dot = null, watching = null, touched = false;
map.on('movestart', e => { if (e.originalEvent) touched = true; });
$('list').addEventListener('click', () => { touched = true; });

const away = p => new maplibregl.LngLat(p.lng, p.lat).distanceTo(new maplibregl.LngLat(me.lng, me.lat));
function showMe(pos) {
  me = { lat: pos.coords.latitude, lng: pos.coords.longitude };
  dot ??= new maplibregl.Marker({ element: el('div', 'maplibregl-user-location-dot') });
  dot.setLngLat([me.lng, me.lat]).addTo(map);
}
function goToMe(opening) {
  const near = places.map(p => ({ p, d: away(p) })).filter(x => x.d < NEAR).sort((a, b) => a.d - b.d).slice(0, 3);
  if (opening && !near.length) return;
  select(null);
  area = near[0]?.p.area ?? null;
  history.replaceState(null, '', location.pathname + location.search);
  render();
  $('list').querySelector('[aria-expanded=true]')?.scrollIntoView({ block: 'start' });
  // Keep you in the middle, zoomed out just enough to show the nearest places.
  if (near.length) fit([me, ...near.flatMap(({ p }) => [p, { lat: 2 * me.lat - p.lat, lng: 2 * me.lng - p.lng }])]);
  else map.easeTo({ center: [me.lng, me.lat], zoom: 12, animate: !calm.matches });
}
let noticeTimer;
function notice(text) {
  $('notice').textContent = text;
  $('notice').hidden = false;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => { $('notice').hidden = true; }, 5000);
}
function locate(opening = false) {
  if (!navigator.geolocation) { if (!opening) notice('This browser can’t share your location.'); return; }
  if (me && !opening) return goToMe(false);
  navigator.geolocation.getCurrentPosition(pos => {
    showMe(pos);
    if (!opening || (!touched && !location.hash)) goToMe(opening);
    watching ??= navigator.geolocation.watchPosition(showMe, () => {}, { enableHighAccuracy: true });
  }, err => {
    if (!opening) notice(err.code === 1 ? 'Location is turned off for this site.' : 'Couldn’t find your location.');
  }, { enableHighAccuracy: !opening, timeout: 15000, maximumAge: 60000 });
}
map.addControl({
  onAdd() {
    const box = el('div', 'maplibregl-ctrl maplibregl-ctrl-group');
    const b = el('button', 'maplibregl-ctrl-geolocate');
    b.type = 'button';
    b.title = 'Show my location';
    b.setAttribute('aria-label', b.title);
    b.append(el('span', 'maplibregl-ctrl-icon'));
    b.onclick = () => locate();
    box.append(b);
    return this.box = box;
  },
  onRemove() { this.box.remove(); },
}, 'top-right');

/* ---------- navigation ---------- */
function go(id) {
  if (location.hash.slice(1) === id) route();
  else location.hash = id;
}
function setArea(a) {
  if (area === a) return;
  area = a;
  history.replaceState(null, '', a ? `#${a.id}` : location.pathname + location.search);
}
function route(animate = true) {
  area = areas.find(a => a.id === location.hash.slice(1)) ?? null;
  select(null);
  render();
  if (area) $('list').querySelector('[aria-expanded=true]')?.scrollIntoView({ block: 'start' });
  fit(area ? area.groups.flat() : places, animate);
  chrome();
}
function openGroup(a, i) {
  setArea(a);
  select(null);
  render();
  fit(a.groups[i], true, 16);
}
function openPlace(p) {
  setArea(p.area);
  select(p);
  render();
  $('list').querySelector('.on')?.scrollIntoView({ block: 'center' });
  map.easeTo({ center: [p.lng, p.lat], zoom: Math.max(map.getZoom(), 14.5), animate: !calm.matches });
}
addEventListener('hashchange', () => route());
$('world').onclick = () => go('');
$('search').oninput = render;
$('toggle').onclick = () => {
  const closed = document.body.classList.toggle('collapsed');
  $('toggle').setAttribute('aria-expanded', !closed);
  if (!closed) $('list').querySelector('.on')?.scrollIntoView({ block: 'center' });
};

/* ---------- list ---------- */
function placeRow(p) {
  const row = el('div', p === selected ? 'place on' : 'place');
  const b = el('button', '', p.name);
  b.onclick = () => openPlace(p);
  row.append(b);
  if (p.note) row.append(el('p', '', p.note));
  const link = el('a', '', 'Open in Google Maps');
  Object.assign(link, { href: p.url, target: '_blank', rel: 'noopener' });
  row.append(link);
  return row;
}
function render() {
  const q = fold($('search').value.trim());
  const top = $('list').scrollTop;
  const out = [];
  for (const a of areas) {
    const mine = places.filter(p => p.area === a);
    const hits = q ? mine.filter(p => fold(`${p.name} ${p.note} ${p.address} ${a.name} ${a.country}`).includes(q)) : mine;
    if (!hits.length) continue;
    const open = !!q || a === area;
    const head = el('button', 'area');
    head.setAttribute('aria-expanded', open);
    head.append(el('b', '', a.name), el('small', '', a.country), el('span', '', hits.length));
    head.onclick = () => go(a === area && !q ? '' : a.id);
    out.push(head);
    if (!open) continue;
    a.groups.forEach((g, i) => {
      const rows = hits.filter(p => p.group === i);
      if (!rows.length) return;
      const box = el('section', 'near');
      if (g.length > 1 && !q) {
        const b = el('button', '', `${g.length} close together`);
        b.onclick = () => openGroup(a, i);
        box.append(b);
      }
      box.append(...rows.map(placeRow));
      out.push(box);
    });
  }
  $('list').replaceChildren(...(out.length ? out : [el('p', 'none', 'No places match that search.')]));
  $('list').scrollTop = top;
  // On phones, shows the chosen place while the menu is closed.
  $('picked').replaceChildren(...(selected ? [placeRow(selected)] : []));
}
render();
