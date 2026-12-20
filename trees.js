// Tree scatter on a global jittered grid: a point's position depends only on its grid cell,
// so trees stay put when a park is split across tiles or the view moves.
const M_PER_DEG = 111320;

function rand(i, j, salt) {
  let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(salt, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function inRing([x, y], ring) {
  let inside = false;
  for (let a = 0, b = ring.length - 1; a < ring.length; b = a++) {
    const [xa, ya] = ring[a], [xb, yb] = ring[b];
    if ((ya > y) !== (yb > y) && x < ((xb - xa) * (y - ya)) / (yb - ya) + xa) inside = !inside;
  }
  return inside;
}

export function inPolygon(pt, rings) {
  return inRing(pt, rings[0]) && !rings.slice(1).some((hole) => inRing(pt, hole));
}

function ngon(lng, lat, r, n = 8, rot = 0) {
  const dLat = r / M_PER_DEG, dLng = r / (M_PER_DEG * Math.cos((lat * Math.PI) / 180));
  const ring = [];
  for (let k = 0; k <= n; k++) {
    const t = rot + ((k % n) / n) * 2 * Math.PI;
    ring.push([lng + Math.cos(t) * dLng, lat + Math.sin(t) * dLat]);
  }
  return [ring];
}

// Crown silhouettes as stacked tiers: [start, end] as fractions of crown height, radius as a fraction of r.
// Broadleaf bulges in the middle and rounds off; conifer tapers to a point.
const BROADLEAF = [[0, 0.3, 0.72], [0.3, 0.72, 1], [0.72, 1, 0.55]];
const CONIFER = [[0, 0.38, 1], [0.38, 0.7, 0.66], [0.7, 1, 0.3]];

// One tree as stacked extrusions: a thin square trunk, then crown tiers. part 0 = trunk, 1 = crown.
// Without detail (zoomed out, where shapes are a few pixels) a tree is one crown block, so 4x more fit the cap.
function tree(lng, lat, s, conifer, shade, rot, detail) {
  const h = conifer ? 9 + s * 9 : 7 + s * 7;
  const r = conifer ? 1.8 + s * 1.4 : 2.5 + s * 2.5;
  const crownBase = h * (conifer ? 0.18 : 0.34);
  if (!detail) return [{ type: 'Feature', properties: { part: 1, b: crownBase, h, shade }, geometry: { type: 'Polygon', coordinates: ngon(lng, lat, r * 0.85, 8, rot) } }];
  const parts = [{ props: { part: 0, b: 0, h: crownBase + 0.5, shade }, coords: ngon(lng, lat, 0.25 + s * 0.2, 4, rot) }];
  for (const [a, z, k] of conifer ? CONIFER : BROADLEAF) {
    const span = h - crownBase;
    parts.push({ props: { part: 1, b: crownBase + a * span, h: crownBase + z * span, shade }, coords: ngon(lng, lat, r * k, 8, rot) });
  }
  return parts.map(({ props, coords }) => ({ type: 'Feature', properties: props, geometry: { type: 'Polygon', coordinates: coords } }));
}

function bbox(ring) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [x, y] of ring) {
    minX = Math.min(minX, x); maxX = Math.max(maxX, x);
    minY = Math.min(minY, y); maxY = Math.max(maxY, y);
  }
  return [minX, minY, maxX, maxY];
}

// polygons: array of GeoJSON Polygon coordinates ([outer, ...holes]) in lng/lat.
// exclude: polygons in the same form where no tree may stand (water, buildings: ponds and pavilions inside parks aren't holes in OSM).
// max counts trees (default 20k detailed, 60k simple); a detailed tree is 4 features. count = trees placed.
export function scatterTrees(polygons, { cell = 9, detail = true, max = detail ? 20000 : 60000, exclude = [] } = {}) {
  const dLat = cell / M_PER_DEG;
  const seen = new Set();
  const features = [];
  const holes = exclude.map((rings) => [bbox(rings[0]), rings]);
  const excluded = (x, y) => holes.some(([[a, b, c, d], rings]) => x >= a && x <= c && y >= b && y <= d && inPolygon([x, y], rings));
  let count = 0;
  for (const rings of polygons) {
    const [minX, minY, maxX, maxY] = bbox(rings[0]);
    for (let j = Math.floor(minY / dLat) - 1; j <= Math.ceil(maxY / dLat); j++) {
      // Column width depends only on the row, keeping the grid global.
      const dLng = cell / (M_PER_DEG * Math.cos((j * dLat * Math.PI) / 180));
      for (let i = Math.floor(minX / dLng) - 1; i <= Math.ceil(maxX / dLng); i++) {
        const key = i + ',' + j;
        if (seen.has(key) || rand(i, j, 1) < 0.2) continue; // 20% gaps so canopies read as clumps
        const lng = (i + rand(i, j, 2)) * dLng, lat = (j + rand(i, j, 3)) * dLat;
        if (!inPolygon([lng, lat], rings) || excluded(lng, lat)) continue;
        const parts = tree(lng, lat, rand(i, j, 4), rand(i, j, 6) < 0.25, rand(i, j, 5) < 0.5 ? 0 : 1, rand(i, j, 7) * Math.PI, detail);
        // The whole crown must clear exclusions, or canopies overhang building walls and pond edges.
        if (holes.length && parts.some((f) => f.geometry.coordinates[0].some(([x, y]) => excluded(x, y)))) continue;
        seen.add(key);
        features.push(...parts);
        if (++count >= max) return { type: 'FeatureCollection', features, count };
      }
    }
  }
  return { type: 'FeatureCollection', features, count };
}
