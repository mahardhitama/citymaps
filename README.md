<p align="center">
  <img src="og.jpg" alt="A tilted 3D map of Monas, the National Monument in Jakarta, with the Citymaps wordmark" width="100%">
</p>

<h1 align="center">Citymaps</h1>

<p align="center">
  <strong>3D city maps from OpenStreetMap, styled for printing as wall art.</strong><br>
  Find any place, tilt it in 3D, pick a theme and fonts, and export a print-ready PNG.
</p>

<p align="center">
  <a href="https://mahardhitama-citymaps.vercel.app"><strong>Open the live app →</strong></a>
</p>

<p align="center">
  <img alt="No build step" src="https://img.shields.io/badge/build-none-243a49">
  <img alt="MapLibre GL JS 5" src="https://img.shields.io/badge/MapLibre_GL_JS-5-243a49">
  <img alt="Data: OpenStreetMap" src="https://img.shields.io/badge/data-OpenStreetMap-7ebc6f">
  <img alt="Licence: MIT" src="https://img.shields.io/badge/licence-MIT-56697a">
</p>

---

## 🚀 Run locally

No build step and no dependencies. Serve the folder over HTTP (ES modules don't load from `file://`):

```bash
python3 -m http.server 5173 --bind 127.0.0.1
```

Then open <http://localhost:5173>. Pushes to `main` deploy to Vercel automatically.

## 🗺️ Using it

- **Place:** type to search. Results appear after a short pause; ↑/↓ and Enter, or click.
  If Photon is down, suggestions stop but Enter still searches (via Nominatim).
- **Theme:** Coastal, Paper, Parchment, Pastel, Sage (default), Terracotta.
- **Label fonts:** 8 title/subtitle pairings (Geist, Playfair, Cormorant, DM Serif, Fraunces, Bebas, Space, Josefin), previewed in their own fonts.
- **Elevation:** 3D terrain and hillshade, 1× by default, up to 5× exaggeration. Flat cities need about 3×.
- **Camera toolbar** (bottom of map): 45° / 60° tilt; view from N, NE, E, SE, S, SW, W, NW.
  "View from N" puts the camera north of the centre, looking south.
- **Mouse:** drag to pan, right-drag to rotate and tilt (direction reversed from MapLibre's default), scroll to zoom.
- **Paper / Orientation / DPI:** the map frame takes the paper's shape; the export prints exactly what is in the frame.
- **Title / Subtitle:** optional. *Fill* puts in the city and country at the map centre, or its coordinates.
  *DD* / *DMS* switches the coordinate format.
- **Export PNG:** renders the frame offscreen at the chosen size and opens it in a fullscreen preview with size and DPI; click **Download PNG** to save it, or Esc to close.

### 🖨️ Print size limit

The export is capped by the GPU's maximum canvas size (usually 8192 or 16384 px on the long side).
Above that, the tool exports at the largest size it can and shows the effective DPI in the sidebar.
At 16384 px, a 24 × 36 in print comes out at about 455 dpi.

## 📚 Data sources

| Data | Source | Licence / attribution |
|---|---|---|
| Map tiles (buildings, roads, water, parks) | [OpenFreeMap](https://openfreemap.org), OpenMapTiles schema | © OpenStreetMap contributors (ODbL) |
| Elevation | [AWS Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) (Mapzen; SRTM, GMTED2010, ETOPO1, …) | Attribution to the listed sources |
| Place search and reverse lookup | [Photon](https://photon.komoot.io) by komoot; [Nominatim](https://nominatim.org) as fallback (Enter and Fill only, no type-ahead, per its usage policy) | OSM data; fair use |
| Fonts | Label pairings via [Fontsource](https://fontsource.org) (Geist, Playfair Display, Inter, Cormorant Garamond, Montserrat, DM Serif/Sans, Fraunces, Work Sans, Bebas Neue, IBM Plex Mono, Space Grotesk/Mono, Josefin Sans, Lato) | OFL-1.1 |

Exports always carry "© OpenStreetMap contributors", plus the elevation credit when elevation is on.
Keep both on prints: the licences require it.

Trees are not individual OSM trees. They are scattered over park and wood areas on a fixed grid,
so they stay in place as you pan. At most 60,000 trees are drawn per view.

## 📁 Files

| File | What it does |
|---|---|
| `index.html` | Page layout and sidebar |
| `app.js` | Map setup, trees, search, title and subtitle Fill buttons, camera toolbar, export |
| `style.js` | MapLibre style, colour themes, elevation sources |
| `trees.js` | Tree scattering on a global jittered grid |
| `coords.js` | DD / DMS coordinate formatting |
| `geocode.js` | Place search and reverse lookup, Photon with Nominatim fallback |
| `fonts.js` | Label font pairings and Fontsource loading |
| `favicon.svg`, `apple-touch-icon.png`, `og.jpg` | Browser icon, home-screen icon, social share image (1200 × 630) |
| `og-render.html` | Page that renders `og.jpg`; see below |
| `docs/` | Design spec, implementation plan |

To add a theme, add an entry to `themes` in `style.js` with the same keys as the others.
To add a font pairing, add an entry to `fontPairs` in `fonts.js`; the font must be on Fontsource.

### Share image

`og.jpg` is the link-preview image and the banner above. To refresh it, start the local server, edit the view in
`og-render.html`, then:

```bash
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --use-angle=swiftshader --enable-unsafe-swiftshader --hide-scrollbars --window-size=1200,630 --virtual-time-budget=25000 --screenshot=og.png http://localhost:5173/og-render.html && sips -s format jpeg -s formatOptions 85 og.png --out og.jpg && rm og.png
```

## ✅ Tests

```bash
node --test
```

Covers tree scattering (inside-only, stable across tile splits, holes, cap), coordinate formatting and Nominatim result parsing.

## ⚠️ Known limits

- The right-drag reversal hooks into MapLibre internals (pinned to 5.24 behaviour). Check it after a MapLibre upgrade.
- MapLibre is loaded from `unpkg.com/maplibre-gl@5`, so a newer 5.x may load.
- No circular "detail inside a ring" mask.
