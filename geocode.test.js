import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fromNominatim } from './geocode.js';

test('Nominatim result maps to the Photon-like shape', () => {
  const f = fromNominatim({
    lat: '48.8588897', lon: '2.3200410', name: 'Paris', display_name: 'Paris, Île-de-France, France',
    address: { city: 'Paris', state: 'Île-de-France', country: 'France' },
  });
  assert.deepEqual(f.geometry.coordinates, [2.320041, 48.8588897]);
  assert.equal(f.properties.name, 'Paris');
  assert.equal(f.properties.country, 'France');
});

test('falls back to town and display_name when fields are missing', () => {
  const f = fromNominatim({ lat: '1', lon: '2', name: '', display_name: 'Ubud, Gianyar, Bali, Indonesia', address: { town: 'Ubud' } });
  assert.equal(f.properties.name, 'Ubud');
  assert.equal(f.properties.city, 'Ubud');
});
