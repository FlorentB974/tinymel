import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { chromium } from 'playwright';
import { aircraftArtwork } from '../public/aircraft-art.js';
import { airlinePaint } from '../public/aircraft-liveries.js';
import { melbourneLighting } from '../public/airport-scene.js';

const site = 'https://tinymel.test';
const publicFiles = new URL('../public/', import.meta.url);
const leafletFiles = new URL('../node_modules/leaflet/dist/', import.meta.url);

test('melbourneLighting resolves day, dusk, and night across seasons', () => {
  // Summer (AEDT = UTC+11)
  assert.equal(melbourneLighting(new Date('2026-12-03T01:00:00Z')), 'day');
  assert.equal(melbourneLighting(new Date('2026-12-03T09:30:00Z')), 'dusk');
  assert.equal(melbourneLighting(new Date('2026-12-03T13:00:00Z')), 'night');
  // Winter (AEST = UTC+10)
  assert.equal(melbourneLighting(new Date('2026-07-01T02:00:00Z')), 'day');
  assert.equal(melbourneLighting(new Date('2026-07-01T07:20:00Z')), 'dusk');
  assert.equal(melbourneLighting(new Date('2026-07-01T14:00:00Z')), 'night');
});

test('airlinePaint matches expanded YMML airlines, alphanumeric IATA prefixes, and operator substrings', () => {
  assert.equal(airlinePaint({ flight: 'TK12' }).title, 'TURKISH AIRLINES');
  assert.equal(airlinePaint({ flight: 'NH880' }).title, 'ANA');
  assert.equal(airlinePaint({ flight: 'GA716' }).title, 'Garuda Indonesia');
  assert.equal(airlinePaint({ flight: 'UL604' }).title, 'SriLankan');
  assert.equal(airlinePaint({ flight: 'LA804' }).title, 'LATAM');
  assert.equal(airlinePaint({ flight: 'AI310' }).title, 'AIR INDIA');
  assert.equal(airlinePaint({ flight: 'UTY400' }).title, 'Alliance');
  assert.equal(airlinePaint({ flight: 'FDX50' }).title, 'FedEx');
  assert.equal(airlinePaint({ flight: 'AMV1' }).title, 'AMBULANCE');

  // Alphanumeric IATA prefixes
  assert.equal(airlinePaint({ flight: '5J40' }).title, 'cebu pacific');
  assert.equal(airlinePaint({ flight: '3U3883' }).title, 'SICHUAN AIRLINES');
  assert.equal(airlinePaint({ flight: '5X10' }).title, 'UPS');
  assert.equal(airlinePaint({ flight: 'D7214' }).title, 'airasia');

  // Operator substring matching
  assert.equal(airlinePaint({ operator: 'Qantas Airways Limited' }).title, 'QANTAS');
  assert.equal(airlinePaint({ operator: 'Ambulance Victoria' }).title, 'AMBULANCE');
  assert.equal(airlinePaint({ operator: 'Victoria Police Air Wing' }).title, 'POLICE');
});

test('aircraftArtwork resolves new YMML airframes with gear and tail fin metadata', () => {
  const cases = [
    ['BCS3', 'jet', 39 * 1.15],
    ['SF34', 'prop', 21 * 1.15],
    ['B734', 'jet', 36 * 1.15],
    ['A139', 'heli', 14 * 1.15],
    ['PC12', 'light', 16 * 1.15],
    ['SW4', 'prop', 18 * 1.15],
    ['PC24', 'rearJet', 17 * 1.15],
  ];
  for (const [type, family, metres] of cases) {
    const art = aircraftArtwork({ type, flight: 'QFA1' });
    assert.equal(art.family, family, `${type} family`);
    assert.ok(Math.abs(art.metres - metres) < 0.01, `${type} metres`);
    assert.ok(art.faces.some((face) => face.tailFin), `${type} should tag tailFin faces`);
    if (family !== 'heli') {
      assert.ok(art.faces.some((face) => face.gear), `${type} should tag gear faces`);
    }
  }
});

test('known registrations, Melbourne rotorcraft callsigns, and reported airframes select the right artwork', () => {
  const normalEmirates = airlinePaint({ flight: 'UAE406', type: 'A388' });
  const specialEmirates = airlinePaint({ flight: 'UAE406', reg: 'a6evg' });
  assert.notEqual(normalEmirates, specialEmirates);
  assert.equal(specialEmirates.mark, 'uaeFlag');
  assert.equal(aircraftArtwork({ reg: 'A6-EVG' }).skin.doubleDeck, true);
  assert.equal(airlinePaint({ reg: 'ZK-NZE' }).scheme, 'allBlack');
  assert.equal(airlinePaint({ flight: 'JST35', type: 'B788' }).mark, 'jetstarDreamliner');

  const singapore = aircraftArtwork({ type: 'A359', flight: 'SIA228' });
  const dreamliner = aircraftArtwork({ type: 'B789', flight: 'QFA93' });
  assert.equal(singapore.skin.cockpit, 'mask');
  assert.notDeepEqual(singapore.faces.map((face) => face.points), dreamliner.faces.map((face) => face.points));

  const hm5 = { flight: 'HM5', type: 'UNKNOWN', category: 'A7' };
  assert.equal(airlinePaint(hm5).registration, undefined);
  assert.equal(airlinePaint({ ...hm5, reg: 'VH-YXI' }).registration, 'VH-YXI');
  assert.equal(aircraftArtwork(hm5).family, 'heli');
  assert.ok(aircraftArtwork(hm5).faces.some((face) => face.gear));
  assert.equal(aircraftArtwork({ desc: 'Airbus Helicopters H135' }).family, 'heli');
  assert.notEqual(aircraftArtwork({ type: 'EC45' }), aircraftArtwork({ type: 'EC45', desc: 'H145' }));
});

test('lighting selector updates scene theme and airborne aircraft show altitude lift and shadow', { timeout: 30000 }, async (t) => {
  const browser = await chromium.launch({ executablePath: process.env.TINYMEL_TEST_CHROMIUM });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 1440, height: 980 }, reducedMotion: 'reduce' });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });

  const fixtureAircraft = [
    { hex: 'aa0001', flight: 'QFA400', type: 'B738', lat: -37.675669, lon: 144.846706, ground: true, alt: 0, gs: 0, heading: 81, track: null },
    { hex: 'aa0002', flight: 'SIA228', type: 'A359', lat: -37.6733, lon: 144.8433, ground: false, alt: 3000, gs: 195, vs: 1800, heading: 160, track: 160 },
    { hex: '7c7cc4', flight: 'HM5', category: 'A7', lat: -37.6741, lon: 144.8446, ground: false, alt: 1500, gs: 106 },
  ];

  const emptyPng = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
    'base64',
  );

  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.origin === 'https://unpkg.com' && url.pathname.startsWith('/leaflet@1.9.4/dist/')) {
      const file = new URL(url.pathname.split('/').at(-1), leafletFiles);
      return route.fulfill({ path: fileURLToPath(file), headers: { 'Access-Control-Allow-Origin': '*' } });
    }
    if (url.origin === 'https://server.arcgisonline.com') {
      return route.fulfill({ status: 200, contentType: 'image/png', body: emptyPng });
    }
    if (url.origin !== site) return route.abort();
    if (url.pathname === '/api/meta') return route.fulfill({ json: { icao: 'YMML' } });
    if (url.pathname === '/api/aircraft') return route.fulfill({ json: { source: 'fixture', aircraft: fixtureAircraft } });
    const file = new URL(url.pathname === '/' ? 'index.html' : url.pathname.slice(1), publicFiles);
    return route.fulfill({ path: fileURLToPath(file) });
  });

  await page.goto(site, { waitUntil: 'domcontentloaded' });
  await page.locator('.scene-overview').first().waitFor({ state: 'attached' });
  await page.locator('.ac').filter({ hasText: 'SIA228' }).waitFor({ state: 'attached' });

  async function overviewLuminance() {
    return page.locator('.scene-overview').first().evaluate((canvas) => {
      const ctx = canvas.getContext('2d');
      const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
      let sum = 0;
      let count = 0;
      for (let i = 0; i < data.length; i += 64) {
        if (data[i + 3] < 200) continue;
        sum += 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
        count++;
      }
      return sum / Math.max(1, count);
    });
  }

  await page.selectOption('#lighting', 'day');
  assert.equal(await page.locator('#map').getAttribute('data-lighting'), 'day');
  const dayLum = await overviewLuminance();

  await page.selectOption('#lighting', 'dusk');
  assert.equal(await page.locator('#map').getAttribute('data-lighting'), 'dusk');
  const duskLum = await overviewLuminance();

  await page.selectOption('#lighting', 'night');
  assert.equal(await page.locator('#map').getAttribute('data-lighting'), 'night');
  const nightLum = await overviewLuminance();

  assert.ok(dayLum > duskLum, `Expected day luminance (${dayLum}) > dusk (${duskLum})`);
  assert.ok(duskLum > nightLum, `Expected dusk luminance (${duskLum}) > night (${nightLum})`);

  const airborneState = await page.locator('.ac').filter({ hasText: 'SIA228' }).evaluate((el) => ({
    airborne: el.classList.contains('is-airborne'),
    lift: parseFloat(el.style.getPropertyValue('--lift')),
    shadowDisplay: getComputedStyle(el.querySelector('.ac-shadow')).display,
  }));
  assert.equal(airborneState.airborne, true);
  assert.ok(airborneState.lift > 5, `Expected positive --lift, got ${airborneState.lift}`);
  assert.equal(airborneState.shadowDisplay, 'block');

  const groundState = await page.locator('.ac').filter({ hasText: 'QFA400' }).evaluate((el) => ({
    airborne: el.classList.contains('is-airborne'),
    lift: el.style.getPropertyValue('--lift'),
    shadowDisplay: getComputedStyle(el.querySelector('.ac-shadow')).display,
  }));
  assert.equal(groundState.airborne, false);
  assert.equal(groundState.lift, '0px');
  assert.equal(groundState.shadowDisplay, 'none');

  const hm5 = page.locator('.ac.is-helicopter').filter({ hasText: 'HM5' });
  await hm5.waitFor({ state: 'attached' });
  const rotorcraft = await hm5.locator('canvas').evaluate((canvas) => {
    const { data } = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);
    return data.some((channel, index) => index % 4 === 3 && channel === 255);
  });
  assert.equal(rotorcraft, true, 'paint the HM5 portrait even when the feed has no heading');

  await page.selectOption('#basemap', 'imagery');
  assert.equal(await page.locator('#lighting-control').isHidden(), true);
  const imageryLift = await page.locator('.ac').filter({ hasText: 'SIA228' }).evaluate((el) => ({
    airborne: el.classList.contains('is-airborne'),
    lift: el.style.getPropertyValue('--lift'),
  }));
  assert.equal(imageryLift.airborne, false);
  assert.equal(imageryLift.lift, '0px');

  await page.selectOption('#basemap', 'illustrated');
  assert.equal(await page.locator('#lighting-control').isHidden(), false);

  // Mobile layout must fit within 390px without horizontal overflow.
  await page.setViewportSize({ width: 390, height: 844 });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  assert.equal(overflow, 0, `Expected no horizontal overflow on mobile, got ${overflow}px`);

  assert.deepEqual(errors, []);
});
