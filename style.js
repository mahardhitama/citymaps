// Colour themes. Every theme sets the same keys; applyTheme swaps paint values without reloading tiles.
export const themes = {
  // Light grounds + white buildings only: dark themes turned dense cores into unreadable mush.
  coastal: {
    name: 'Coastal', shade: '#2d3f52', bg: '#eef2f5', grass: '#dfe7e1', wood: '#bccbbd', park: '#cfdcd2', water: '#9cc0d6',
    halo: '#d9e7f0', path: '#9fb0bf', minor: '#6d8399', major: '#33506e', motorway: '#1f3a5a', rail: '#22324a',
    building: '#ffffff', tree: ['#86a98a', '#a0bfa3'], ink: '#1f3a5a',
  },
  parchment: {
    name: 'Parchment', shade: '#4e463d', bg: '#f2efe8', grass: '#e6e3d6', wood: '#cfccb7', park: '#dcd9ca', water: '#bccac7',
    halo: '#e3e7e1', path: '#b9a78b', minor: '#8a7259', major: '#6a5440', motorway: '#56402e', rail: '#4a3a2e',
    building: '#fcfbf7', tree: ['#949c74', '#aab08c'], ink: '#4a3f2c',
  },
  pastel: {
    name: 'Pastel', shade: '#5d4e86', bg: '#f7f0ea', grass: '#dcebd0', wood: '#bcdcae', park: '#cde5bf', water: '#a9d6e5',
    halo: '#d6ecf3', path: '#c3b5dc', minor: '#a28fcb', major: '#7d68b3', motorway: '#e48aa6', rail: '#6b5b95',
    building: '#ffffff', tree: ['#9fcf8f', '#b6dca6'], ink: '#4f3f80',
  },
  sage: {
    name: 'Sage', shade: '#3c4a3e', bg: '#eef0e8', grass: '#dfe5d1', wood: '#b9c6a3', park: '#cdd6b8', water: '#a7c3bf',
    halo: '#dce7e3', path: '#9aa79a', minor: '#6b7f6e', major: '#3f5645', motorway: '#2f4436', rail: '#2a3b30',
    building: '#fbfbf7', tree: ['#7f9a5f', '#9ab27a'], ink: '#2f4436',
  },
  // Cherry-blossom spring: blush ground, pale indigo water, pink crowns, plum ink.
  sakura: {
    name: 'Sakura', shade: '#5a4650', bg: '#f8f2f1', grass: '#e8ecdf', wood: '#c9d4bb', park: '#dde5d2', water: '#c3d4df',
    halo: '#e3ebf0', path: '#e0b9c1', minor: '#d48ea0', major: '#b65a73', motorway: '#8c3d55', rail: '#4b3a44',
    building: '#fffcfc', tree: ['#efb4c4', '#f7ccd7'], ink: '#5c2f3e',
  },
  terracotta: {
    name: 'Terracotta', shade: '#52443e', bg: '#f3f1ee', grass: '#e5e3d8', wood: '#cdcbb7', park: '#dbd9cc', water: '#b3c7c6',
    halo: '#e2e8e5', path: '#c99a83', minor: '#c47a5c', major: '#b0533a', motorway: '#8e3b28', rail: '#5e3a2e',
    building: '#fdfcfa', tree: ['#9ba37a', '#b2b892'], ink: '#62362a',
  },
};

const width = (lo, hi) => ['interpolate', ['exponential', 1.6], ['zoom'], 12, lo, 18, hi];
const notTunnel = ['!=', ['get', 'brunnel'], 'tunnel'];
const roadClass = (classes) => ['all', notTunnel, ['in', ['get', 'class'], ['literal', classes]]];
const line = (id, classes, lo, hi, extra = {}) => ({
  id, type: 'line', source: 'omt', 'source-layer': 'transportation', filter: roadClass(classes),
  layout: { 'line-join': 'round', 'line-cap': 'round' },
  paint: { 'line-width': width(lo, hi), ...extra },
});
const fill = (id, sourceLayer, filter) => ({ id, type: 'fill', source: 'omt', 'source-layer': sourceLayer, paint: {}, ...(filter && { filter }) });

const mix = (a, b, k) => '#' + [1, 3, 5].map((i) => {
  const x = parseInt(a.slice(i, i + 2), 16), y = parseInt(b.slice(i, i + 2), 16);
  return Math.round(x + (y - x) * k).toString(16).padStart(2, '0');
}).join('');

// layer id -> [paint property, theme value]
const paintFor = (t) => ({
  bg: ['background-color', t.bg],
  grass: ['fill-color', t.grass],
  wood: ['fill-color', t.wood],
  park: ['fill-color', t.park],
  'water-halo': ['line-color', t.halo],
  water: ['fill-color', t.water],
  waterway: ['line-color', t.water],
  paths: ['line-color', t.path],
  'roads-minor': ['line-color', t.minor],
  'roads-major-case': ['line-color', t.major],
  'roads-major': ['line-color', mix(t.major, t.bg, 0.55)],
  'roads-motorway-case': ['line-color', t.motorway],
  'roads-motorway': ['line-color', mix(t.motorway, t.bg, 0.5)],
  rail: ['line-color', t.rail],
  'building-shadow': ['fill-color', t.shade],
  // Taller buildings drift toward the shade colour so skylines and landmarks stand out.
  buildings: ['fill-extrusion-color', ['interpolate', ['linear'], ['coalesce', ['get', 'render_height'], 0],
    10, t.building, 60, mix(t.building, t.shade, 0.12), 150, mix(t.building, t.shade, 0.28)]],
  trees: ['fill-extrusion-color', ['case', ['==', ['get', 'part'], 0], t.shade, ['match', ['get', 'shade'], 0, t.tree[0], t.tree[1]]]],
  hillshade: ['hillshade-shadow-color', t.shade],
});

export const DEM_ATTRIBUTION = 'Elevation: Mapzen Terrain Tiles (SRTM, GMTED2010, ETOPO1 and others)';
const DEM = {
  type: 'raster-dem', encoding: 'terrarium', tileSize: 256, maxzoom: 15,
  tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],
  attribution: DEM_ATTRIBUTION,
};

// Aerial haze: the far city fades into the theme's ground colour.
const skyFor = (t) => ({
  'sky-color': t.bg, 'horizon-color': t.bg, 'fog-color': t.bg,
  'sky-horizon-blend': 0.6, 'horizon-fog-blend': 0.7, 'fog-ground-blend': 0.25, 'atmosphere-blend': 0,
});

export function applyTheme(map, t) {
  for (const [id, [prop, value]] of Object.entries(paintFor(t))) map.setPaintProperty(id, prop, value);
  map.setSky(skyFor(t));
}

const layers = [
  { id: 'bg', type: 'background', paint: {} },
  fill('grass', 'landcover', ['in', ['get', 'class'], ['literal', ['grass', 'farmland', 'wetland']]]),
  fill('wood', 'landcover', ['==', ['get', 'class'], 'wood']),
  fill('park', 'park'),
  {
    id: 'hillshade', type: 'hillshade', source: 'dem-hillshade', layout: { visibility: 'none' }, // off by default; app.js toggles it
    paint: { 'hillshade-exaggeration': 0.35, 'hillshade-highlight-color': 'rgba(255,255,255,0.25)', 'hillshade-accent-color': 'rgba(0,0,0,0)' },
  },
  { id: 'water-halo', type: 'line', source: 'omt', 'source-layer': 'water', paint: { 'line-width': width(2, 14), 'line-blur': 4 } },
  fill('water', 'water'),
  { id: 'waterway', type: 'line', source: 'omt', 'source-layer': 'waterway', paint: { 'line-width': width(0.5, 6) } },
  line('paths', ['path'], 0.3, 2, { 'line-opacity': 0.8 }),
  line('roads-minor', ['minor', 'service', 'track'], 0.5, 7),
  line('roads-major-case', ['primary', 'secondary', 'tertiary'], 1, 13),
  line('roads-major', ['primary', 'secondary', 'tertiary'], 0.5, 9.5),
  line('roads-motorway-case', ['motorway', 'trunk'], 1.5, 18),
  line('roads-motorway', ['motorway', 'trunk'], 0.8, 13.5),
  line('rail', ['rail', 'transit'], 1, 5),
  { // contact shadow: the footprint nudged away from the light, under the extrusion
    id: 'building-shadow', type: 'fill', source: 'omt', 'source-layer': 'building', minzoom: 13,
    paint: {
      // Screen-anchored like the light, falling away from it (light sits low-left of the viewer).
      'fill-opacity': 0.3, 'fill-translate-anchor': 'viewport',
      'fill-translate': ['interpolate', ['exponential', 2], ['zoom'], 13, ['literal', [0.3, -0.4]], 18, ['literal', [9, -12]]],
    },
  },
  {
    id: 'buildings', type: 'fill-extrusion', source: 'omt', 'source-layer': 'building', minzoom: 13,
    paint: {
      'fill-extrusion-height': ['max', ['coalesce', ['get', 'render_height'], 0], 4],
      'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
      'fill-extrusion-vertical-gradient': true,
    },
  },
  { id: 'trees', type: 'fill-extrusion', source: 'trees', paint: { 'fill-extrusion-height': ['get', 'h'], 'fill-extrusion-base': ['get', 'b'] } },
];
const initial = paintFor(themes.pastel);
for (const l of layers) l.paint[initial[l.id][0]] = initial[l.id][1];

export const style = {
  version: 8,
  sources: {
    omt: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' },
    trees: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
    // AWS Open Data "Terrain Tiles": global, public, no key.
    dem: DEM,
    'dem-hillshade': DEM, // MapLibre renders better with separate sources for terrain and hillshade
  },
  // No colour fades: with terrain on, MapLibre caches the draped layers from the fade's first
  // frame (still the old colours) and doesn't redraw them until the camera moves.
  transition: { duration: 0, delay: 0 },
  // Lower, slightly stronger sun than before so walls and roofs read as separate planes. Viewport-anchored:
  // a map-anchored sun left the camera-facing walls in shade whenever the map was rotated toward it.
  sky: skyFor(themes.pastel),
  light: { anchor: 'viewport', color: '#ffffff', intensity: 0.45, position: [1.15, 210, 50] },
  layers,
};
