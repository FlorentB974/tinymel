import assert from 'node:assert/strict';
import { once } from 'node:events';
import { setTimeout } from 'node:timers/promises';
import test from 'node:test';
import * as application from '../server.js';

const pagesOrigin = 'https://example.github.io';
const apiKey = 'fixture-checkwx-secret';
const now = Date.parse('2026-11-30T13:00:00Z');
const metar = {
  icao: 'YMML',
  observed: '2026-11-30T12:45:00Z',
  report: { type: 'SPECI' },
  raw_text: 'SPECI YMML 301245Z AUTO VRB08G18KT 9999 +SHRA BR FEW012 BKN023 M01/M02 Q1004',
  wind: { speed: { kts: 8 }, gust: { kts: 18 } },
  clouds: [{ code: 'FEW', feet: 1200 }, { code: 'BKN', feet: 2300 }],
  conditions: [{ code: '+SHRA', text: 'Heavy rain showers' }, { code: 'BR', text: 'Mist' }],
  visibility: { meters: 9999 },
  pressure: { mb: 1004 },
  temperature: { celsius: -1 },
};

const checkwx = (...data) => Response.json({ results: data.length, data });
const taf = {
  icao: 'YMML',
  issued: '2026-11-30T11:15:00Z',
  period: { from: '2026-11-30T12:00:00Z', to: '2026-12-01T18:00:00Z' },
  raw_text: [
    'TAF AMD YMML 301115Z 3012/0118 00000KT CAVOK',
    'FM301650 31017G28KT 9999 -SHRA SCT020',
    'BECMG 3022/0100 27005KT 0400 FG',
    'FM010230 18012KT 9999 NSW NSC',
    'TEMPO 3014/3018 3000 RA BKN015',
    'INTER 3020/0103 1500 +SHRA OVC008',
    'PROB30 TEMPO 3023/0101 1200 +TSRA BKN010CB',
    'RMK FM010600 MOD TURB BLW 5000FT T 15 14 13 12 Q 1012 1013 1014 1015 TAF3=',
  ].join('\n'),
  forecast: [
    { section: '3012/0118 00000KT CAVOK', change: { code: 'INITIAL', period: { from: '2026-11-30T12:00:00Z', to: '2026-12-01T18:00:00Z' } } },
    {
      section: 'FM301650 31017G28KT 9999 -SHRA SCT020',
      change: { code: 'FM', period: { from: '2026-11-30T16:50:00Z' } },
      conditions: [{ code: '-SHRA', text: 'Light rain showers' }],
    },
  ],
};

async function startServer(t, options) {
  const server = application.createServer(options);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => {
    server.closeAllConnections();
    return new Promise((resolve) => server.close(resolve));
  });
  const address = `http://127.0.0.1:${server.address().port}`;
  return (path = '/api/weather', init = {}) => fetch(new URL(path, address), {
    headers: { Origin: pagesOrigin },
    ...init,
  });
}

test('an unconfigured local server exposes both weather products as unavailable without calling CheckWX', async (t) => {
  let requests = 0;
  const get = await startServer(t, {
    env: { ALLOWED_ORIGIN: pagesOrigin },
    fetchWeather() { requests++; },
  });

  const response = await get();
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('Access-Control-Allow-Origin'), pagesOrigin);
  assert.equal(response.headers.get('Cache-Control'), 'no-store');
  const preflight = await get('/api/weather', { method: 'OPTIONS' });
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get('Access-Control-Allow-Methods'), 'GET, OPTIONS');
  const unavailable = { status: 'unavailable', fetchedAt: null, reason: 'unconfigured', report: null };
  assert.deepEqual(await response.json(), {
    icao: 'YMML',
    source: 'CheckWX',
    observation: unavailable,
    forecast: unavailable,
  });
  assert.equal(requests, 0);
});

test('SPECI conditions stay readable when CheckWX has no TAF for YMML', async (t) => {
  const requests = [];
  const get = await startServer(t, {
    env: { CHECKWX_API_KEY: apiKey },
    now: () => now,
    fetchWeather(url, options) {
      requests.push([url, new Headers(options.headers).get('X-API-Key')]);
      return url.includes('/metar/') ? checkwx(metar) : checkwx();
    },
  });

  const response = await get('/api/weather?icao=YMEN');
  const body = await response.text();
  const { observation, forecast } = JSON.parse(body);
  assert.equal(response.status, 200);
  assert.equal(body.includes(apiKey), false);
  assert.deepEqual(requests.sort(), [
    ['https://api.checkwx.com/v2/metar/YMML/decoded', apiKey],
    ['https://api.checkwx.com/v2/taf/YMML/decoded', apiKey],
  ]);
  assert.deepEqual(observation, {
    status: 'current',
    fetchedAt: '2026-11-30T13:00:00.000Z',
    reason: null,
    report: {
      type: 'SPECI',
      observedAt: '2026-11-30T12:45:00.000Z',
      visualUntil: '2026-11-30T14:15:00.000Z',
      raw: metar.raw_text,
      conditions: {
        wind: { degrees: null, variable: true, speedKt: 8, gustKt: 18 },
        clouds: [{ code: 'FEW', baseFt: 1200 }, { code: 'BKN', baseFt: 2300 }],
        weather: [
          { code: '+SHRA', intensity: 'heavy', description: 'Heavy rain showers' },
          { code: 'BR', intensity: null, description: 'Mist' },
        ],
        visibility: { metres: 10000, qualifier: 'at-least' },
        qnhHpa: 1004,
        temperatureC: -1,
      },
    },
  });
  assert.deepEqual(forecast, { status: 'unavailable', fetchedAt: null, reason: 'no-report', report: null });
});

test('the chronological TAF keeps variations separate from prevailing conditions across a month boundary', async (t) => {
  const get = await startServer(t, {
    env: { CHECKWX_API_KEY: apiKey },
    now: () => now,
    fetchWeather: (url) => url.includes('/taf/') ? checkwx(taf) : checkwx(),
  });
  const { forecast } = await (await get()).json();
  assert.equal(forecast.status, 'current');
  const { groups, ...report } = forecast.report;
  assert.deepEqual(report, {
    raw: taf.raw_text,
    issuedAt: '2026-11-30T11:15:00.000Z',
    validFrom: '2026-11-30T12:00:00.000Z',
    validTo: '2026-12-01T18:00:00.000Z',
    disposition: 'active',
  });
  assert.deepEqual(groups.map(({ kind, code, from, to }) => [kind, code, from, to]), [
    ['prevailing', 'INITIAL', '2026-11-30T12:00:00.000Z', '2026-11-30T16:50:00.000Z'],
    ['variation', 'TEMPO', '2026-11-30T14:00:00.000Z', '2026-11-30T18:00:00.000Z'],
    ['prevailing', 'FM', '2026-11-30T16:50:00.000Z', '2026-11-30T22:00:00.000Z'],
    ['variation', 'INTER', '2026-11-30T20:00:00.000Z', '2026-12-01T03:00:00.000Z'],
    ['transition', 'BECMG', '2026-11-30T22:00:00.000Z', '2026-12-01T00:00:00.000Z'],
    ['variation', 'PROB30 TEMPO', '2026-11-30T23:00:00.000Z', '2026-12-01T01:00:00.000Z'],
    ['prevailing', 'BECMG', '2026-12-01T00:00:00.000Z', '2026-12-01T02:30:00.000Z'],
    ['prevailing', 'FM', '2026-12-01T02:30:00.000Z', '2026-12-01T18:00:00.000Z'],
  ]);
  assert.equal(new Set(groups.map(({ id }) => id)).size, groups.length);
  assert.deepEqual(groups[0].conditions, {
    wind: { degrees: 0, variable: false, speedKt: 0, gustKt: null },
    cavok: true,
    visibility: { metres: 10000, qualifier: 'at-least' },
    weather: [],
  });
  assert.equal(groups[2].conditions.weather[0].description, 'Light rain showers');
  assert.equal(groups[1].conditions.weather[0].intensity, 'moderate');
  assert.equal(groups[3].conditions.weather[0].intensity, 'heavy');
  assert.equal(groups[5].conditions.weather[0].code, '+TSRA');
  assert.deepEqual(groups[6].conditions, {
    wind: { degrees: 270, variable: false, speedKt: 5, gustKt: null },
    visibility: { metres: 400, qualifier: 'exact' },
    weather: [{ code: 'FG', intensity: null, description: 'Fog' }],
  });
  assert.deepEqual(groups[7].conditions.clouds, [{ code: 'NSC', baseFt: null }]);
  assert.equal(groups[7].conditions.weather[0].code, 'NSW');
});

test('concurrent weather requests share independent refreshes and old reports stay readable', async (t) => {
  let time = now;
  const minute = 60_000;
  const metarRequests = [];
  const tafRequests = [];
  const get = await startServer(t, {
    env: { CHECKWX_API_KEY: apiKey },
    now: () => time,
    async fetchWeather(url) {
      const observation = url.includes('/metar/');
      (observation ? metarRequests : tafRequests).push(time - now);
      await setTimeout(25);
      return checkwx(observation ? metar : taf);
    },
  });

  const results = await Promise.all(Array.from({ length: 4 }, async () => (await get()).json()));
  assert.deepEqual(metarRequests, [0]);
  assert.deepEqual(tafRequests, [0]);
  assert.deepEqual(results[0], results[3]);

  time += 15 * minute;
  const refreshed = await (await get()).json();
  assert.deepEqual(metarRequests, [0, 15 * minute]);
  assert.deepEqual(tafRequests, [0]);
  assert.equal(refreshed.observation.fetchedAt, '2026-11-30T13:15:00.000Z');
  assert.equal(refreshed.forecast.fetchedAt, '2026-11-30T13:00:00.000Z');

  time += 60 * minute;
  const aged = await (await get()).json();
  assert.equal(aged.observation.status, 'stale');
  assert.equal(aged.observation.reason, 'old');
  assert.equal(aged.observation.report.raw, metar.raw_text);
  assert.equal(aged.forecast.status, 'current');
  assert.deepEqual(tafRequests, [0, 75 * minute]);

  time = Date.parse(taf.period.to);
  const expired = await (await get()).json();
  assert.equal(expired.forecast.status, 'stale');
  assert.equal(expired.forecast.reason, 'expired');
  assert.equal(expired.forecast.report.raw, taf.raw_text);
});

test('the last report survives rate limiting and a timed-out product can recover independently', async (t) => {
  let time = now;
  let metarRequests = 0;
  let tafRequests = 0;
  const replacement = {
    ...metar,
    observed: '2026-11-30T13:21:00Z',
    raw_text: 'METAR YMML 301321Z AUTO 36006KT 9999 // NCD 11/06 Q1012',
    report: { type: 'METAR' },
    conditions: null,
    clouds: null,
  };
  const get = await startServer(t, {
    env: { CHECKWX_API_KEY: apiKey, CHECKWX_TIMEOUT_MS: '25' },
    now: () => time,
    fetchWeather(url, options) {
      if (url.includes('/metar/')) {
        metarRequests++;
        if (metarRequests === 1) return checkwx(metar);
        if (metarRequests === 2) return new Response(`provider diagnostic ${apiKey}`, {
          status: 429, headers: { 'Retry-After': '1800' },
        });
        return checkwx(replacement);
      }
      tafRequests++;
      if (tafRequests === 1) return new Promise((resolve, reject) => {
        const { signal } = options;
        signal.addEventListener('abort', () => reject(signal.reason), { once: true });
      });
      return checkwx(taf);
    },
  });

  const first = await (await get()).json();
  assert.equal(first.observation.status, 'current');
  assert.deepEqual(first.forecast, { status: 'unavailable', fetchedAt: null, reason: 'upstream', report: null });

  time = Date.parse('2026-11-30T13:15:00Z');
  const limited = await (await get()).text();
  assert.equal(limited.includes(apiKey), false);
  assert.equal(limited.includes('provider diagnostic'), false);
  const { observation } = JSON.parse(limited);
  assert.deepEqual(observation, { ...first.observation, status: 'stale', reason: 'rate-limited' });

  time = Date.parse('2026-11-30T13:44:59Z');
  await get();
  assert.equal(metarRequests, 2);
  assert.equal(tafRequests, 1);

  time = Date.parse('2026-11-30T13:45:00Z');
  const recoveredObservation = await (await get()).json();
  assert.equal(recoveredObservation.observation.status, 'current');
  assert.equal(recoveredObservation.observation.report.type, 'METAR');
  assert.deepEqual(recoveredObservation.observation.report.conditions, {
    wind: { degrees: 360, variable: false, speedKt: 6, gustKt: null },
    visibility: { metres: 10000, qualifier: 'at-least' },
    clouds: [{ code: 'NCD', baseFt: null }],
    temperatureC: 11,
    qnhHpa: 1012,
  });
  assert.equal(recoveredObservation.forecast.status, 'unavailable');

  time = Date.parse('2026-11-30T14:00:00Z');
  const recoveredForecast = await (await get()).json();
  assert.equal(recoveredForecast.forecast.status, 'current');
  assert.equal(tafRequests, 2);
});

test('cancelled and NIL forecasts preserve the raw report without providing preview periods', async (t) => {
  let time = now;
  let requests = 0;
  const cancelled = 'TAF AMD YMML 301245Z 3012/0118 CNL=';
  const nil = 'TAF YMML 301300Z NIL=';
  const get = await startServer(t, {
    env: { CHECKWX_API_KEY: apiKey, CHECKWX_TAF_CACHE_MS: '1000' },
    now: () => time,
    fetchWeather(url) {
      if (url.includes('/metar/')) return checkwx({ ...metar, raw_text: `Invalid report for YMML: ${apiKey}` });
      requests++;
      return checkwx({ icao: 'YMML', issued: '2026-11-30T13:00:00Z', raw_text: requests === 1 ? cancelled : nil });
    },
  });
  const response = await (await get()).text();
  assert.equal(response.includes(apiKey), false);
  const first = JSON.parse(response);
  assert.deepEqual(first.observation, { status: 'unavailable', fetchedAt: null, reason: 'upstream', report: null });
  assert.equal(first.forecast.report.disposition, 'cancelled');
  assert.equal(first.forecast.report.raw, cancelled);
  assert.deepEqual(first.forecast.report.groups, []);

  time += 1000;
  const second = await (await get()).json();
  assert.equal(second.forecast.report.disposition, 'nil');
  assert.equal(second.forecast.report.raw, nil);
  assert.deepEqual(second.forecast.report.groups, []);
});
