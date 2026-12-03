import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { chromium } from 'playwright';
import {
  YMML,
  bearingDeg,
  distanceNm,
  emergencySquawk,
  estimateEtaMin,
  flightPhase,
  formatMetarSummary,
  inferActiveRunways,
  isFlightCallsign,
  verticalTrend,
} from '../public/aviation.js';

const site = 'https://tinymel.test';
const publicFiles = new URL('../public/', import.meta.url);
const leafletFiles = new URL('../node_modules/leaflet/dist/', import.meta.url);

test('aviation helpers compute distance, bearing, phase, squawks, and ETA accurately', () => {
  assert.equal(distanceNm(YMML, YMML), 0);
  const northPt = { lat: YMML.lat + 1 / 60, lon: YMML.lon };
  assert.ok(Math.abs(distanceNm(YMML, northPt) - 1) < 0.02);
  assert.ok(Math.abs(bearingDeg(YMML, northPt) - 0) < 1 || bearingDeg(YMML, northPt) > 359);

  assert.equal(verticalTrend(500), 'climb');
  assert.equal(verticalTrend(-450), 'descent');
  assert.equal(verticalTrend(50), 'level');

  assert.equal(flightPhase({ ground: true, alt: 0 }), 'ground');
  assert.equal(flightPhase({ ground: false, alt: 3500, vs: -700 }), 'arrival');
  assert.equal(flightPhase({ ground: false, alt: 4200, vs: 1800 }), 'departure');
  assert.equal(flightPhase({ ground: false, alt: 36000, vs: 0 }), 'cruise');

  assert.deepEqual(emergencySquawk('7700'), { code: '7700', label: 'Emergency' });
  assert.deepEqual(emergencySquawk('7600'), { code: '7600', label: 'Radio failure' });
  assert.deepEqual(emergencySquawk('7500'), { code: '7500', label: 'Hijack' });
  assert.equal(emergencySquawk('1200'), null);

  assert.equal(isFlightCallsign('SIA228'), true);
  assert.equal(isFlightCallsign('QFA400'), true);
  assert.equal(isFlightCallsign('5J40'), true);
  assert.equal(isFlightCallsign('VHVYF'), false);
  assert.equal(isFlightCallsign('VH-VYF'), false);
  assert.equal(isFlightCallsign(''), false);

  // Closing arrival from ~6 nm north flying south (180°) at 180 kt -> ~2 min
  const arriving = { lat: YMML.lat + 0.1, lon: YMML.lon, ground: false, alt: 2500, gs: 180, track: 180 };
  assert.equal(estimateEtaMin(arriving), 2);
  // Flying away (0°) -> null
  assert.equal(estimateEtaMin({ ...arriving, track: 0 }), null);
});

test('inferActiveRunways and formatMetarSummary select expected YMML runways and labels', () => {
  assert.deepEqual(inferActiveRunways(180, 14), ['16']);
  assert.deepEqual(inferActiveRunways(350, 16), ['34']);
  assert.deepEqual(inferActiveRunways(250, 18), ['27']);
  assert.deepEqual(inferActiveRunways(225, 18), ['27', '16']);
  assert.deepEqual(inferActiveRunways('VRB', 3), ['16']);
  assert.deepEqual(inferActiveRunways(180, 3), ['16']);

  const summary = formatMetarSummary({
    tempC: 21,
    windDir: 190,
    windKt: 14,
    gustKt: 22,
    qnh: 1018,
    flightCategory: 'VFR',
  });
  assert.equal(summary.temp, '21°C');
  assert.equal(summary.wind, '190° 14G22 kt');
  assert.equal(summary.qnh, 'QNH 1018');
  assert.equal(summary.runways, 'RWY 16');
  assert.equal(summary.fltCat, 'VFR');
});

test('weather, route lookup, trail, follow mode, filters, squawks, and shortcuts work end-to-end', { timeout: 30000 }, async (t) => {
  const browser = await chromium.launch({ executablePath: process.env.TINYMEL_TEST_CHROMIUM });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  page.setDefaultTimeout(5000);

  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });

  let pollNum = 0;
  const polls = [
    [
      { hex: 'aa0001', flight: 'QFA400', reg: 'VH-VXA', type: 'B738', lat: -37.675669, lon: 144.846706, ground: true, alt: 0, gs: 0, heading: 81 },
      { hex: 'aa0002', flight: 'SIA228', reg: '9V-SMU', type: 'A359', lat: -37.6300, lon: 144.8400, ground: false, alt: 3200, gs: 190, vs: -850, track: 175, heading: 175 },
      { hex: 'aa0003', flight: 'JST701', reg: 'VH-VGF', type: 'A320', lat: -37.6900, lon: 144.8450, ground: false, alt: 5500, gs: 230, vs: 1900, track: 165, heading: 165 },
      { hex: 'aa0004', flight: 'QFA999', reg: 'VH-OQA', type: 'A388', lat: -37.7100, lon: 144.8600, ground: false, alt: 16000, gs: 380, vs: 0, track: 90, squawk: '7700' },
    ],
    [
      { hex: 'aa0001', flight: 'QFA400', reg: 'VH-VXA', type: 'B738', lat: -37.675669, lon: 144.846706, ground: true, alt: 0, gs: 0, heading: 81 },
      { hex: 'aa0002', flight: 'SIA228', reg: '9V-SMU', type: 'A359', lat: -37.6400, lon: 144.8410, ground: false, alt: 2800, gs: 185, vs: -800, track: 175, heading: 175 },
      { hex: 'aa0003', flight: 'JST701', reg: 'VH-VGF', type: 'A320', lat: -37.6900, lon: 144.8450, ground: false, alt: 5500, gs: 230, vs: 1900, track: 165, heading: 165 },
      { hex: 'aa0004', flight: 'QFA999', reg: 'VH-OQA', type: 'A388', lat: -37.7100, lon: 144.8600, ground: false, alt: 16000, gs: 380, vs: 0, track: 90, squawk: '7700' },
    ],
    [
      { hex: 'aa0001', flight: 'QFA400', reg: 'VH-VXA', type: 'B738', lat: -37.675669, lon: 144.846706, ground: true, alt: 0, gs: 0, heading: 81 },
      { hex: 'aa0002', flight: 'SIA228', reg: '9V-SMU', type: 'A359', lat: -37.6550, lon: 144.8420, ground: false, alt: 2200, gs: 175, vs: -750, track: 175, heading: 175 },
      { hex: 'aa0003', flight: 'JST701', reg: 'VH-VGF', type: 'A320', lat: -37.6900, lon: 144.8450, ground: false, alt: 5500, gs: 230, vs: 1900, track: 165, heading: 165 },
      { hex: 'aa0004', flight: 'QFA999', reg: 'VH-OQA', type: 'A388', lat: -37.7100, lon: 144.8600, ground: false, alt: 16000, gs: 380, vs: 0, track: 90, squawk: '7700' },
    ],
  ];

  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.origin === 'https://unpkg.com' && url.pathname.startsWith('/leaflet@1.9.4/dist/')) {
      const file = new URL(url.pathname.split('/').at(-1), leafletFiles);
      return route.fulfill({ path: fileURLToPath(file), headers: { 'Access-Control-Allow-Origin': '*' } });
    }
    if (url.origin !== site) return route.abort();
    if (url.pathname === '/api/meta') {
      return route.fulfill({ json: { icao: 'YMML', features: ['weather', 'route'] } });
    }
    if (url.pathname === '/api/weather') {
      return route.fulfill({
        json: {
          icao: 'YMML',
          raw: 'METAR YMML 030000Z 19014KT 9999 FEW035 21/11 Q1018',
          tempC: 21,
          windDir: 190,
          windKt: 14,
          gustKt: null,
          qnh: 1018,
          flightCategory: 'VFR',
        },
      });
    }
    if (url.pathname === '/api/route') {
      const cs = url.searchParams.get('callsign');
      if (cs === 'SIA228') {
        return route.fulfill({
          json: {
            callsign: 'SIA228',
            airline: 'Singapore Airlines',
            origin: { iata: 'SIN', icao: 'WSSS', city: 'Singapore' },
            destination: { iata: 'MEL', icao: 'YMML', city: 'Melbourne' },
          },
        });
      }
      return route.fulfill({ json: { callsign: cs, unknown: true } });
    }
    if (url.pathname === '/api/aircraft') {
      const aircraft = polls[Math.min(pollNum++, polls.length - 1)];
      return route.fulfill({ json: { source: 'fixture', aircraft } });
    }
    const file = new URL(url.pathname === '/' ? 'index.html' : url.pathname.slice(1), publicFiles);
    return route.fulfill({ path: fileURLToPath(file) });
  });

  await page.goto(site, { waitUntil: 'domcontentloaded' });
  await page.locator('.scene-overview').first().waitFor({ state: 'attached' });
  await page.locator('#weather').waitFor({ state: 'visible' });

  const weatherText = await page.locator('#weather').textContent();
  assert.ok(weatherText.includes('VFR'));
  assert.ok(weatherText.includes('21°C'));
  assert.ok(weatherText.includes('RWY 16'));
  assert.equal(await page.locator('#wind-speed').textContent(), '14 kt');

  // Emergency squawk highlight on marker
  assert.equal(await page.locator('.ac.is-emergency').count(), 1);

  // Keyboard shortcut '/' opens traffic panel and focuses search
  await page.keyboard.press('/');
  assert.equal(await page.locator('#panel').isHidden(), false);
  assert.equal(await page.evaluate(() => document.activeElement?.id), 'traffic-search');

  // Search filter
  await page.fill('#traffic-search', 'SIA');
  assert.equal(await page.locator('#traffic-list .traffic-row').count(), 1);
  await page.fill('#traffic-search', '');

  // Phase filter chips
  await page.click('.panel-filters button[data-phase="arrival"]');
  assert.equal(await page.locator('#traffic-list .traffic-row').count(), 1);
  assert.ok((await page.locator('#traffic-list .traffic-row .cs').textContent()).includes('SIA228'));

  await page.click('.panel-filters button[data-phase="departure"]');
  assert.equal(await page.locator('#traffic-list .traffic-row').count(), 1);
  assert.ok((await page.locator('#traffic-list .traffic-row .cs').textContent()).includes('JST701'));

  await page.click('.panel-filters button[data-phase="ground"]');
  assert.equal(await page.locator('#traffic-list .traffic-row').count(), 1);
  assert.ok((await page.locator('#traffic-list .traffic-row .cs').textContent()).includes('QFA400'));

  await page.click('.panel-filters button[data-phase="all"]');
  assert.equal(await page.locator('#traffic-list .traffic-row').count(), 4);

  // Sort by altitude descending -> QFA999 (16,000 ft) first
  await page.selectOption('#traffic-sort', 'altitude');
  const firstAltCs = await page.locator('#traffic-list .traffic-row .cs').first().textContent();
  assert.ok(firstAltCs.includes('QFA999'));

  // Select SIA228 -> opens popup and fetches route
  await page.locator('#traffic-list .traffic-row').filter({ hasText: 'SIA228' }).click();
  await page.locator('.pop-route').waitFor({ state: 'visible' });
  const routeText = await page.locator('.pop-route').textContent();
  assert.ok(routeText.includes('SIN → MEL'));
  assert.ok(routeText.includes('Singapore to Melbourne'));

  // Trigger poll 2 -> trail polyline renders for selected SIA228
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await page.locator('.leaflet-overlay-pane path.leaflet-interactive').waitFor({ count: 0, timeout: 100 }).catch(() => {});
  await page.waitForFunction(() => document.querySelectorAll('.leaflet-overlay-pane path').length >= 2);

  // Follow mode
  await page.click('button[data-action="follow"]');
  await page.locator('#follow-pill').waitFor({ state: 'visible' });
  assert.equal(await page.locator('#follow-label').textContent(), 'Following SIA228');

  // Trigger poll 3 and verify follow pill remains active
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await page.waitForTimeout(100);
  assert.equal(await page.locator('#follow-pill').isHidden(), false);

  // Stop follow
  await page.click('#stop-follow');
  assert.equal(await page.locator('#follow-pill').isHidden(), true);

  // Escape closes traffic panel; G toggles Ground chip
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#panel').isHidden(), true);
  await page.keyboard.press('g');
  assert.equal(await page.locator('#toggle-ground').getAttribute('aria-pressed'), 'false');
  await page.keyboard.press('g');
  assert.equal(await page.locator('#toggle-ground').getAttribute('aria-pressed'), 'true');

  // Mobile 390px layout check
  await page.setViewportSize({ width: 390, height: 844 });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  assert.equal(overflow, 0, `Expected 0px mobile overflow, got ${overflow}px`);

  assert.deepEqual(errors, []);
});
