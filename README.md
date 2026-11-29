# tinymel

A deliberately small, live view of aircraft around **Melbourne Airport (YMML)**.
Satellite or dark basemap, aircraft drawn where they actually are, callsigns on
the map, one popup with the basics. No build step, no runtime dependencies, no
accounts, no API keys.

![tinymel screenshot](docs/screenshot.jpg)

## Run it

Requires Node 18+ (uses `fetch` and `AbortSignal.timeout`).

```sh
npm start            # http://localhost:5173
PORT=8080 npm start  # somewhere else
npm run dev          # restart on file changes
```

There is nothing to install — `package.json` has no dependencies.

## Controls

| Control | What it does |
| --- | --- |
| **Ground** | Show/hide aircraft on the ground (the apron gets busy) |
| **Labels** | Callsign + altitude labels next to each aircraft |
| **Trails** | Fading breadcrumb trail behind each aircraft |
| **Dark map** | Toggle satellite imagery ⇄ Esri dark grey cartography |
| **Traffic** | Slide-out list, sorted ground-first then by altitude; click to jump |

Colour is an altitude band: amber = on the ground, green = below 5,000 ft,
cyan = below 15,000 ft, white = above. Click any aircraft for type, registration,
altitude, ground speed, track, vertical rate, squawk and operator; the popup links
out to the aircraft's history.

The other basemap, if satellite isn't your thing:

![dark basemap](docs/screenshot-dark.jpg)

## How it works

```
browser ──5 s poll──▶ server.js ──2 s cache──▶ adsb.fi  (fallback: adsb.lol)
   ▲                     │
   └── JSON, trimmed ────┘
         public/airport.json (OSM runways, baked once)
```

**Why not just fetch the feed from the browser?** Because the public ADS-B APIs
don't send CORS headers, so a static page cannot read them. `server.js` is a ~180
line, zero-dependency proxy that also normalises the payload down to the dozen
fields the UI needs (~1 KB per aircraft instead of ~2 KB of raw ADS-B).

`public/app.js` keeps a marker per ICAO hex and tweens position and heading over
each poll interval, so aircraft glide instead of teleporting. Aircraft that drop
out are dimmed for two polls before removal — receivers lose contact
momentarily, especially on the ground.

## Data sources and their limits

| Source | Auth | Limits |
| --- | --- | --- |
| [opendata.adsb.fi](https://opendata.adsb.fi/) | none | asks for ≤ 1 request/second |
| [adsb.lol](https://adsb.lol/) | none | 500 requests/day |

The server caches upstream responses for `CACHE_MS` and never polls faster than
that, so a 5 s browser poll is well inside both limits. Coverage of ground
traffic depends on community feeders near Tullamarine; MLAT-only targets are
excluded because they carry no position.

Basemaps are keyless: Esri World Imagery and Esri "Dark Gray" canvas (both
require the attribution shown on the map). The old CARTO dark raster now
watermarks keyless requests, so it is not used.

## Configuration

| Env var | Default | Meaning |
| --- | --- | --- |
| `PORT` | `5173` | HTTP port |
| `RADIUS_NM` | `15` | Search radius around YMML, nautical miles |
| `CACHE_MS` | `2000` | Upstream cache / minimum poll interval, ms |

Client-side constants (poll interval, trail length) live in `CFG` at the top of
`public/app.js`.

## Airport geometry

`public/airport.json` is generated once from OpenStreetMap, not at runtime:

```sh
npm run airport      # queries Overpass for YMML runway + apron ways
```

Runway centrelines and apron outlines come from OSM and are © OpenStreetMap
contributors (ODbL). Everything else in this project is yours to do as you like
with.

## Deploying

**With a Node host** (VPS, Fly, Render, Railway…): push the repo, `npm start`.
Nothing else to do.

**Static hosting (GitHub Pages, Netlify, S3…):** possible, but not bare. Tested
in a browser, `api.adsb.lol`, `opendata.adsb.fi` and `opensky-network.org` all
refuse cross-origin reads (`TypeError: Failed to fetch`); only reference-data
APIs such as `api.adsbdb.com` send `Access-Control-Allow-Origin: *`. So you need
one small function in front of the feed. `worker/worker.js` is that function, as
a Cloudflare Worker (no dependencies, same JSON shape as `server.js`):

```sh
npx wrangler deploy worker/worker.js --name tinymel-api   # or: cd worker && wrangler deploy
```

Then point the static page at it and redeploy:

```html
<meta name="tinymel-api" content="https://tinymel-api.<you>.workers.dev/" />
```

`public/index.html` already carries that tag (empty = same origin). The included
`.github/workflows/pages.yml` publishes `public/` to Pages on every push to
`main`; `airport.json` is committed, so the Pages build needs no build step.

Set `ALLOWED_ORIGIN` in `worker/wrangler.toml` to your Pages origin instead of
`*` once it works. Workers' free tier (100k requests/day) is plenty: the worker
caches the upstream response for 2 s at the edge, so all visitors share one
request per 2 s rather than one per visitor.

Options that are **not** recommended: public CORS relays (fragile, and you are
shifting the load onto a stranger's box), keyed APIs called from the browser
(the key is public in a static bundle), or a GitHub Actions cron that snapshots
the feed (5-minute floor — not live any more).

## Known limits

- Position updates are ~5 s apart on the upstream side; the map is a smoothed
  view of that, not a radar feed.
- No aircraft "details" enrichment beyond what the feed carries (no route or
  schedule data).
- Browsers without `backdrop-filter` get flat (unblurred) panels — cosmetic only.
