import { style, themes, applyTheme, DEM_ATTRIBUTION } from './style.js';
import { scatterTrees } from './trees.js';
import { formatCoords } from './coords.js';
import { fontPairs, cssFont, linkFonts } from './fonts.js';
import { searchPlaces, placeName } from './geocode.js';

const $ = (id) => document.getElementById(id);
const mapEl = $('map');
const status = (msg) => ($('status').textContent = msg);
const searchStatus = (msg) => ($('search-status').textContent = msg);
const ATTRIBUTION = '© OpenStreetMap contributors · OpenFreeMap';

const map = new maplibregl.Map({
  container: mapEl,
  style,
  center: [106.8272, -6.1754], // Monas (National Monument), Jakarta
  zoom: 15.5,
  pitch: 60,
  bearing: -20,
  maxPitch: 85,
  attributionControl: { compact: true },
});
map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }));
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
let theme = themes.classic;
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
  });
  $('themes').append(btn);
}

// Font pairing picker: each button previews its title and subtitle faces.
linkFonts();
let fontPair = fontPairs.geist;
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
  });
  $('fonts').append(btn);
}

// Camera toolbar. "View from N" puts the camera north of the centre looking south (bearing 180).
const DIRS = { N: 180, NE: -135, E: -90, SE: -45, S: 0, SW: 45, W: 90, NW: 135 };
const toolButton = (label, title, onClick) => Object.assign(document.createElement('button'), { type: 'button', textContent: label, title, onclick: onClick });
// Remember picked targets so a direction click doesn't cut a running tilt short (and vice versa).
let target = null;
const ease = (change) => {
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

// Elevation: 3D terrain + hillshade, sharing the 'dem' source.
function updateTerrain() {
  const on = $('elev').checked, exaggeration = +$('exag').value;
  $('exag-out').textContent = exaggeration + '×';
  $('exag').disabled = !on;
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
  const s = Math.min((box.clientWidth - 48) / w, (box.clientHeight - 48) / h);
  mapEl.style.width = Math.floor(w * s) + 'px';
  mapEl.style.height = Math.floor(h * s) + 'px';
  map.resize();
}
['paper', 'orient'].forEach((id) => $(id).addEventListener('change', fitFrame));
addEventListener('resize', fitFrame);
fitFrame();

// Trees: rebuilt from rendered park/wood polygons whenever the view settles somewhere new.
let trees = { type: 'FeatureCollection', features: [] };
let lastView = '';
map.on('idle', () => {
  const c = map.getCenter();
  const view = [c.lng, c.lat, map.getZoom(), map.getBearing(), map.getPitch(), mapEl.clientWidth, mapEl.clientHeight]
    .map((v) => v.toFixed(5)).join();
  if (view === lastView) return;
  lastView = view;
  const polygons = map.getZoom() < 13.5 ? [] : map.queryRenderedFeatures({ layers: ['park', 'wood'] }).flatMap((f) =>
    f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates : []);
  trees = scatterTrees(polygons);
  map.getSource('trees').setData(trees);
  status(trees.features.length >= 60000 ? 'Tree cap reached (60k); zoom in for full cover.' : '');
});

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
  if (!$('title').value) $('title').value = input.value;
  if (!$('subtitle').value) fillCoords(lat, lon);
  hits = [];
  render();
}

// Subtitle coordinates. Switching format rewrites the subtitle only if it still holds filled-in coords.
let coordFormat = 'DD', filled = null;
function fillCoords(lat, lon) {
  filled = { lat, lon, text: formatCoords(lat, lon, coordFormat) };
  $('subtitle').value = filled.text;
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
    $('title').value = name;
    status('');
  } catch (err) {
    status('Place lookup failed: ' + err.message);
  }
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
  try {
    await exportPng();
  } catch (err) {
    console.error(err);
    status('Export failed: ' + err.message);
  } finally {
    btn.disabled = false;
  }
});

async function exportPng() {
  const [wIn, hIn] = paperInches();
  const dpi = Math.max(72, +$('dpi').value || 300);
  const cssW = mapEl.clientWidth, cssH = mapEl.clientHeight;
  const gl = document.createElement('canvas').getContext('webgl2');
  const maxPx = Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE), gl.getParameter(gl.MAX_RENDERBUFFER_SIZE));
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
    await drawLabels(ctx, out.width, out.height);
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
function openPreview(blob, filename, info) {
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

async function drawLabels(ctx, W, H) {
  const title = $('title').value.trim(), sub = $('subtitle').value.trim();
  const u = Math.min(W, H) / 100;
  const { title: tf, sub: sf } = fontPair;
  // Canvas won't trigger webfont loading itself; fetch before drawing or it falls back silently.
  await Promise.all([document.fonts.load(cssFont(tf, 16), title || 'A'), document.fonts.load(cssFont(sf, 16))]);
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
