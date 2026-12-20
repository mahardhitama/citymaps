// Shareable app state in the URL hash, e.g. #map=15.5/-6.1754/106.8272/-20/60&theme=sage&title=Jakarta
// map = zoom/lat/lon/bearing/pitch (OSM order). Unknown keys are ignored; bad values are dropped.
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const r = (v, d) => +(+v).toFixed(d);

export function encodeState(s) {
  const p = new URLSearchParams();
  p.set('map', [r(s.zoom, 2), r(s.lat, 5), r(s.lon, 5), r(s.bearing, 1), r(s.pitch, 1)].join('/'));
  for (const k of ['theme', 'font', 'paper', 'orient', 'dpi', 'exag', 'title', 'sub']) {
    if (s[k] !== undefined && s[k] !== '') p.set(k, s[k]);
  }
  if (s.elev) p.set('elev', '1');
  if (s.trees === false) p.set('trees', '0');
  return '#' + p.toString().replace(/%2F/g, '/').replace(/%2C/g, ','); // both are legal in a fragment
}

export function decodeState(hash) {
  const p = new URLSearchParams(hash.replace(/^#/, ''));
  const out = {};
  const nums = (p.get('map') || '').split('/').map(Number);
  if (nums.length === 5 && nums.every(Number.isFinite)) {
    const [zoom, lat, lon, bearing, pitch] = nums;
    Object.assign(out, { zoom: clamp(zoom, 0, 22), lat: clamp(lat, -85, 85), lon: Math.abs(lon) <= 180 ? lon : ((lon + 540) % 360) - 180, bearing, pitch: clamp(pitch, 0, 85) });
  }
  for (const k of ['theme', 'font', 'paper', 'orient', 'title', 'sub']) if (p.has(k)) out[k] = p.get(k).slice(0, 200);
  const dpi = +p.get('dpi');
  if (p.has('dpi') && Number.isFinite(dpi)) out.dpi = clamp(Math.round(dpi), 72, 600);
  const exag = +p.get('exag');
  if (p.has('exag') && Number.isFinite(exag)) out.exag = clamp(exag, 1, 5);
  if (p.get('elev') === '1') out.elev = true;
  if (p.get('trees') === '0') out.trees = false;
  return out;
}
