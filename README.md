# tinymel

A deliberately small, live view of aircraft around **Melbourne Airport (YMML)**.
The default map is a tilted 3D-style miniature with Melbourne's runways,
taxiways, terminals and surrounding terrain. Zoom in for gate numbers, jet
bridges and runway markings. Aircraft move with live ADS-B reports. The
front end builds the miniature from files in `public/` and runs on GitHub Pages
without a build step, accounts or API keys.

3D aircraft use the reported ICAO aircraft type or category. They show the
operator's representative fleet livery when the feed identifies a supported
airline. Special liveries depend on the individual aircraft. The mouse wheel
and trackpad zoom continuously around the pointer.

The **Weather** panel shows the latest YMML observation (METAR or SPECI) and
the TAF forecast in Melbourne time. The 3D miniature can illustrate wind,
cloud cover, rain and daylight. Select a prevailing forecast period to preview
its weather while aircraft continue to update live.

![tinymel screenshot](docs/screenshot.jpg)

## Run it

Requires Node 18+ (uses `fetch` and `AbortSignal.timeout`).

```sh
npm start            # http://localhost:5173
PORT=8080 npm start  # somewhere else
npm run dev          # restart on file changes
```

The app has no runtime dependencies. The browser regression test uses Node 20+
and Playwright.

```sh
npm ci
npx playwright install chromium
npm test
```

### Local weather

With Node 22 or later, copy `.env.example` to `.env`, put your CheckWX key in
`CHECKWX_API_KEY`, and run `npm run dev:weather`. The local app uses the
same-origin Node API. `.env` is Git-ignored and lives outside `public/`.
If you already export `CHECKWX_API_KEY` in your shell, `npm start` and
`npm run dev` also use it. With no key, the map and aircraft work and the
weather panel shows that reports are unavailable. The tests use fixtures.

## Controls

| Control | What it does |
| --- | --- |
| **Ground** | Show/hide aircraft on the ground (the apron gets busy) |
| **Labels** | Callsign + altitude labels next to each aircraft |
| **Trails** | Fading breadcrumb trail behind each aircraft |
| **Map view** | Switch between the 3D miniature, Esri satellite imagery and the Esri dark map |
| **Traffic** | Slide-out list, sorted ground-first then by altitude; click to jump |
| **Weather** | Read YMML observations and forecasts, preview a forecast period or toggle the miniature effects |
| **Centre on airport** | Return to the view of both runways |

Colour is an altitude band: amber = on the ground, green = below 5,000 ft,
blue = below 15,000 ft, purple = above. Click any aircraft for type, registration,
altitude, ground speed, track, vertical rate, squawk and operator; the popup links
out to the aircraft's history.

Satellite and dark map screenshots from before the redesign:

![dark basemap](docs/screenshot-dark.jpg)

## How it works

```
browser ──5 s poll──▶ server.js ──2 s cache──▶ adsb.fi  (fallback: adsb.lol)
   ▲                     │
   └── JSON, trimmed ────┘
         public/airport.json + public/scene.json (OSM geometry, baked once)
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

Basemaps are keyless. The miniature uses bundled OpenStreetMap geometry.
Esri World Imagery and Esri Dark Gray Canvas load tiles on demand.

## Configuration

| Env var | Default | Meaning |
| --- | --- | --- |
| `PORT` | `5173` | HTTP port |
| `RADIUS_NM` | `15` | Search radius around YMML, nautical miles |
| `CACHE_MS` | `2000` | Upstream cache / minimum poll interval, ms |
| `ALLOWED_ORIGIN` | `*` | CORS origin for `/api/*`; set it to the Pages origin in production |
| `CHECKWX_API_KEY` | unset | Optional weather API key, stored on the Node host |
| `CHECKWX_METAR_CACHE_MS` | `900000` | How often the API can refresh the observation, ms |
| `CHECKWX_TAF_CACHE_MS` | `3600000` | How often the API can refresh the forecast, ms |
| `CHECKWX_TIMEOUT_MS` | `5000` | CheckWX request timeout, ms |
| `WEATHER_OBSERVATION_MAX_AGE_MS` | `5400000` | Age at which an observation is marked old and miniature effects stop, ms |

Client-side constants (poll interval, trail length) live in `CFG` at the top of
`public/app.js`.

## Airport geometry

`public/airport.json` is generated once from OpenStreetMap, not at runtime:

```sh
npm run airport      # queries Overpass for YMML runway + apron ways
```

Runway centrelines and apron outlines come from OSM and are © OpenStreetMap
contributors (ODbL) — the code is MIT, the database keeps its own terms. See
[NOTICE](NOTICE).

`public/scene.json` contains the remaining miniature geometry. It includes
mapped gate identifiers, terminal heights, road widths, lane counts, crossings,
bridge levels, and parking bays where available. The road model includes mapped
covered connections above ground. The renderer aligns inferred parking bays
with mapped aisles using outlines computed by the data bake. Roof surfaces,
some ground markings, and taxiway lights are illustrated. Python is only needed
when regenerating the bundled scenery. To regenerate it, run
`python3 scripts/bake-scene.py west.osm core.osm east.osm northwest.osm north.osm south.osm`.
Fetch those XML extracts from the [OpenStreetMap map API](https://api.openstreetmap.org/api/0.6/map)
using the following `bbox` values in the same order.

| Extract | Bounding box (west, south, east, north) |
| --- | --- |
| West | `144.794,-37.697,144.827,-37.645` |
| Core | `144.821,-37.692,144.861,-37.650` |
| East | `144.859,-37.69,144.888,-37.648` |
| Northwest | `144.796,-37.647,144.829,-37.633` |
| North | `144.828,-37.651,144.868,-37.632` |
| South | `144.826,-37.707,144.871,-37.691` |

## Deploying

Two shapes, both exercised against the live feeds.

### 1. Node host + static front end (recommended for a public site)

`server.js` is a normal HTTP service: it serves `public/` *and* the proxy, so it
works alone, or as a CORS-enabled API behind Pages.

- **Render** — the repo carries a blueprint (`render.yaml`: free plan, Singapore,
  `/healthz`, `ALLOWED_ORIGIN` set to the TinyMel fork’s Pages origin).
  Dashboard → **New → Blueprint** → select your TinyMel repository and apply.
  Free instances sleep after 15 min idle, so the
  first load after a quiet spell waits ~40 s before the map fills in.
- **Any VPS / Fly / Railway** — `PORT=8080 ALLOWED_ORIGIN=https://you.github.io npm start`
  behind a process manager or in Docker.

Then point the static page at it and redeploy:

```html
<meta name="tinymel-api" content="https://tinymel-api.onrender.com/" />
<meta name="tinymel-api-fallback" content="https://tinymel-api.<you>.workers.dev/" />
```

The fallback is optional: the client tries the primary first with a 6 s timeout
and only then the spare, which is what makes the Worker deployment a useful
cold-start cushion for a free Render instance. The HUD's `via …` shows which
feed answered; hover it to see which host served.

This path is the one to use if more than a couple of people will watch: adsb.fi
allows ~1 request/second with no daily cap, and the 2 s server cache means a
crowd still costs one upstream call per 2 s.

#### Enable weather on GitHub Pages

1. Deploy the Node API on an HTTPS host. Set `CHECKWX_API_KEY` in that host’s
   environment. For an existing Render service, add it under **Environment**.
   Set `ALLOWED_ORIGIN` to the Pages origin, including the scheme and host only
   (for this fork, `https://florentb974.github.io`).
2. In the GitHub repository’s **Settings → Secrets and variables → Actions →
   Variables**, set `TINYMEL_WEATHER_API_URL` to the public HTTPS base URL of
   the Node API. The Pages workflow writes this URL into the static HTML. If
   the variable is unset, the frontend uses the configured primary API.
3. Run the **pages** workflow to publish the URL, then open Weather on the
   site. Keep the CheckWX key in the Node host’s environment and the Pages
   variable limited to the API URL.

The Node host requests weather independently of traffic. With the default
refresh intervals, one continuously used instance schedules up to 120 CheckWX
requests per day before restarts. Check your account’s allowance before
enabling public weather. [CheckWX plans](https://www.checkwxapi.com/pricing)

### 2. Static host + Cloudflare Worker

`worker/worker.js` is the same proxy as an edge function, with CORS and a 2 s
edge cache. It works, but read the quota before relying on it:

| Feed | From a Worker | Limit |
| --- | --- | --- |
| adsb.fi | ❌ Cloudflare WAF challenge (`cdn-loop`) | 1 req/s, no daily cap |
| adsb.lol | ✅ | **500 req/day per IP** (1,000 with a free key) |

One tab polling every 5 s is ~17,000 requests/day, so the Worker deployment is a
demo, not a public site — it degrades to `429` and an empty map under sustained
watching. Cloudflare's own 100k/day allowance is irrelevant here; the bottleneck
is the feed.

Options that are **not** recommended: public CORS relays (fragile, and you are
shifting load onto a stranger's box), keyed APIs called from the browser (the
key is public in a static bundle), or a GitHub Actions cron that snapshots the
feed (5-minute floor — no longer live).

## Known limits

- Position updates are ~5 s apart on the upstream side; the map is a smoothed
  view of that, not a radar feed.
- No aircraft "details" enrichment beyond what the feed carries (no route or
  schedule data).
- The miniature covers the airport and its immediate surroundings. The other
  basemaps cover the full flight feed area.
- The miniature uses a fixed oblique projection with illustrated building
  heights. The satellite view offers more detail at close zoom.

## License

Code is [MIT](LICENSE) © 2026 Thomas Wostyn — use it, fork it, ship it.

`public/airport.json` and `public/scene.json` stay under ODbL. Live traffic is
fetched from adsb.fi / adsb.lol under their terms. Basemap imagery is Esri's,
displayed with attribution. Screenshots in `docs/` document the running app.
See [NOTICE](NOTICE) for these terms and the bundled font licenses.
