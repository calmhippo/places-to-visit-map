import { readFile, writeFile } from 'node:fs/promises';
import { listIdFromUrl, parseList, isBareAddress, PAGE_SIZE } from './parse.mjs';
import { buildAreas } from './group.mjs';

const root = new URL('../', import.meta.url);
const config = JSON.parse(await readFile(new URL('config.json', root)));
const out = new URL('site/data/places.json', root);

const page = await fetch(config.listUrl);
if (!page.ok) throw new Error(`List link returned ${page.status}`);
const id = listIdFromUrl(page.url);

const api = new URL('https://www.google.com/maps/preview/entitylist/getlist');
api.search = new URLSearchParams({
  authuser: '0', hl: 'en', gl: 'us',
  pb: `!1m4!1s${id}!2e1!3m1!1e1!2e2!3e2!4i${PAGE_SIZE}!16b1`,
});
const res = await fetch(api);
if (!res.ok) throw new Error(`List data returned ${res.status}`);

const list = parseList(await res.text());
const places = config.hideBareAddresses ? list.places.filter(p => !isBareAddress(p)) : list.places;
const hidden = list.places.length - places.length;
if (hidden) console.log(`Left out ${hidden} bare street address(es)`);
const next = JSON.stringify({
  title: list.title, listUrl: config.listUrl, walkMeters: config.walkMeters, areas: buildAreas(places, config),
}, null, 1) + '\n';
const prev = await readFile(out, 'utf8').catch(() => '');
if (next === prev) console.log('No changes');
else {
  await writeFile(out, next);
  console.log(`Saved ${places.length} places`);
}
