// Colour themes. Every theme sets the same keys; applyTheme swaps paint values without reloading tiles.
export const themes = {
  // Light grounds + white buildings only: dark themes turned dense cores into unreadable mush.
  coastal: {
    name: 'Coastal', shade: '#2d3f52', bg: '#eef2f5', grass: '#dfe7e1', wood: '#bccbbd', park: '#cfdcd2', water: '#9cc0d6',
    halo: '#d9e7f0', path: '#9fb0bf', minor: '#6d8399', major: '#33506e', motorway: '#1f3a5a', rail: '#22324a',
    building: '#ffffff', tree: ['#86a98a', '#a0bfa3'], ink: '#1f3a5a',
  },
  paper: {
    name: 'Paper', shade: '#4a4a4a', bg: '#f5f5f2', grass: '#ebebe6', wood: '#deded8', park: '#e4e4de', water: '#d6d9db',
    halo: '#e8eaeb', path: '#9a9a9a', minor: '#555555', major: '#262626', motorway: '#111111', rail: '#333333',
    building: '#ffffff', tree: ['#c4c4bd', '#d2d2cb'], ink: '#111111',
  },
  parchment: {
    name: 'Parchment', shade: '#5a4632', bg: '#efe6d2', grass: '#e2dbbf', wood: '#c6c19c', park: '#d5cfae', water: '#b7cac3',
    halo: '#e2e4d5', path: '#b9a78b', minor: '#8a7259', major: '#6a5440', motorway: '#56402e', rail: '#4a3a2e',
    building: '#fbf6eb', tree: ['#8e9a63', '#a6ae7a'], ink: '#4a3626',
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
  terracotta: {
    name: 'Terracotta', shade: '#6e3f2a', bg: '#f3e7d9', grass: '#e2d9bd', wood: '#c9c49a', park: '#d6cfaa', water: '#a9c6c3',
    halo: '#dfe6dc', path: '#c99a83', minor: '#c47a5c', major: '#b0533a', motorway: '#8e3b28', rail: '#5e3a2e',
    building: '#fbf5ec', tree: ['#9aa86a', '#b3bb7f'], ink: '#7a3524',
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
  'roads-major': ['line-color', t.major],
  'roads-motorway': ['line-color', t.motorway],
  rail: ['line-color', t.rail],
  buildings: ['fill-extrusion-color', t.building],
  trees: ['fill-extrusion-color', ['case', ['==', ['get', 'part'], 0], t.shade, ['match', ['get', 'shade'], 0, t.tree[0], t.tree[1]]]],
  hillshade: ['hillshade-shadow-color', t.shade],
});

export const DEM_ATTRIBUTION = 'Elevation: Mapzen Terrain Tiles (SRTM, GMTED2010, ETOPO1 and others)';
const DEM = {
  type: 'raster-dem', encoding: 'terrarium', tileSize: 256, maxzoom: 15,
  tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],
  attribution: DEM_ATTRIBUTION,
};

export function applyTheme(map, t) {
  for (const [id, [prop, value]] of Object.entries(paintFor(t))) map.setPaintProperty(id, prop, value);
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
  line('roads-major', ['primary', 'secondary', 'tertiary'], 1, 13),
  line('roads-motorway', ['motorway', 'trunk'], 1.5, 18),
  line('rail', ['rail', 'transit'], 1, 5),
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
const initial = paintFor(themes.sage);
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
  light: { anchor: 'viewport', color: '#ffffff', intensity: 0.35, position: [1.15, 200, 35] },
  layers,
};
