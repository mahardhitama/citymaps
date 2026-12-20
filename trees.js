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

function octagon(lng, lat, r) {
  const dLat = r / M_PER_DEG, dLng = r / (M_PER_DEG * Math.cos((lat * Math.PI) / 180));
  const ring = [];
  for (let k = 0; k <= 8; k++) {
    const t = ((k % 8) / 8) * 2 * Math.PI;
    ring.push([lng + Math.cos(t) * dLng, lat + Math.sin(t) * dLat]);
  }
  return [ring];
}

// polygons: array of GeoJSON Polygon coordinates ([outer, ...holes]) in lng/lat.
export function scatterTrees(polygons, { cell = 9, max = 60000 } = {}) {
  const dLat = cell / M_PER_DEG;
  const seen = new Set();
  const features = [];
  for (const rings of polygons) {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const [x, y] of rings[0]) {
      minX = Math.min(minX, x); maxX = Math.max(maxX, x);
      minY = Math.min(minY, y); maxY = Math.max(maxY, y);
    }
    for (let j = Math.floor(minY / dLat) - 1; j <= Math.ceil(maxY / dLat); j++) {
      // Column width depends only on the row, keeping the grid global.
      const dLng = cell / (M_PER_DEG * Math.cos((j * dLat * Math.PI) / 180));
      for (let i = Math.floor(minX / dLng) - 1; i <= Math.ceil(maxX / dLng); i++) {
        const key = i + ',' + j;
        if (seen.has(key) || rand(i, j, 1) < 0.2) continue; // 20% gaps so canopies read as clumps
        const lng = (i + rand(i, j, 2)) * dLng, lat = (j + rand(i, j, 3)) * dLat;
        if (!inPolygon([lng, lat], rings)) continue;
        seen.add(key);
        const s = rand(i, j, 4);
        features.push({
          type: 'Feature',
          properties: { b: 2 + s * 2, h: 7 + s * 7, shade: rand(i, j, 5) < 0.5 ? 0 : 1 },
          geometry: { type: 'Polygon', coordinates: octagon(lng, lat, 2.5 + s * 2.5) },
        });
        if (features.length >= max) return { type: 'FeatureCollection', features };
      }
    }
  }
  return { type: 'FeatureCollection', features };
}
