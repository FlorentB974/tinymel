import assert from 'node:assert/strict';
import { test } from 'node:test';
import { normalizeMetar, normalizeTaf } from '../public/weather-data.js';
import { createServer } from '../server.js';
import worker from '../worker/worker.js';

const now = Date.UTC(2026, 11, 6, 10) / 1000;
const metar = {
  icaoId: 'YMML',
  rawOb: 'METAR YMML 061000Z AUTO 18010G20KT 9999 // BKN120 22/12 Q1011',
  obsTime: now,
  wdir: 180,
  wspd: 10,
  wgst: 20,
  visib: '6+',
  clouds: [{ cover: 'BKN', base: 12000 }],
};
const taf = {
  icaoId: 'YMML',
  issueTime: '2026-12-06 09:50:00',
  validTimeFrom: now,
  validTimeTo: now + 4 * 3600,
  rawTAF: 'TAF YMML 060950Z 0610/0614 18010KT CAVOK PROB30 TEMPO 0612/0614 3000 +TSRA BKN006',
  fcsts: [
    { timeFrom: now, timeTo: now + 4 * 3600, visib: '6+', clouds: [{ cover: 'CAVOK', base: null }] },
    { timeFrom: now + 2 * 3600, timeTo: now + 4 * 3600, fcstChange: 'PROB', probability: 30, visib: 1.86 },
  ],
};

test('METAR keeps unavailable weather distinct from explicit clear, vicinity and significant precipitation', () => {
  const observed = normalizeMetar(metar);
  assert.equal(observed.observedAt, '2026-12-06T10:00:00.000Z');
  assert.equal(observed.gustKt, 20);
  assert.deepEqual(observed.visibility, { metres: 10000, qualifier: 'at-least' });
  assert.equal(observed.cloudBaseFt, 12000);
  assert.equal(observed.presentWeather, null);
  assert.equal(observed.precipitation.state, 'unknown');

  const raw = (conditions) => normalizeMetar({ rawOb: `METAR YMML 061000Z 18010KT ${conditions} 22/12 Q1011` });
  assert.equal(raw('9999 SCT012').precipitation.state, 'unknown');
  assert.equal(raw('CAVOK').precipitation.state, 'none');
  assert.equal(raw('9999 VCSH SCT012').precipitation.state, 'none');
  assert.equal(raw('9999 VCTS SCT012').precipitation.thunder, false);
  assert.equal(raw('9999 BLSN SCT012').precipitation.state, 'none');
  assert.deepEqual(raw('9999 TS SCT012').precipitation, {
    state: 'none', kind: null, intensity: null, thunder: true,
  });
  assert.equal(raw('9999 SCT012 RERA TEMPO 3000 RA').precipitation.state, 'unknown');
  assert.deepEqual(raw('0800 +TSRA SCT003 BKN010').precipitation, {
    state: 'reported', kind: 'rain', intensity: 'heavy', thunder: true,
  });
  assert.equal(raw('0800 +TSRA SCT003 BKN010').cloudBaseFt, 300);
  assert.equal(raw('0000 FG VV001').cloudBaseFt, null);
  assert.deepEqual(raw('0000 FG VV001').visibility, { metres: 50, qualifier: 'less-than' });
});

test('TAF normalizes separate timed periods, retaining Australian metric visibility and probabilities', () => {
  const forecast = normalizeTaf(taf);
  assert.equal(forecast.issuedAt, '2026-12-06T09:50:00.000Z');
  assert.equal(forecast.validTo, '2026-12-06T14:00:00.000Z');
  assert.deepEqual(forecast.periods.map(({ change, probability }) => [change, probability]), [
    ['INITIAL', null], ['PROB', 30],
  ]);
  assert.equal(forecast.periods[0].precipitation.state, 'none');
  assert.equal(forecast.periods[1].cloudBaseFt, 600);
  assert.deepEqual(forecast.periods[1].visibility, { metres: 3000, qualifier: 'exact' });
  assert.equal(forecast.periods[1].precipitation.thunder, true);
});

test('Node and Worker serve weather independently of an unavailable TAF', async (t) => {
  const liveFetch = globalThis.fetch;
  let metarRequests = 0;
  let tafUnavailable = true;
  const upstream = async (url) => {
    if (new URL(url).pathname.endsWith('/metar')) {
      metarRequests++;
      return Response.json([metar]);
    }
    if (tafUnavailable) return new Response(null, { status: 503 });
    return Response.json([taf]);
  };
  const server = createServer({ fetchImpl: upstream });
  await new Promise((resolve, reject) => {
    server.on('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const request = (path) => liveFetch(`http://127.0.0.1:${server.address().port}${path}`);

  const [weather, forecastError, anotherWeather] = await Promise.all([
    request('/api/weather'),
    request('/api/forecast'),
    request('/api/weather'),
  ]);
  assert.equal(forecastError.status, 502);
  assert.equal((await weather.json()).precipitation.state, 'unknown');
  assert.equal((await anotherWeather.json()).cloudBaseFt, 12000);
  assert.equal(metarRequests, 1);

  tafUnavailable = false;
  const forecast = await request('/api/forecast').then((response) => response.json());
  assert.equal(forecast.periods[1].precipitation.kind, 'rain');
  assert.equal((await request('/api/forecast').then((response) => response.json())).cached, true);

  t.after(() => { globalThis.fetch = liveFetch; });
  globalThis.fetch = upstream;
  const edgeRequest = (path) => worker.fetch(new Request(`https://edge.tinymel.test${path}`));
  const edgeWeather = await edgeRequest('/api/weather').then((response) => response.json());
  const edgeForecast = await edgeRequest('/api/forecast').then((response) => response.json());
  assert.deepEqual(edgeWeather.precipitation, normalizeMetar(metar).precipitation);
  assert.deepEqual(edgeForecast.periods, forecast.periods);
});
