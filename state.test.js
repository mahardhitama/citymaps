import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encodeState, decodeState } from './state.js';

test('round-trips view, controls and unicode labels', () => {
  const s = { zoom: 15.5, lat: -6.1754, lon: 106.8272, bearing: -20, pitch: 60, theme: 'sage', font: 'geist', paper: '297,420,mm', orient: 'portrait', dpi: 300, exag: 2.5, elev: true, trees: true, title: 'São Paulo & Co', sub: '6.1754° S' };
  const back = decodeState(encodeState(s));
  assert.deepEqual(back, { ...s, dpi: 300, exag: 2.5 });
});

test('drops bad values and clamps ranges', () => {
  assert.deepEqual(decodeState('#map=1/2/x/4/5'), {});
  assert.deepEqual(decodeState('#map=30/95/190/0/120&dpi=5000&exag=-3'), { zoom: 22, lat: 85, lon: -170, bearing: 0, pitch: 85, dpi: 600, exag: 1 });
  assert.deepEqual(decodeState(''), {});
});

test('omits empty labels, default elevation and default trees', () => {
  const h = encodeState({ zoom: 1, lat: 0, lon: 0, bearing: 0, pitch: 0, title: '', elev: false, trees: false });
  assert.equal(h, '#map=1/0/0/0/0');
});
