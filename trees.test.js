import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scatterTrees, inPolygon } from './trees.js';

// ~220 m square near Kuala Lumpur
const [x0, y0, x1, y1] = [101.71, 3.155, 101.712, 3.157];
const sq = (a, b, c, d) => [[a, b], [c, b], [c, d], [a, d], [a, b]];
const whole = [sq(x0, y0, x1, y1)];
const centre = (f) => { const r = f.geometry.coordinates[0].slice(0, -1); return r.reduce((s, p) => [s[0] + p[0] / r.length, s[1] + p[1] / r.length], [0, 0]); };

test('trees only inside polygon, deterministic', () => {
  const a = scatterTrees([whole]);
  assert.ok(a.features.length > 200);
  for (const f of a.features) assert.ok(inPolygon(centre(f), whole));
  assert.deepEqual(scatterTrees([whole]), a);
});

test('park split across tiles gives same trees as whole', () => {
  const xm = (x0 + x1) / 2;
  const split = scatterTrees([[sq(x0, y0, xm, y1)], [sq(xm, y0, x1, y1)]]);
  const key = (f) => centre(f).map((v) => v.toFixed(9)).join();
  assert.deepEqual(new Set(split.features.map(key)), new Set(scatterTrees([whole]).features.map(key)));
});

test('no trees in holes', () => {
  const hole = sq(101.7105, 3.1555, 101.7115, 3.1565);
  const withHole = [whole[0], hole];
  for (const f of scatterTrees([withHole]).features) assert.ok(!inPolygon(centre(f), [hole]));
});

test('respects max', () => {
  const t = scatterTrees([whole], { max: 10 });
  assert.equal(t.count, 10);
  assert.equal(t.features.length, 40); // trunk + 3 crown tiers each
});

test('simple trees are one feature each', () => {
  const t = scatterTrees([whole], { detail: false, max: 10 });
  assert.equal(t.features.length, 10);
  assert.ok(t.features.every((f) => f.properties.part === 1));
});

test('trunk under crown, tiers stacked without gaps', () => {
  const f = scatterTrees([whole], { max: 1 }).features.map((x) => x.properties);
  assert.equal(f[0].part, 0);
  assert.equal(f[0].b, 0);
  assert.ok(f[0].h > f[1].b); // trunk reaches into the crown
  for (let k = 2; k < f.length; k++) assert.equal(f[k].b, f[k - 1].h);
});

test('no trees inside excluded polygons (ponds in a park)', () => {
  const pond = sq(x0 + 0.0005, y0 + 0.0005, x0 + 0.0015, y0 + 0.0015);
  const t = scatterTrees([whole], { exclude: [[pond]] });
  assert.ok(t.count > 0);
  for (const f of t.features) assert.ok(!inPolygon(centre(f), [pond]));
  assert.ok(t.count < scatterTrees([whole]).count);
});

test('crowns clear excluded footprints, not just trunks (buildings in a park)', () => {
  const house = sq(x0 + 0.0008, y0 + 0.0008, x0 + 0.0012, y0 + 0.0012);
  const t = scatterTrees([whole], { exclude: [[house]] });
  assert.ok(t.count > 0);
  for (const f of t.features) for (const p of f.geometry.coordinates[0]) assert.ok(!inPolygon(p, [house]));
});
