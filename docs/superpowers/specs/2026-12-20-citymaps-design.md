# Citymaps — 3D OSM wall-art maps

## Intent
Personal tool. A wall-art map look (white 3D buildings, dark slate roads,
olive parks, dense trees, teal water) for any city, view it in 3D, export a print-quality PNG.

## Goals
- Tilted, rotatable 3D map in that style, any city (search box).
- Export current view as PNG at chosen paper size + DPI, optional title/coords line.
- "© OpenStreetMap contributors" on every export (ODbL).

## Non-goals
- Accounts, hosting, multi-user UI, saved projects.
- Circular detail mask: v2 if wanted.
- Exports beyond GPU max renderbuffer (8192–16384 px long side).

## Approaches
| Part | Options | Pick |
|---|---|---|
| Data | Overpass + own GeoJSON / OpenFreeMap vector tiles | OpenFreeMap tiles: no key, OpenMapTiles schema has building heights, zero preprocessing |
| Trees | three.js instanced meshes / `fill-extrusion` octagon blobs | `fill-extrusion`: no dependency, close enough at print scale |
| Export | Puppeteer headless / in-browser hidden map with `pixelRatio` | In-browser: no server, same cap either way |

## Design
- Single `index.html` + `style.js` (style JSON) + `app.js`; MapLibre GL from CDN, no build step.
  Run with any static server (`npx serve`).
- Style layers: background `#e9e7e2`; water fill `#8fb5b2` + pale halo line; park/wood fill
  `#b9c39c`; roads `#2c4656` width by class; rail `#1f2a44`; buildings white `fill-extrusion`
  using `render_height`/`render_min_height`, soft `light`.
- Trees: on `idle`, query rendered park/wood polygons in view, scatter points (density per m²,
  seeded so re-renders match), emit octagons into a GeoJSON source drawn as `fill-extrusion`
  (base 3 m, top 8–12 m, two greens).
- Export: panel with paper size (A3, A2, 50×70 cm, 24×36 in), DPI, title. Creates hidden map with
  same style/camera, CSS size = paper size at 96 dpi, `pixelRatio = dpi/96`, clamped to
  `MAX_RENDERBUFFER_SIZE` (warns when clamped). Waits `idle` + trees, draws title + attribution
  onto canvas, downloads PNG.

## Left to builder
Exact colours/widths tuning, tree density, title typography.
