// tinymel edge proxy — lets the *static* front end (e.g. GitHub Pages) read the
// ADS-B feeds, which send no CORS headers of their own.
//
//   GET /api/aircraft?radius=15   →  same JSON shape as server.js
//
// Deploy:  npx wrangler deploy worker/worker.js --name tinymel-api
// Then set the front-end's API base:
//   <meta name="tinymel-api" content="https://tinymel-api.<you>.workers.dev/">

const AIRPORT = { lat: -37.6733, lon: 144.8433 };

// adsb.fi asks for <= 1 req/s; the edge cache means all visitors share the cost.
const CACHE_SECONDS = 2;
const WEATHER_CACHE_SECONDS = 300;
const ROUTE_CACHE_SECONDS = 1800;

// adsb.fi has no daily cap but refuses Cloudflare worker egress (WAF challenge),
// so adsb.lol — which allows it but caps at 500 req/day/IP — goes first.
const SOURCES = [
  {
    name: 'adsb.lol',
    url: ({ lat, lon, radius }) => `https://api.adsb.lol/v2/point/${lat}/${lon}/${radius}`,
    list: (body) => body.ac ?? body.aircraft,
  },
  {
    name: 'adsb.fi',
    url: ({ lat, lon, radius }) => `https://opendata.adsb.fi/api/v2/lat/${lat}/lon/${lon}/dist/${radius}`,
    list: (body) => body.aircraft ?? body.ac,
  },
];

/** Mirrors toView() in server.js — keep the two in sync. */
function toView(a) {
  const ground = a.alt_baro === 'ground' || a.alt_geom === 'ground' || a.on_ground === true;
  return {
    hex: a.hex,
    flight: typeof a.flight === 'string' ? a.flight.trim().replace(/@+$/, '') : '',
    reg: a.r ?? a.registration ?? '',
    type: a.t ?? '',
    desc: a.desc ?? '',
    operator: a.ownOp ?? '',
    lat: a.lat,
    lon: a.lon,
    alt: ground ? 0 : typeof a.alt_baro === 'number' ? a.alt_baro : null,
    ground,
    altGeom: typeof a.alt_geom === 'number' ? a.alt_geom : null,
    gs: typeof a.gs === 'number' ? a.gs : null,
    track: typeof a.track === 'number' ? a.track : null,
    heading: Number.isFinite(a.true_heading) ? a.true_heading : null,
    vs: typeof a.baro_rate === 'number' ? a.baro_rate : typeof a.geom_rate === 'number' ? a.geom_rate : null,
    squawk: a.squawk ?? '',
    category: a.category ?? '',
    seen: typeof a.seen_pos === 'number' ? a.seen_pos : null,
  };
}

async function fetchTraffic({ lat, lon, radius }) {
  const errors = [];
  for (const source of SOURCES) {
    try {
      const res = await fetch(source.url({ lat, lon, radius }), {
        headers: { Accept: 'application/json', 'User-Agent': 'tinymel-edge/0.1' },
        cf: { cacheTtl: 0 },
      });
      if (!res.ok) {
        const detail = (await res.text()).replace(/\s+/g, ' ').slice(0, 120);
        throw new Error(`HTTP ${res.status} ${detail}`);
      }
      const body = await res.json();
      const list = source.list(body);
      if (!Array.isArray(list)) throw new Error('unexpected payload shape');
      const aircraft = list
        .filter((a) => Number.isFinite(a.lat) && Number.isFinite(a.lon))
        .map(toView);
      return {
        source: source.name,
        generated: Date.now(),
        count: aircraft.length,
        // Diagnostics for sources that were skipped; harmless to clients.
        upstreamErrors: errors,
        aircraft,
      };
    } catch (err) {
      errors.push(`${source.name}: ${err.message}`);
    }
  }
  throw new Error(`all upstreams failed — ${errors.join('; ')}`);
}

async function fetchWeather() {
  const res = await fetch('https://aviationweather.gov/api/data/metar?ids=YMML&format=json', {
    headers: { Accept: 'application/json', 'User-Agent': 'tinymel-edge/0.1' },
    cf: { cacheTtl: 0 },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const list = await res.json();
  const m = Array.isArray(list) ? list[0] : null;
  if (!m) throw new Error('empty METAR response');
  return {
    icao: 'YMML',
    raw: m.rawOb ?? '',
    observedAt: m.reportTime ?? (typeof m.obsTime === 'number' ? new Date(m.obsTime * 1000).toISOString() : null),
    tempC: typeof m.temp === 'number' ? m.temp : null,
    windDir: m.wdir === 'VRB' ? 'VRB' : typeof m.wdir === 'number' ? m.wdir : null,
    windKt: typeof m.wspd === 'number' ? m.wspd : null,
    gustKt: typeof m.wgst === 'number' ? m.wgst : null,
    qnh: typeof m.altim === 'number' ? Math.round(m.altim) : null,
    flightCategory: m.fltCat ?? '',
    generated: Date.now(),
  };
}

async function fetchRoute(callsign) {
  const res = await fetch(`https://api.adsbdb.com/v0/callsign/${encodeURIComponent(callsign)}`, {
    headers: { Accept: 'application/json', 'User-Agent': 'tinymel-edge/0.1' },
    cf: { cacheTtl: 0 },
  });
  if (res.status === 404) return { callsign, unknown: true };
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const body = await res.json();
  const fr = body?.response?.flightroute;
  if (!fr?.origin || !fr?.destination) return { callsign, unknown: true };
  const place = (p) => ({
    iata: p.iata_code ?? '',
    icao: p.icao_code ?? '',
    city: p.municipality || p.name || '',
  });
  return {
    callsign,
    airline: fr.airline?.name ?? '',
    origin: place(fr.origin),
    destination: place(fr.destination),
  };
}

function json(body, status, origin, extra = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Cache-Control': 'no-store',
      ...extra,
    },
  });
}

export default {
  async fetch(request, env = {}, ctx = {}) {
    const url = new URL(request.url);
    const origin = env.ALLOWED_ORIGIN ?? '*';

    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: {
          'Access-Control-Allow-Origin': origin,
          'Access-Control-Allow-Methods': 'GET, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type',
          'Access-Control-Max-Age': '86400',
        },
      });
    }

    if (url.pathname === '/') {
      return json({ ok: true, icao: 'YMML', endpoint: '/api/aircraft?radius=15' }, 200, origin);
    }

    if (url.pathname === '/api/meta') {
      return json({ ok: true, icao: 'YMML', features: ['weather', 'route'] }, 200, origin);
    }

    const canCache = typeof caches !== 'undefined';

    if (url.pathname === '/api/weather') {
      const key = 'https://tinymel.internal/weather/YMML';
      if (canCache) {
        const hit = await caches.default.match(key);
        if (hit) return json(await hit.json(), 200, origin, { 'X-Tinymel-Cache': 'hit' });
      }
      try {
        const payload = await fetchWeather();
        if (canCache) {
          const put = caches.default.put(
            key,
            new Response(JSON.stringify(payload), {
              headers: { 'Content-Type': 'application/json', 'Cache-Control': `max-age=${WEATHER_CACHE_SECONDS}` },
            }),
          );
          if (ctx.waitUntil) ctx.waitUntil(put);
          else await put;
        }
        return json(payload, 200, origin, { 'X-Tinymel-Cache': 'miss' });
      } catch (err) {
        return json({ error: err.message }, 502, origin);
      }
    }

    if (url.pathname === '/api/route') {
      const callsign = String(url.searchParams.get('callsign') ?? '').trim().toUpperCase();
      if (!/^[A-Z0-9]{3,10}$/.test(callsign)) return json({ error: 'invalid callsign' }, 400, origin);
      const key = `https://tinymel.internal/route/${callsign}`;
      if (canCache) {
        const hit = await caches.default.match(key);
        if (hit) return json(await hit.json(), 200, origin, { 'X-Tinymel-Cache': 'hit' });
      }
      try {
        const payload = await fetchRoute(callsign);
        if (canCache) {
          const put = caches.default.put(
            key,
            new Response(JSON.stringify(payload), {
              headers: { 'Content-Type': 'application/json', 'Cache-Control': `max-age=${ROUTE_CACHE_SECONDS}` },
            }),
          );
          if (ctx.waitUntil) ctx.waitUntil(put);
          else await put;
        }
        return json(payload, 200, origin, { 'X-Tinymel-Cache': 'miss' });
      } catch (err) {
        return json({ error: err.message }, 502, origin);
      }
    }

    if (url.pathname !== '/api/aircraft') return json({ error: 'not found' }, 404, origin);

    const radius = Math.min(Math.max(Number(url.searchParams.get('radius')) || 15, 1), 250);
    const key = `https://tinymel.internal/aircraft/${radius}`;

    // Shared edge cache: one upstream call per CACHE_SECONDS, not one per visitor.
    if (canCache) {
      const hit = await caches.default.match(key);
      if (hit) return json(await hit.json(), 200, origin, { 'X-Tinymel-Cache': 'hit' });
    }

    try {
      const payload = await fetchTraffic({ ...AIRPORT, radius });
      if (canCache) {
        const put = caches.default.put(
          key,
          new Response(JSON.stringify(payload), {
            headers: { 'Content-Type': 'application/json', 'Cache-Control': `max-age=${CACHE_SECONDS}` },
          }),
        );
        if (ctx.waitUntil) ctx.waitUntil(put);
        else await put;
      }
      return json(payload, 200, origin, { 'X-Tinymel-Cache': 'miss' });
    } catch (err) {
      return json({ error: err.message }, 502, origin);
    }
  },
};
