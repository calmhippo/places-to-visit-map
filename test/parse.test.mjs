import test from 'node:test';
import assert from 'node:assert/strict';
import { listIdFromUrl, parseList, isBareAddress } from '../scripts/parse.mjs';
import { buildAreas } from '../scripts/group.mjs';

const row = (name, lat, lng) => [null, [null, null, null, null, '1 Main St', [null, null, lat, lng], ['1', '2']], name, 'note'];
const wrap = rows => ")]}'\n" + JSON.stringify([[null, null, null, null, 'Trip', null, null, null, rows]]);

test('reads and sorts places', () => {
  const r = parseList(wrap([row('B', 1, 2), row('A', 3, 4)]));
  assert.equal(r.title, 'Trip');
  assert.deepEqual(r.places.map(p => p.name), ['A', 'B']);
  assert.deepEqual([r.places[0].lat, r.places[0].lng], [3, 4]);
});
test('rejects empty lists and malformed rows', () => {
  assert.throws(() => parseList(wrap([])));
  assert.throws(() => parseList(wrap([row('A', null, 2)])));
});
test('finds the list id', () => {
  assert.equal(listIdFromUrl('https://www.google.com/maps/@1,2,3z/data=!4m3!11m2!2sabcDEF_123-abcdefgh!3e3'), 'abcDEF_123-abcdefgh');
});
test('spots bare addresses only', () => {
  assert.ok(isBareAddress({ name: '12 Oak St', address: '12 Oak St, Austin, TX' }));
  assert.ok(!isBareAddress({ name: '44 South Village', address: 'No. 52, Songqin St' }));
  assert.ok(!isBareAddress({ name: 'Abbey Road', address: 'Abbey Road, London' }));
});
test('groups nearby places and names the city', () => {
  const at = (lat, lng) => ({ lat, lng });
  const [tokyo, lisbon] = buildAreas([at(35.672, 139.765), at(35.6725, 139.764), at(35.69, 139.702), at(38.716, -9.147)],
    { areaRadiusKm: 35, walkMeters: 800 });
  assert.equal(tokyo.name, 'Tokyo');
  assert.deepEqual(tokyo.groups.map(g => g.length), [2, 1]);
  assert.equal(lisbon.country, 'Portugal');
});
