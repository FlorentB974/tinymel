#!/usr/bin/env node
// tinymel — minimal live YMML (Melbourne) aircraft viewer.
// Zero-dependency Node server: serves ./public and proxies the ADS-B feed
// (upstream APIs send no CORS headers, so the browser cannot call them itself).

import http from 'node:http';
import { readFile, realpath, stat } from 'node:fs/promises';
import { extname, join, normalize as normalizePath, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createWeatherService } from './weather.js';

const ROOT = fileURLToPath(new URL('./public/', import.meta.url));
const PORT = Number(process.env.PORT ?? 5173);

const AIRPORT = { lat: -37.6733, lon: 144.8433, icao: 'YMML' };
const RADIUS_NM = Number(process.env.RADIUS_NM ?? 15);
// Upstreams: opendata.adsb.fi asks for <=1 req/s, api.adsb.lol allows ~500/day.
// A server-side cache plus a >=2s floor keeps us polite with a 5s client poll.
const CACHE_MS = Number(process.env.CACHE_MS ?? 2000);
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

function corsHeaders(allowedOrigin) {
  return {
    'Access-Control-Allow-Origin': allowedOrigin,
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    ...(allowedOrigin === '*' ? {} : { Vary: 'Origin' }),
  };
}

async function serveStatic(res, pathname, send) {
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

async function handleRequest(req, res, cors, getWeather) {
  const url = new URL(req.url, `http://${req.headers.host ?? 'localhost'}`);
  function send(res, status, body, headers = {}) {
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', ...cors, ...headers });
    res.end(typeof body === 'string' ? body : JSON.stringify(body));
  }

  if (req.method === 'OPTIONS') {
    res.writeHead(204, cors);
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

  if (url.pathname === '/api/meta') {
    return send(res, 200, { icao: AIRPORT.icao, ...AIRPORT, radiusNm: RADIUS_NM, sources: SOURCES.map((s) => s.name) });
  }

  if (url.pathname === '/api/weather') {
    if (req.method !== 'GET') return send(res, 405, { error: 'method not allowed' }, { Allow: 'GET, OPTIONS' });
    return send(res, 200, await getWeather(), { 'Cache-Control': 'no-store' });
  }

  return serveStatic(res, url.pathname, send);
}

export function createServer({ env = process.env, fetchWeather = fetch, now = Date.now } = {}) {
  const cors = corsHeaders((env.ALLOWED_ORIGIN ?? '*').trim());
  const getWeather = createWeatherService({ icao: AIRPORT.icao, env, fetchWeather, now });
  return http.createServer((req, res) => handleRequest(req, res, cors, getWeather));
}

const main = process.argv[1] && await realpath(process.argv[1]).catch(() => null);
if (main === fileURLToPath(import.meta.url)) {
  createServer().listen(PORT, () => {
    console.log(
      `tinymel  →  http://localhost:${PORT}  (${AIRPORT.icao}, r=${RADIUS_NM}nm, CORS ${ALLOWED_ORIGIN})`,
    );
  });
}
