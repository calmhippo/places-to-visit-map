// A deliberately quiet base map: land, water, parks, streets and area names.
// No businesses, transit, road names, shields or highways.
const name = ['coalesce', ['get', 'name:en'], ['get', 'name:latin'], ['get', 'name']];
const src = (id, type, layer, rest) => ({ id, type, source: 'osm', 'source-layer': layer, ...rest });
const text = (id, filter, size, extra = {}, paint = {}) => src(id, 'symbol', 'place', {
  filter, ...extra,
  layout: { 'text-field': name, 'text-font': ['Noto Sans Regular'], 'text-size': size, 'text-max-width': 7, ...extra.layout },
  paint: { 'text-color': '#7d6a5c', 'text-halo-color': '#f3eee6', 'text-halo-width': 1.4, ...paint },
});
const width = (...stops) => ['interpolate', ['exponential', 1.6], ['zoom'], ...stops];

export const style = {
  version: 8,
  glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
  sources: { osm: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' } },
  layers: [
    { id: 'land', type: 'background', paint: { 'background-color': '#f3eee6' } },
    src('wood', 'fill', 'landcover', { filter: ['==', ['get', 'class'], 'wood'], paint: { 'fill-color': '#e3e4d0', 'fill-opacity': .6 } }),
    src('park', 'fill', 'landcover', { filter: ['==', ['get', 'subclass'], 'park'], paint: { 'fill-color': '#dde0c6' } }),
    src('water', 'fill', 'water', { filter: ['!=', ['get', 'brunnel'], 'tunnel'], paint: { 'fill-color': '#cddadb' } }),
    src('streets', 'line', 'transportation', {
      minzoom: 12.5, filter: ['==', ['get', 'class'], 'minor'],
      paint: { 'line-color': '#fff', 'line-width': width(12.5, .4, 16, 4), 'line-opacity': ['interpolate', ['linear'], ['zoom'], 12.5, 0, 14, 1] },
    }),
    src('avenues', 'line', 'transportation', {
      minzoom: 10, filter: ['match', ['get', 'class'], ['primary', 'secondary', 'tertiary'], true, false],
      paint: { 'line-color': '#fff', 'line-width': width(10, .5, 16, 7) },
    }),
    src('borders', 'line', 'boundary', {
      maxzoom: 8, filter: ['all', ['==', ['get', 'admin_level'], 2], ['!=', ['get', 'maritime'], 1]],
      paint: { 'line-color': '#d3c7b9', 'line-width': .8 },
    }),
    text('neighborhoods', ['match', ['get', 'class'], ['suburb', 'quarter', 'neighbourhood'], true, false],
      ['interpolate', ['linear'], ['zoom'], 11, 11, 15, 15],
      { minzoom: 11, layout: { 'symbol-sort-key': ['get', 'rank'], 'text-padding': 14 } }),
    text('towns', ['match', ['get', 'class'], ['city', 'town'], true, false], 13,
      { minzoom: 8, maxzoom: 13, layout: { 'symbol-sort-key': ['get', 'rank'], 'text-padding': 10 } }, { 'text-color': '#4d3b30' }),
  ],
};
