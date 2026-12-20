import { style, themes, applyTheme, DEM_ATTRIBUTION } from './style.js';
import { scatterTrees } from './trees.js';
import { formatCoords } from './coords.js';
import { fontPairs, cssFont, linkFonts } from './fonts.js';
import { searchPlaces, placeName } from './geocode.js';
import { encodeState, decodeState } from './state.js';

const $ = (id) => document.getElementById(id);
const mapEl = $('map');
const status = (msg) => ($('status').textContent = msg);
const searchStatus = (msg) => ($('search-status').textContent = msg);
const ATTRIBUTION = '© OpenStreetMap contributors · OpenFreeMap';

// A shared link (#map=…&theme=…) restores the exact view and settings; see state.js.
const init = decodeState(location.hash);
const setIf = (id, v) => { if (v !== undefined) $(id).value = v; };
if ([...$('paper').options].some((o) => o.value === init.paper)) $('paper').value = init.paper;
if (init.orient === 'portrait' || init.orient === 'landscape') $('orient').value = init.orient;
setIf('dpi', init.dpi);
setIf('exag', init.exag);
setIf('title', init.title);
setIf('subtitle', init.sub);
if (init.elev) $('elev').checked = true;
if (init.trees) $('trees').checked = true;

const map = new maplibregl.Map({
  container: mapEl,
  style,
  center: init.lat !== undefined ? [init.lon, init.lat] : [106.8272, -6.1754], // default: Monas (National Monument), Jakarta
  zoom: init.zoom ?? 15.5,
  pitch: init.pitch ?? 60,
  bearing: init.bearing ?? -20,
  maxPitch: 85,
  attributionControl: { compact: true },
});
map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }));
map.addControl(new maplibregl.GeolocateControl({ fitBoundsOptions: { maxZoom: 15.5 } }));
// Compact attribution starts expanded; collapse it to the (i) button.
map.once('load', () => mapEl.querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show'));

// Style edits need the style parsed. Don't gate on isStyleLoaded(): it is false whenever tiles are
// loading, and 'load' fires only once, so a click made meanwhile was silently dropped.
let ready = false;
map.once('load', () => {
  ready = true;
  applyTheme(map, theme); // apply whatever was picked before the first load
  updateTerrain();
});

// Reverse right-drag rotate and pitch.
// shortcut: wraps private MapLibre 5.24 internals, switch to rotateSpeed/pitchSpeed options once a release ships them.
for (const [h, key] of [[map.dragRotate._mouseRotate, 'bearingDelta'], [map.dragRotate._mousePitch, 'pitchDelta']]) {
  const move = h._moveFunction;
  h._moveFunction = (...args) => {
    const d = move(...args);
    if (d?.[key]) d[key] = -d[key];
    return d;
  };
}

// Theme picker: each button previews the theme's ground, buildings, park, water and main roads.
let theme = themes[init.theme] ?? themes.sage;
for (const [key, t] of Object.entries(themes)) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.dataset.theme = key;
  btn.setAttribute('aria-pressed', t === theme);
  const swatch = document.createElement('span');
  swatch.className = 'swatch';
  swatch.style.background = `linear-gradient(90deg, ${t.bg} 0 22%, ${t.building} 22% 40%, ${t.park} 40% 58%, ${t.water} 58% 76%, ${t.minor} 76% 88%, ${t.major} 88%)`;
  btn.append(swatch, Object.assign(document.createElement('span'), { textContent: t.name }));
  btn.addEventListener('click', () => {
    theme = t;
    if (ready) applyTheme(map, t);
    for (const b of $('themes').querySelectorAll('button')) b.setAttribute('aria-pressed', b === btn);
    drawOverlay();
  });
  $('themes').append(btn);
}

// Font pairing picker: each button previews its title and subtitle faces.
linkFonts();
let fontPair = fontPairs[init.font] ?? fontPairs.geist;
for (const [key, p] of Object.entries(fontPairs)) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.dataset.font = key;
  btn.setAttribute('aria-pressed', p === fontPair);
  const t = Object.assign(document.createElement('span'), { className: 't', textContent: p.title.upper ? p.name.toUpperCase() : p.name });
  t.style.cssText = `font-family: "${p.title.family}", ${p.title.fallback}; font-weight: ${p.title.weight}; letter-spacing: ${p.title.spacing}em`;
  const s = Object.assign(document.createElement('span'), { className: 's', textContent: `${p.sub.family} · 3.15° N` });
  s.style.cssText = `font-family: "${p.sub.family}", ${p.sub.fallback}; font-weight: ${p.sub.weight}; letter-spacing: ${p.sub.spacing}em;` + (p.sub.upper ? 'text-transform: uppercase' : '');
  btn.append(t, s);
  btn.addEventListener('click', () => {
    fontPair = p;
    for (const b of $('fonts').querySelectorAll('button')) b.setAttribute('aria-pressed', b === btn);
    drawOverlay();
  });
  $('fonts').append(btn);
}

// Camera toolbar. "View from N" puts the camera north of the centre looking south (bearing 180).
const DIRS = { N: 180, NE: -135, E: -90, SE: -45, S: 0, SW: 45, W: 90, NW: 135 };
const toolButton = (label, title, onClick) => Object.assign(document.createElement('button'), { type: 'button', textContent: label, title, onclick: onClick });
// Remember picked targets so a direction click doesn't cut a running tilt short (and vice versa).
let target = null;
const ease = (change) => {
  stopOrbit();
  target = { pitch: map.getPitch(), bearing: map.getBearing(), ...target, ...change };
  map.easeTo({ ...target, duration: 800 });
};
map.on('movestart', (e) => { if (e.originalEvent) target = null; }); // user drag takes over
for (const p of [45, 60]) $('tilts').append(toolButton(p + '°', `Tilt ${p}°`, () => ease({ pitch: p })));
for (const [d, b] of Object.entries(DIRS)) $('dirs').append(toolButton(d, `View from ${d}`, () => ease({ bearing: b })));
function syncToolbar() {
  const pitch = map.getPitch(), bearing = map.getBearing();
  for (const btn of $('tilts').children) btn.setAttribute('aria-pressed', Math.abs(parseFloat(btn.textContent) - pitch) < 0.5);
  for (const btn of $('dirs').children) {
    const diff = Math.abs(((DIRS[btn.textContent] - bearing) % 360 + 540) % 360 - 180);
    btn.setAttribute('aria-pressed', diff < 0.5);
  }
}
map.on('moveend', syncToolbar);
map.on('load', syncToolbar);

// Orbit: a slow turntable for previewing the 3D scene. Any drag, key or toolbar pick stops it.
// Runs as chained 90° linear eases on MapLibre's own animation loop: per-frame setBearing fired
// moveend every frame, which re-synced the toolbar and re-armed the hash save 60 times a second.
let orbiting = false, orbitGen = 0;
function stopOrbit() {
  if (!orbiting) return;
  orbiting = false;
  orbitGen++;
  map.stop(true); // true: keep a drag that is just starting
  $('orbit').setAttribute('aria-pressed', false);
}
function orbitStep(gen) {
  if (!orbiting || gen !== orbitGen) return;
  map.easeTo({ bearing: map.getBearing() + 90, duration: 22500, easing: (t) => t }); // ~4°/s, a full turn in 90 s
  map.once('moveend', () => orbitStep(gen));
}
function toggleOrbit() {
  if (orbiting) return stopOrbit();
  target = null;
  orbiting = true;
  $('orbit').setAttribute('aria-pressed', true);
  orbitStep(++orbitGen);
}
$('orbit').addEventListener('click', toggleOrbit);
map.on('movestart', (e) => { if (e.originalEvent) stopOrbit(); });

// Elevation: 3D terrain + hillshade, sharing the 'dem' source.
function updateTerrain() {
  const on = $('elev').checked, exaggeration = +$('exag').value;
  $('exag-out').textContent = exaggeration + '×';
  $('exag').disabled = !on;
  drawOverlay(); // attribution line gains or loses the DEM credit
  if (!ready) return; // the first 'load' applies the current controls
  map.setTerrain(on ? { source: 'dem', exaggeration } : null);
  map.setLayoutProperty('hillshade', 'visibility', on ? 'visible' : 'none');
}
for (const id of ['elev', 'exag']) $(id).addEventListener('input', updateTerrain);

// Paper size in inches, honouring orientation.
function paperInches() {
  const [a, b, unit] = $('paper').value.split(',');
  const k = unit === 'mm' ? 1 / 25.4 : 1;
  const [w, h] = [a * k, b * k].sort((x, y) => x - y);
  return $('orient').value === 'portrait' ? [w, h] : [h, w];
}

// On-screen frame keeps the paper's aspect ratio, so export framing = what you see.
function fitFrame() {
  const [w, h] = paperInches();
  const box = mapEl.closest('main');
  const pad = innerWidth <= 720 ? 16 : 48;
  const s = Math.min((box.clientWidth - pad) / w, (box.clientHeight - document.querySelector('.toolbar').offsetHeight - 12 - pad) / h);
  mapEl.style.width = Math.floor(w * s) + 'px';
  mapEl.style.height = Math.floor(h * s) + 'px';
  map.resize();
  drawOverlay();
  updateSize();
}
['paper', 'orient'].forEach((id) => $(id).addEventListener('change', fitFrame));
addEventListener('resize', fitFrame);

// Largest canvas the GPU can render; probed once.
let maxPxCache;
function gpuMax() {
  if (maxPxCache) return maxPxCache;
  const gl = document.createElement('canvas').getContext('webgl2');
  if (!gl) throw new Error('WebGL2 is not available in this browser');
  maxPxCache = Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE), gl.getParameter(gl.MAX_RENDERBUFFER_SIZE));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return maxPxCache;
}
const clampDpi = () => Math.min(600, Math.max(72, Math.round(+$('dpi').value) || 300));

// Live output size under the DPI field, with the GPU cap the export will hit.
function updateSize() {
  const [w, h] = paperInches(), dpi = clampDpi();
  let max;
  try { max = gpuMax(); } catch { max = Infinity; }
  const k = Math.min(1, max / (w * dpi), max / (h * dpi));
  const el = $('size');
  el.textContent = `${Math.round(w * dpi * k)} × ${Math.round(h * dpi * k)} px` +
    (k < 1 ? ` · GPU cap: ${Math.floor(dpi * k)} dpi` : ` · ${(w * 2.54).toFixed(1)} × ${(h * 2.54).toFixed(1)} cm`);
  el.classList.toggle('warn', k < 1);
}
$('dpi').addEventListener('input', updateSize);
$('dpi').addEventListener('change', () => { $('dpi').value = clampDpi(); updateSize(); });

// On-screen labels: the same drawing code as the export, at screen size, so the frame is WYSIWYG.
const overlay = $('labels');
let overlaySeq = 0;
async function drawOverlay() {
  const n = ++overlaySeq;
  await loadLabelFonts();
  if (n !== overlaySeq) return; // a newer redraw started while fonts loaded
  const dpr = devicePixelRatio || 1;
  overlay.width = Math.round(mapEl.clientWidth * dpr);
  overlay.height = Math.round(mapEl.clientHeight * dpr);
  const ctx = overlay.getContext('2d');
  paintHaze(ctx, overlay.width, overlay.height);
  paintLabels(ctx, overlay.width, overlay.height);
}
map.on('pitchend', drawOverlay); // haze strength follows pitch
for (const id of ['title', 'subtitle']) $(id).addEventListener('input', drawOverlay);

// Settings and view live in the URL hash (debounced: Safari throttles replaceState).
let saveTimer;
function currentHash() {
  const c = map.getCenter();
  return encodeState({
    zoom: map.getZoom(), lat: c.lat, lon: c.lng, bearing: map.getBearing(), pitch: map.getPitch(),
    theme: Object.keys(themes).find((k) => themes[k] === theme), font: Object.keys(fontPairs).find((k) => fontPairs[k] === fontPair),
    paper: $('paper').value, orient: $('orient').value, dpi: clampDpi(), exag: +$('exag').value, elev: $('elev').checked, trees: $('trees').checked,
    title: $('title').value.trim(), sub: $('subtitle').value.trim(),
  });
}
function saveState() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => history.replaceState(null, '', currentHash()), 300);
}
map.on('moveend', saveState);
for (const ev of ['input', 'change', 'click']) document.querySelector('aside').addEventListener(ev, saveState);
fitFrame();

// Trees: rebuilt from rendered wood and city-park polygons whenever the view settles somewhere new.
// Not the 'park' source-layer: it holds protected-area boundaries (heritage zones, reserves) that span rivers and streets.
const TREE_FILTER = ['any', ['==', ['get', 'class'], 'wood'], ['==', ['get', 'subclass'], 'park']];
let trees = { type: 'FeatureCollection', features: [] };
let lastView = '';
map.on('idle', () => {
  const c = map.getCenter();
  const view = [c.lng, c.lat, map.getZoom(), map.getBearing(), map.getPitch(), mapEl.clientWidth, mapEl.clientHeight, $('trees').checked]
    .map((v) => (typeof v === 'number' ? v.toFixed(5) : v)).join();
  if (view === lastView) return;
  lastView = view;
  const on = $('trees').checked && map.getZoom() >= 13.5;
  const rendered = (opts) => (on ? map.queryRenderedFeatures(opts) : []).flatMap((f) =>
    f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates : []);
  const detail = map.getZoom() >= 15, max = detail ? 20000 : 60000; // shaped trees up close, simple blocks further out
  trees = scatterTrees(rendered({ layers: ['grass', 'wood'], filter: TREE_FILTER }), { detail, max, exclude: rendered({ layers: ['water', 'buildings'] }) });
  map.getSource('trees').setData(trees);
  status(trees.count >= max ? `Tree cap reached (${max / 1000}k); zoom in for full cover.` : '');
});

$('trees').addEventListener('input', () => map.triggerRepaint()); // the next 'idle' rebuilds (or clears) them

// Place search UI. Providers and the Nominatim fallback live in geocode.js.
const input = $('search').q, list = $('results');
let hits = [], active = -1, timer, ctrl;

const detail = (p) => [p.city !== p.name && p.city, p.state, p.country].filter(Boolean).join(', ');

function render() {
  list.replaceChildren(...hits.map((f, i) => {
    const li = document.createElement('li');
    li.id = 'result-' + i;
    li.role = 'option';
    li.setAttribute('aria-selected', i === active);
    li.append(f.properties.name || detail(f.properties), Object.assign(document.createElement('small'), { textContent: detail(f.properties) }));
    li.addEventListener('mousedown', (e) => { e.preventDefault(); pick(i); }); // mousedown beats input blur
    return li;
  }));
  list.hidden = !hits.length;
  input.setAttribute('aria-expanded', hits.length > 0);
  if (active >= 0) input.setAttribute('aria-activedescendant', 'result-' + active);
  else input.removeAttribute('aria-activedescendant');
}

// fallback: allow Nominatim (Enter only, never while typing).
async function search(q, fallback = false) {
  ctrl?.abort();
  ctrl = new AbortController();
  try {
    hits = await searchPlaces(q, { signal: ctrl.signal, fallback });
    active = -1;
    render();
    searchStatus(hits.length ? '' : `No match for "${q}".`);
  } catch (err) {
    if (err.name === 'AbortError') return;
    searchStatus(fallback ? 'Search failed: ' + err.message : 'Live suggestions unavailable. Press Enter to search.');
  }
}

function pick(i) {
  const f = hits[i];
  if (!f) return;
  const [lon, lat] = f.geometry.coordinates;
  map.flyTo({ center: [lon, lat], zoom: 15.5 });
  input.value = f.properties.name || detail(f.properties);
  autoFillTitle(input.value);
  if (!$('subtitle').value || $('subtitle').value === filled?.text) fillCoords(lat, lon);
  pinLabels(lon, lat);
  hits = [];
  render();
}

// Search fills the title, but never overwrites one the user typed.
let autoTitle = null;
function autoFillTitle(name) {
  const cur = $('title').value;
  if (cur && cur !== autoTitle) return;
  $('title').value = autoTitle = name;
  drawOverlay();
}

// Surprise me: landmark cities that look good tilted in 3D. [name, lon, lat, zoom, bearing]
const LANDMARKS = [
  // Americas
  ['Manhattan, New York', -73.9855, 40.758, 15, 30], ['San Francisco', -122.4, 37.79, 14.6, -20], ['Chicago', -87.6298, 41.8819, 15.2, 90],
  ['Toronto', -79.3871, 43.6426, 15, -60], ['Vancouver', -123.1207, 49.2827, 14.6, 150], ['Seattle', -122.3493, 47.6205, 14.8, -140],
  ['Las Vegas', -115.1728, 36.1147, 15, 70], ['Mexico City', -99.1332, 19.4326, 15.2, 10], ['Rio de Janeiro', -43.1566, -22.9486, 14, -60],
  ['Buenos Aires', -58.3816, -34.6037, 15.2, 40],
  // Europe
  ['London', -0.1246, 51.5007, 15.3, -110], ['Paris', 2.2945, 48.8584, 15.3, -40], ['Rome', 12.4922, 41.8902, 15.5, 60],
  ['Venice', 12.3358, 45.4372, 15.5, 0], ['Barcelona', 2.1744, 41.4036, 15.3, 45], ['Madrid', -3.7038, 40.4168, 15.4, -30],
  ['Lisbon', -9.1393, 38.7107, 15, 170], ['Amsterdam', 4.8936, 52.3731, 15.4, 20], ['Berlin', 13.3777, 52.5163, 15.3, -80],
  ['Prague', 14.4213, 50.0875, 15.5, 110], ['Vienna', 16.3731, 48.2085, 15.5, -20], ['Budapest', 19.0457, 47.5071, 15, -100],
  ['Athens', 23.7257, 37.9715, 15.3, 30], ['Istanbul', 28.9802, 41.0086, 15.3, 120], ['Moscow', 37.6208, 55.7539, 15.2, 160],
  // Africa and Middle East
  ['Cairo', 31.1342, 29.9792, 14.6, 45], ['Cape Town', 18.4241, -33.9249, 13.6, 200], ['Dubai', 55.2744, 25.1972, 15, -30],
  // Asia and Oceania
  ['Mumbai', 72.8347, 18.922, 15, -50], ['Bangkok', 100.4913, 13.75, 15.3, 20], ['Kuala Lumpur', 101.7117, 3.1579, 15.3, -160],
  ['Singapore', 103.8598, 1.2834, 15.3, -150], ['Jakarta', 106.8272, -6.1754, 15.5, -20], ['Hong Kong', 114.1588, 22.281, 14.8, 160],
  ['Shanghai', 121.4997, 31.2397, 14.8, -70], ['Taipei', 121.5654, 25.034, 15, 30], ['Seoul', 126.978, 37.5665, 15, 0],
  ['Tokyo', 139.7005, 35.6595, 15.5, 20], ['Kyoto', 135.7681, 35.0116, 15, -40], ['Sydney', 151.2153, -33.8568, 15, -120],
  ['Melbourne', 144.9631, -37.8136, 15.2, 60],
];
let lastLandmark = -1;
$('surprise').addEventListener('click', () => {
  let i;
  do i = Math.floor(Math.random() * LANDMARKS.length); while (i === lastLandmark);
  lastLandmark = i;
  const [name, lon, lat, zoom, bearing] = LANDMARKS[i];
  stopOrbit();
  target = null;
  map.flyTo({ center: [lon, lat], zoom, bearing, pitch: 60, duration: 4000 });
  input.value = name;
  $('title').value = autoTitle = name; // Surprise always relabels; search keeps a typed title
  fillCoords(lat, lon);
  pinLabels(lon, lat);
  searchStatus('');
});

$('copy-link').addEventListener('click', async () => {
  clearTimeout(saveTimer);
  history.replaceState(null, '', currentHash());
  try {
    await navigator.clipboard.writeText(location.href);
    status('Link copied. It opens this exact view and settings.');
  } catch {
    status('Copy failed; copy the address bar instead.');
  }
});

// Subtitle coordinates. Switching format rewrites the subtitle only if it still holds filled-in coords.
let coordFormat = 'DD', filled = null;
function fillCoords(lat, lon) {
  filled = { lat, lon, text: formatCoords(lat, lon, coordFormat) };
  $('subtitle').value = filled.text;
  drawOverlay();
}
$('fill-subtitle').addEventListener('click', () => {
  const c = map.getCenter();
  fillCoords(c.lat, c.lng);
});
$('coord-format').addEventListener('click', (e) => {
  coordFormat = coordFormat === 'DD' ? 'DMS' : 'DD';
  e.target.textContent = coordFormat;
  e.target.title = 'Switch to ' + (coordFormat === 'DD' ? 'DMS' : 'DD');
  if (filled && $('subtitle').value === filled.text) fillCoords(filled.lat, filled.lon);
});

// Title: city + country at the map centre, via Photon reverse geocoding.
$('fill-title').addEventListener('click', async () => {
  const c = map.getCenter();
  status('Looking up place…');
  try {
    const name = await placeName(c.lat, c.lng);
    if (!name) return status('No place found here.');
    $('title').value = autoTitle = name; // filled, not typed: keeps following the map
    drawOverlay();
    status('');
  } catch (err) {
    status('Place lookup failed: ' + err.message);
  }
});

// First visit or a link without labels: start with the place and coordinates in view.
// The title goes through autoFillTitle, so a later search can still relabel it and a typed title wins.
if (!$('subtitle').value) $('fill-subtitle').click();
if (!$('title').value) {
  const c = map.getCenter();
  placeName(c.lat, c.lng).then((name) => { if (name) { autoFillTitle(name); saveState(); } }).catch(() => {}); // labels are optional; stay quiet
}

// Auto-filled labels follow the map centre; typed ones stay. The title waits for the view to settle,
// since each lookup is a reverse-geocoding call, and drops answers for a centre already left.
let labelAt = null, titleTimer, titleSeq = 0;
function pinLabels(lon, lat) { // search and Surprise label their own target; don't geocode over it
  labelAt = [lon, lat];
  clearTimeout(titleTimer);
  titleSeq++;
}
map.on('moveend', () => {
  const c = map.getCenter();
  if (labelAt && map.project(labelAt).dist(map.project(c)) < 2) return; // rotate, tilt or orbit: centre unchanged
  labelAt = c;
  if (filled && $('subtitle').value === filled.text) fillCoords(c.lat, c.lng);
  const t = $('title').value;
  if (t && t !== autoTitle) return;
  clearTimeout(titleTimer);
  const seq = ++titleSeq;
  titleTimer = setTimeout(() => placeName(c.lat, c.lng)
    .then((name) => { if (name && seq === titleSeq) { autoFillTitle(name); saveState(); } })
    .catch(() => {}), 800);
});

input.addEventListener('input', () => {
  clearTimeout(timer);
  ctrl?.abort();
  searchStatus('');
  const q = input.value.trim();
  if (q.length < 3) { hits = []; return render(); }
  timer = setTimeout(() => search(q), 400);
});
input.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { hits = []; return render(); }
  if (!hits.length || (e.key !== 'ArrowDown' && e.key !== 'ArrowUp')) return;
  e.preventDefault();
  active = (active + (e.key === 'ArrowDown' ? 1 : -1) + hits.length) % hits.length;
  render();
  list.children[active].scrollIntoView({ block: 'nearest' });
});
input.addEventListener('blur', () => { hits = []; render(); });
$('search').addEventListener('submit', async (e) => {
  e.preventDefault();
  const q = input.value.trim();
  if (!q) return;
  if (!hits.length) { clearTimeout(timer); await search(q, true); } // Enter before results, or Photon down
  pick(Math.max(active, 0));
});

$('export').addEventListener('click', async () => {
  const btn = $('export');
  btn.disabled = true;
  btn.setAttribute('aria-busy', true);
  stopOrbit();
  try {
    await exportPng();
  } catch (err) {
    console.error(err);
    status('Export failed: ' + err.message);
  } finally {
    btn.disabled = false;
    btn.removeAttribute('aria-busy');
  }
});

// Shortcuts: / search, O orbit, Ctrl/Cmd+E export. Plain keys are ignored while typing.
addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'e') {
    e.preventDefault();
    if (!$('export').disabled && !$('preview').open) $('export').click();
    return;
  }
  if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest('input, select, textarea, [contenteditable]') || $('preview').open) return;
  if (e.key === '/') { e.preventDefault(); input.focus(); input.select(); }
  else if (e.key.toLowerCase() === 'o') toggleOrbit();
});

async function exportPng() {
  const [wIn, hIn] = paperInches();
  const dpi = clampDpi();
  const cssW = mapEl.clientWidth, cssH = mapEl.clientHeight;
  const maxPx = gpuMax();
  const want = wIn * dpi / cssW;
  const ratio = Math.min(want, maxPx / cssW, maxPx / cssH);
  const effDpi = Math.round(ratio * cssW / wIn);
  status(`Rendering ${Math.round(cssW * ratio)} × ${Math.round(cssH * ratio)} px…` +
    (ratio < want ? ` GPU limit ${maxPx}px: ${effDpi} dpi instead of ${dpi}.` : ''));

  const holder = Object.assign(document.createElement('div'), {
    style: `position:fixed;left:-100000px;top:0;width:${cssW}px;height:${cssH}px`,
  });
  document.body.append(holder);
  const s = map.getStyle();
  s.sources.trees.data = trees;
  s.terrain = map.getTerrain() ?? undefined;
  const ex = new maplibregl.Map({
    container: holder, style: s, interactive: false, attributionControl: false, fadeDuration: 0,
    center: map.getCenter(), zoom: map.getZoom(), bearing: map.getBearing(), pitch: map.getPitch(), maxPitch: 85,
    pixelRatio: ratio, maxCanvasSize: [maxPx, maxPx], canvasContextAttributes: { preserveDrawingBuffer: true },
  });
  try {
    await ex.once('idle');
    const src = ex.getCanvas();
    const out = Object.assign(document.createElement('canvas'), { width: src.width, height: src.height });
    const ctx = out.getContext('2d');
    ctx.drawImage(src, 0, 0);
    paintHaze(ctx, out.width, out.height);
    paperFinish(ctx, out.width, out.height);
    await loadLabelFonts();
    paintLabels(ctx, out.width, out.height);
    const blob = await new Promise((r) => out.toBlob(r, 'image/png'));
    if (!blob) throw new Error('canvas too large to encode');
    const name = ($('title').value.trim() || 'citymap').replace(/[^\w-]+/g, '-');
    openPreview(blob, `${name}-${wIn.toFixed(1)}x${hIn.toFixed(1)}in-${effDpi}dpi.png`,
      `${out.width} × ${out.height} px · ${effDpi} dpi · ${(blob.size / 1048576).toFixed(1)} MB`);
    status('');
  } finally {
    ex.remove();
    holder.remove();
  }
}

// Export preview dialog; the blob URL lives until the dialog closes.
let previewBlob = null, previewName = '';
function openPreview(blob, filename, info) {
  previewBlob = blob;
  previewName = filename;
  const url = URL.createObjectURL(blob);
  $('preview-img').src = url;
  Object.assign($('preview-download'), { href: url, download: filename });
  $('preview-info').textContent = `${filename} · ${info}`;
  $('preview').showModal();
}
$('preview-close').addEventListener('click', () => $('preview').close());
$('preview').addEventListener('close', () => {
  URL.revokeObjectURL($('preview-img').src);
  $('preview-img').removeAttribute('src');
  previewBlob = null;
  $('export').focus();
});
// Copy and Share appear only where the browser supports them for PNG files.
$('preview-copy').hidden = !(window.ClipboardItem && navigator.clipboard?.write);
$('preview-copy').addEventListener('click', async (e) => {
  try {
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': previewBlob })]);
    e.target.textContent = 'Copied';
  } catch {
    e.target.textContent = 'Copy failed';
  }
  setTimeout(() => (e.target.textContent = 'Copy image'), 2000);
});
$('preview-share').hidden = !navigator.canShare?.({ files: [new File([''], 'x.png', { type: 'image/png' })] });
$('preview-share').addEventListener('click', async () => {
  const file = new File([previewBlob], previewName, { type: 'image/png' });
  try {
    await navigator.share({ files: [file], title: $('title').value.trim() || 'Citymap' });
  } catch (err) {
    if (err.name !== 'AbortError') status('Share failed: ' + err.message);
  }
});

// Centred label line in face f, shrunk to fit 90% of the width.
function drawLine(ctx, text, f, px, x, y, maxW) {
  const s = f.upper ? text.toUpperCase() : text;
  ctx.font = cssFont(f, px);
  ctx.letterSpacing = f.spacing * px + 'px';
  const w = ctx.measureText(s).width;
  if (w > maxW) return drawLine(ctx, text, f, px * maxW / w, x, y, maxW);
  ctx.fillText(s, x + (f.spacing * px) / 2, y); // letterSpacing adds trailing space; recentre
  ctx.letterSpacing = '0px';
}

// Canvas won't trigger webfont loading itself; fetch before drawing or it falls back silently.
function loadLabelFonts() {
  const { title: tf, sub: sf } = fontPair;
  return Promise.all([document.fonts.load(cssFont(tf, 16), $('title').value.trim() || 'A'), document.fonts.load(cssFont(sf, 16), $('subtitle').value.trim() || 'A')]);
}

// Aerial haze: the far (upper) part of a tilted view fades into the ground colour. MapLibre's own fog
// only renders with terrain on, so this stands in for it otherwise.
function paintHaze(ctx, W, H) {
  const k = Math.min(1, Math.max(0, (map.getPitch() - 30) / 40));
  if (!k || map.getTerrain()) return;
  const g = ctx.createLinearGradient(0, 0, 0, H * 0.55);
  g.addColorStop(0, theme.bg + Math.round(k * 0.7 * 255).toString(16).padStart(2, '0'));
  g.addColorStop(1, theme.bg + '00');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H * 0.55);
}

// Printed look for the export: a soft vignette. Before labels, so text stays crisp.
// (No grain: noise made the PNG about 5x larger.)
function paperFinish(ctx, W, H) {
  const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.45, W / 2, H / 2, Math.hypot(W, H) / 2);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(0,0,0,0.12)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}

function paintLabels(ctx, W, H) {
  const title = $('title').value.trim(), sub = $('subtitle').value.trim();
  const u = Math.min(W, H) / 100;
  const { title: tf, sub: sf } = fontPair;
  if (title || sub) {
    const band = u * (sub ? 16 : 12);
    const g = ctx.createLinearGradient(0, H - band * 1.6, 0, H);
    g.addColorStop(0, theme.bg + '00');
    g.addColorStop(0.4, theme.bg + 'eb');
    ctx.fillStyle = g;
    ctx.fillRect(0, H - band * 1.6, W, band * 1.6);
    ctx.textAlign = 'center';
    ctx.fillStyle = theme.ink;
    if (title) drawLine(ctx, title, tf, u * 6, W / 2, H - band * (sub ? 0.5 : 0.35), W * 0.9);
    if (sub) drawLine(ctx, sub, sf, u * 2.4, W / 2, H - band * 0.22, W * 0.9);
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = theme.ink + 'b3';
  ctx.font = cssFont({ ...sf, weight: 400 }, u * 0.65);
  ctx.fillText(ATTRIBUTION + ($('elev').checked ? ' · ' + DEM_ATTRIBUTION : ''), W / 2, H - u * 1.2);
}
