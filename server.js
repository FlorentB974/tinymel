#!/usr/bin/env node
// tinymel — minimal live YMML (Melbourne) aircraft viewer.
// Zero-dependency Node server: serves ./public and proxies the ADS-B feed
// (upstream APIs send no CORS headers, so the browser cannot call them itself).

import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize as normalizePath, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('./public/', import.meta.url));
const PORT = Number(process.env.PORT ?? 5173);

const AIRPORT = { lat: -37.6733, lon: 144.8433, icao: 'YMML' };
const RADIUS_NM = Number(process.env.RADIUS_NM ?? 15);
// Upstreams: opendata.adsb.fi asks for <=1 req/s, api.adsb.lol allows ~500/day.
// A server-side cache plus a >=2s floor keeps us polite with a 5s client poll.
const CACHE_MS = Number(process.env.CACHE_MS ?? 2000);
const WEATHER_CACHE_MS = 300_000;
const ROUTE_CACHE_MS = 1_800_000;
const ROUTE_CACHE_MAX = 300;
// Set this to the Pages origin when the front end is hosted elsewhere.
const ALLOWED_ORIGIN = (process.env.ALLOWED_ORIGIN ?? '*').trim();

const SOURCES = [
  {
    name: 'adsb.fi',
    url: (r) => `https://opendata.adsb.fi/api/v2/lat/${AIRPORT.lat}/lon/${AIRPORT.lon}/dist/${r}`,
    list: (j) => j.aircraft ?? j.ac,
  },
  {
    name: 'adsb.lol',
    url: (r) => `https://api.adsb.lol/v2/point/${AIRPORT.lat}/${AIRPORT.lon}/${r}`,
    list: (j) => j.ac ?? j.aircraft,
  },
];

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json',
};

/** Normalise a raw ADS-B record into the small shape the UI needs. */
function toView(a) {
  const ground = a.alt_baro === 'ground' || a.alt_geom === 'ground' || a.on_ground === true;
  const alt = ground ? 0 : typeof a.alt_baro === 'number' ? a.alt_baro : null;
  const flight = typeof a.flight === 'string' ? a.flight.trim().replace(/@+$/, '') : '';
  return {
    hex: a.hex,
    flight,
    reg: a.r ?? a.registration ?? '',
    type: a.t ?? '',
    desc: a.desc ?? '',
    operator: a.ownOp ?? '',
    lat: a.lat,
    lon: a.lon,
    alt,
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

let cache = { at: 0, payload: null, inflight: null };

async function fetchUpstream(radius) {
  const errors = [];
  for (const source of SOURCES) {
    const url = source.url(radius);
    try {
      const res = await fetch(url, {
        headers: {
          Accept: 'application/json',
          'User-Agent': 'tinymel/0.1 (local airport viewer)',
        },
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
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
        // Diagnostics for skipped sources; clients ignore it.
        upstreamErrors: errors,
        aircraft,
      };
    } catch (err) {
      errors.push(`${source.name}: ${err.message}`);
    }
  }
  throw new Error(`all upstreams failed — ${errors.join('; ')}`);
}

function getTraffic(radius) {
  const now = Date.now();
  if (cache.payload && now - cache.at < CACHE_MS) {
    return Promise.resolve({ ...cache.payload, cached: true, ageMs: now - cache.at });
  }
  cache.inflight ??= fetchUpstream(radius)
    .then((payload) => {
      cache = { at: Date.now(), payload, inflight: null };
      return payload;
    })
    .catch((err) => {
      cache.inflight = null;
      throw err;
    });
  return cache.inflight;
}

let weatherCache = { at: 0, payload: null, inflight: null };

async function fetchWeather() {
  const res = await fetch(`https://aviationweather.gov/api/data/metar?ids=${AIRPORT.icao}&format=json`, {
    headers: {
      Accept: 'application/json',
      'User-Agent': 'tinymel/0.1 (local airport viewer)',
    },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const list = await res.json();
  const m = Array.isArray(list) ? list[0] : null;
  if (!m) throw new Error('empty METAR response');
  return {
    icao: AIRPORT.icao,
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

function getWeather() {
  const now = Date.now();
  if (weatherCache.payload && now - weatherCache.at < WEATHER_CACHE_MS) {
    return Promise.resolve({ ...weatherCache.payload, cached: true });
  }
  weatherCache.inflight ??= fetchWeather()
    .then((payload) => {
      weatherCache = { at: Date.now(), payload, inflight: null };
      return payload;
    })
    .catch((err) => {
      weatherCache.inflight = null;
      throw err;
    });
  return weatherCache.inflight;
}

const routeCache = new Map();
const routeInflight = new Map();

function normalizeRoute(callsign, body) {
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

async function fetchRoute(callsign) {
  const res = await fetch(`https://api.adsbdb.com/v0/callsign/${encodeURIComponent(callsign)}`, {
    headers: {
      Accept: 'application/json',
      'User-Agent': 'tinymel/0.1 (local airport viewer)',
    },
    signal: AbortSignal.timeout(6000),
  });
  if (res.status === 404) return { callsign, unknown: true };
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return normalizeRoute(callsign, await res.json());
}

function getRoute(callsign) {
  const now = Date.now();
  const cached = routeCache.get(callsign);
  if (cached && now - cached.at < ROUTE_CACHE_MS) {
    return Promise.resolve(cached.payload);
  }
  if (!routeInflight.has(callsign)) {
    const req = fetchRoute(callsign)
      .then((payload) => {
        if (routeCache.size >= ROUTE_CACHE_MAX) {
          routeCache.delete(routeCache.keys().next().value);
        }
        routeCache.set(callsign, { at: Date.now(), payload });
        routeInflight.delete(callsign);
        return payload;
      })
      .catch((err) => {
        routeInflight.delete(callsign);
        throw err;
      });
    routeInflight.set(callsign, req);
  }
  return routeInflight.get(callsign);
}

function corsHeaders() {
  return {
    'Access-Control-Allow-Origin': ALLOWED_ORIGIN,
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    ...(ALLOWED_ORIGIN === '*' ? {} : { Vary: 'Origin' }),
  };
}

function send(res, status, body, headers = {}) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    ...corsHeaders(),
    ...headers,
  });
  res.end(typeof body === 'string' ? body : JSON.stringify(body));
}

async function serveStatic(req, res, pathname) {
  const rel = normalizePath(decodeURIComponent(pathname === '/' ? '/index.html' : pathname));
  const full = join(ROOT, rel);
  if (!full.startsWith(ROOT.replace(new RegExp(`${sep}$`), '') + sep)) {
    return send(res, 403, { error: 'forbidden' });
  }
  try {
    const info = await stat(full);
    if (!info.isFile()) throw new Error('not a file');
    const body = await readFile(full);
    res.writeHead(200, {
      'Content-Type': MIME[extname(full)] ?? 'application/octet-stream',
      'Content-Length': body.length,
      'Cache-Control': 'no-cache',
    });
    res.end(body);
  } catch {
    send(res, 404, { error: 'not found' });
  }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host ?? 'localhost'}`);

  if (req.method === 'OPTIONS') {
    res.writeHead(204, corsHeaders());
    return res.end();
  }

  if (url.pathname === '/healthz') {
    return send(res, 200, { ok: true, aircraft: cache.payload?.count ?? 0, ageMs: cache.at ? Date.now() - cache.at : null });
  }

  if (url.pathname === '/api/aircraft') {
    const radius = Math.min(Math.max(Number(url.searchParams.get('radius')) || RADIUS_NM, 1), 250);
    try {
      const payload = await getTraffic(radius);
      return send(res, 200, payload, { 'Cache-Control': 'no-store' });
    } catch (err) {
      // Better to show the last good picture than an empty map.
      if (cache.payload) {
        console.warn(`[api] ${err.message} — serving ${Math.round((Date.now() - cache.at) / 1000)}s old data`);
        return send(res, 200, { ...cache.payload, stale: true, ageMs: Date.now() - cache.at }, { 'Cache-Control': 'no-store' });
      }
      console.error(`[api] ${err.message}`);
      return send(res, 502, { error: err.message });
    }
  }

  if (url.pathname === '/api/weather') {
    try {
      const payload = await getWeather();
      return send(res, 200, payload, { 'Cache-Control': 'no-store' });
    } catch (err) {
      if (weatherCache.payload) {
        return send(res, 200, { ...weatherCache.payload, stale: true }, { 'Cache-Control': 'no-store' });
      }
      return send(res, 502, { error: err.message });
    }
  }

  if (url.pathname === '/api/route') {
    const callsign = String(url.searchParams.get('callsign') ?? '').trim().toUpperCase();
    if (!/^[A-Z0-9]{3,10}$/.test(callsign)) {
      return send(res, 400, { error: 'invalid callsign' });
    }
    try {
      const payload = await getRoute(callsign);
      return send(res, 200, payload, { 'Cache-Control': 'private, max-age=1800' });
    } catch (err) {
      return send(res, 502, { error: err.message });
    }
  }

  if (url.pathname === '/api/meta') {
    return send(res, 200, {
      icao: AIRPORT.icao,
      ...AIRPORT,
      radiusNm: RADIUS_NM,
      sources: SOURCES.map((s) => s.name),
      features: ['weather', 'route'],
    });
  }

  return serveStatic(req, res, url.pathname);
});

server.listen(PORT, () => {
  console.log(
    `tinymel  →  http://localhost:${PORT}  (${AIRPORT.icao}, r=${RADIUS_NM}nm, CORS ${ALLOWED_ORIGIN})`,
  );
});
