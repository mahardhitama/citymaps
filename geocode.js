// Place search. Photon (built for type-ahead) first; Nominatim as fallback, but only for
// user-triggered lookups: Nominatim's usage policy forbids autocomplete.
const PHOTON = 'https://photon.komoot.io';
const NOMINATIM = 'https://nominatim.openstreetmap.org';

async function getJson(url, signal) {
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  return res.json();
}

// Nominatim result -> the Photon-like feature shape the UI uses.
export function fromNominatim(r) {
  const a = r.address || {};
  return {
    geometry: { coordinates: [+r.lon, +r.lat] },
    properties: {
      name: r.name || r.display_name?.split(',')[0],
      city: a.city || a.town || a.village || a.municipality,
      county: a.county,
      state: a.state,
      country: a.country,
    },
  };
}

// Returns up to 6 features. Throws if Photon fails and fallback isn't allowed.
export async function searchPlaces(q, { signal, fallback = false } = {}) {
  try {
    return (await getJson(`${PHOTON}/api/?limit=6&q=${encodeURIComponent(q)}`, signal)).features;
  } catch (err) {
    if (err.name === 'AbortError' || !fallback) throw err;
    const rows = await getJson(`${NOMINATIM}/search?format=jsonv2&addressdetails=1&limit=6&q=${encodeURIComponent(q)}`, signal);
    return rows.map(fromNominatim);
  }
}

// "City, Country" for a point, or null.
export async function placeName(lat, lon) {
  let p;
  try {
    p = (await getJson(`${PHOTON}/reverse?lat=${lat}&lon=${lon}`)).features[0]?.properties;
    if (p && p.type === 'city' && !p.city) p.city = p.name;
  } catch {
    const r = await getJson(`${NOMINATIM}/reverse?format=jsonv2&addressdetails=1&zoom=10&lat=${lat}&lon=${lon}`);
    p = r.address && fromNominatim(r).properties;
  }
  if (!p) return null;
  return [p.city || p.county || p.state, p.country].filter(Boolean).join(', ') || null;
}
