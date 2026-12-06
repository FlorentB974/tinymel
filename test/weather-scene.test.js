import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { chromium } from 'playwright';

const origin = 'https://tinymel.test';
const publicFiles = new URL('../public/', import.meta.url);
const leafletFiles = new URL('../node_modules/leaflet/dist/', import.meta.url);
const now = new Date('2026-12-06T03:00:00Z');
const unknown = { state: 'unknown', kind: null, intensity: null, thunder: false };
const rain = { state: 'reported', kind: 'rain', intensity: 'moderate', thunder: false };
const observation = {
  icao: 'YMML', raw: 'METAR YMML 060300Z 18014G24KT 3500 // BKN012 17/15 Q1006',
  observedAt: now.toISOString(), tempC: 17, windDir: 180, windKt: 14, gustKt: 24, qnh: 1006,
  flightCategory: 'MVFR', visibility: { metres: 3500, qualifier: 'exact' },
  cloudBaseFt: 1200, clouds: [{ cover: 'BKN', baseFt: 1200 }], cavok: false,
  presentWeather: null, precipitation: unknown,
};

const wetObservation = {
  ...observation,
  raw: observation.raw.replace('//', 'RA'),
  presentWeather: 'RA',
  precipitation: rain,
};

const forecast = {
  icao: 'YMML', raw: 'TAF YMML 060228Z 0603/0706 18014KT 9999 BKN012 FM060400 18016KT 3500 RA BKN012',
  issuedAt: '2026-12-06T02:28:00Z', validFrom: '2026-12-06T03:00:00Z', validTo: '2026-12-07T06:00:00Z',
  periods: [{
    from: '2026-12-06T04:00:00Z', to: '2026-12-07T06:00:00Z', change: 'FM', probability: null,
    windDir: 180, windKt: 16, gustKt: null, visibility: observation.visibility,
    clouds: observation.clouds, cloudBaseFt: 1200, cavok: false, presentWeather: 'RA', precipitation: rain,
  }],
};

function sceneryLuminance(canvas) {
  const pixels = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
  let luminance = 0;
  let count = 0;
  for (let i = 0; i < pixels.length; i += 148) {
    if (pixels[i + 3] < 240) continue;
    luminance += 0.2126 * pixels[i] + 0.7152 * pixels[i + 1] + 0.0722 * pixels[i + 2];
    count++;
  }
  return luminance / count;
}

function centreInk(canvas) {
  // Sample inside the edge clouds so the same terrain haze forms the baseline.
  const width = Math.floor(canvas.width / 3);
  const height = Math.floor(canvas.height / 3);
  const pixels = canvas.getContext('2d').getImageData(width, height, width, height).data;
  let ink = 0;
  for (let i = 3; i < pixels.length; i += 4) ink += pixels[i];
  return ink;
}

test('only fresh METAR precipitation wets the miniature and the forecast has its own readout', { timeout: 30000 }, async (t) => {
  const browser = await chromium.launch({ executablePath: process.env.TINYMEL_TEST_CHROMIUM });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 1440, height: 980 }, reducedMotion: 'reduce' });
  page.setDefaultTimeout(6000);
  await page.clock.setFixedTime(now);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));

  let report = observation;
  let releaseForecast;
  const forecastResponse = new Promise((resolve) => { releaseForecast = resolve; });
  t.after(releaseForecast);
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.origin === 'https://unpkg.com' && url.pathname.startsWith('/leaflet@1.9.4/dist/')) {
      const file = new URL(url.pathname.split('/').at(-1), leafletFiles);
      return route.fulfill({ path: fileURLToPath(file), headers: { 'Access-Control-Allow-Origin': '*' } });
    }
    if (url.origin !== origin) return route.abort();
    if (url.pathname === '/api/meta') return route.fulfill({ json: { icao: 'YMML', features: ['weather', 'forecast'] } });
    if (url.pathname === '/api/aircraft') {
      const aircraft = [{ hex: '7c7c03', flight: 'JST971', type: 'A320', lat: -37.675669, lon: 144.846706, ground: true, alt: 0, gs: 0 }];
      return route.fulfill({ json: { source: 'fixture', aircraft } });
    }
    if (url.pathname === '/api/weather') return route.fulfill({ json: report });
    if (url.pathname === '/api/forecast') {
      await forecastResponse;
      return route.fulfill({ json: forecast });
    }
    const file = new URL(url.pathname === '/' ? 'index.html' : url.pathname.slice(1), publicFiles);
    return route.fulfill({ path: fileURLToPath(file) });
  });

  await page.goto(origin, { waitUntil: 'domcontentloaded' });
  const scenery = page.locator('.scene-overview');
  await scenery.waitFor({ state: 'attached' });
  const weather = page.locator('#weather');
  await weather.waitFor({ state: 'visible' });
  const location = page.locator('#weather-forecast');
  assert.doesNotMatch(await location.textContent(), /\brain\b/i);
  assert.match(await page.locator('#weather-visibility').textContent(), /3\.5\s*km/i);
  assert.match(await page.locator('#weather-cloud-base').textContent(), /1,?200\s*ft/i);
  assert.match(await page.locator('#weather-precipitation').textContent(), /\bunknown\b/i);

  await page.selectOption('#lighting', 'day');
  const atmosphere = page.locator('.weather-effects');
  const rainUmbrella = page.locator('#airport-card.is-raining .airport-umbrella');
  await atmosphere.waitFor({ state: 'visible' });
  const unknownEffects = page.locator('#map[data-weather-precipitation="unknown"][data-weather-pavement="unknown"]');
  await unknownEffects.waitFor({ state: 'visible' });

  const dryInk = await atmosphere.evaluate(centreInk);
  releaseForecast();
  await page.waitForFunction(() => /rain/i.test(document.querySelector('#weather-forecast-conditions')?.textContent));
  assert.match(await location.textContent(), /\bTAF\b/i);
  assert.match(await page.locator('#weather-forecast-period').textContent(), /15:00|3:00/i);
  assert.match(await page.locator('#weather-precipitation').textContent(), /\bunknown\b/i);
  assert.equal(await unknownEffects.count(), 1);
  assert.equal(await rainUmbrella.count(), 0);
  assert.equal(await atmosphere.evaluate(centreInk), dryInk, 'forecast rain must leave the centre of the atmosphere untouched');
  const dryLuminance = await scenery.evaluate(sceneryLuminance);

  const refreshWith = async (nextReport) => {
    report = nextReport;
    const weatherResponse = page.waitForResponse((response) => new URL(response.url()).pathname === '/api/weather');
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await (await weatherResponse).finished();
  };
  await refreshWith(wetObservation);
  await page.locator('#map[data-weather-precipitation="rain"][data-weather-pavement="wet"]').waitFor({ state: 'visible' });
  await rainUmbrella.waitFor({ state: 'visible' });
  assert.match(await page.locator('#weather-precipitation').textContent(), /\brain\b/i);
  const wetLuminance = await scenery.evaluate(sceneryLuminance);
  const rainInk = await atmosphere.evaluate(centreInk);
  assert.ok(wetLuminance < dryLuminance, `wet pavement should darken the airport (${wetLuminance} vs ${dryLuminance})`);
  assert.ok(rainInk > dryInk, 'reported rain should paint raindrops across the miniature');

  // The reduced-motion setting keeps the observed ambiance but freezes moving effects.
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  assert.equal(await atmosphere.evaluate(centreInk), rainInk);
  await page.locator('.ac').filter({ hasText: 'JST971' }).click();
  await page.locator('.leaflet-popup').waitFor({ state: 'visible' });

  await refreshWith({ ...wetObservation, observedAt: '2026-12-06T01:00:00Z' });
  await unknownEffects.waitFor({ state: 'visible' });
  assert.match(await page.locator('#weather-metartag').textContent(), /\bstale\b/i);
  assert.match(await location.textContent(), /\brain\b/i);
  assert.equal(await rainUmbrella.count(), 0);

  await page.setViewportSize({ width: 390, height: 844 });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
  assert.deepEqual(errors, []);
});
