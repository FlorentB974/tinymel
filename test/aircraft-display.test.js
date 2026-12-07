import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { chromium } from 'playwright';

const site = 'https://tinymel.test';
const publicFiles = new URL('../public/', import.meta.url);
const leafletFiles = new URL('../node_modules/leaflet/dist/', import.meta.url);
const parked = { ground: true, alt: 0, gs: 0, track: null, heading: null };
const aircraft = [
  { ...parked, hex: '000001', flight: 'JST971', type: 'A320', lat: -37.675669, lon: 144.846706 },
  { ...parked, hex: '000002', reg: 'VH-VYF', type: 'B738', lat: -37.667941, lon: 144.849303 },
  { ...parked, hex: '000003', flight: 'PARK3', type: 'B738', lat: -37.675469, lon: 144.846977 },
  { ...parked, hex: '000004', flight: 'PARK4', type: 'B738', lat: -37.67825, lon: 144.83860 },
  { ...parked, hex: '000005', flight: 'REP5', type: 'B738', lat: -37.676078, lon: 144.846768, heading: 270 },
  { ...parked, hex: '000006', flight: 'TAX6', type: 'B738', lat: -37.676376, lon: 144.847073, gs: 10 },
];

async function checkAircraft(page, plane, heading, detail = false) {
  const label = plane.flight ?? plane.reg;
  const canvas = page.locator('.ac').filter({ hasText: label }).locator('canvas');
  const result = await canvas.evaluate(async (actual, { plane, heading, detail }) => {
    const { aircraftArtwork, renderAircraft } = await import('/aircraft-art.js');
    const { miniatureAircraftCamera } = await import('/airport-scene.js');
    const expected = document.createElement('canvas');
    const step = detail ? 3 : 7.5;
    const camera = heading === null
      ? { heading: 180, pitch: 0 }
      : miniatureAircraftCamera(Math.round(heading / step) * step);
    renderAircraft(expected, aircraftArtwork(plane), { ...camera, detail });

    const alpha = (canvas) => canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
    const actualPixels = alpha(actual);
    const expectedPixels = alpha(expected);
    let expectedArea = 0;
    let different = 0;
    for (let i = 3; i < expectedPixels.length; i += 4) {
      const expectedPaint = expectedPixels[i] > 127;
      const actualPaint = actualPixels[i] > 127;
      if (expectedPaint) expectedArea++;
      if (actualPaint !== expectedPaint) different++;
    }
    return {
      visible: getComputedStyle(actual).visibility === 'visible',
      width: actual.width,
      silhouetteDifference: different / expectedArea,
    };
  }, { plane, heading, detail });
  assert.equal(result.visible, true, `${label} should display an aircraft model`);
  assert.equal(result.width, detail ? 360 : 96);
  assert.ok(result.silhouetteDifference < 0.02, `${label} should match the expected pose (${result.silhouetteDifference})`);
}

test('aircraft stay visible through scene loading and use the correct stand direction', { timeout: 30000 }, async (t) => {
  const browser = await chromium.launch({ executablePath: process.env.TINYMEL_TEST_CHROMIUM });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 1440, height: 980 }, reducedMotion: 'reduce' });
  // Match the daytime reference render regardless of when CI runs.
  await page.clock.setFixedTime(new Date('2026-12-06T03:00:00Z'));
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  let releaseScene;
  const sceneReady = new Promise(resolve => { releaseScene = resolve; });
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.origin === 'https://unpkg.com' && url.pathname.startsWith('/leaflet@1.9.4/dist/')) {
      const file = new URL(url.pathname.split('/').at(-1), leafletFiles);
      return route.fulfill({ path: fileURLToPath(file), headers: { 'Access-Control-Allow-Origin': '*' } });
    }
    if (url.origin !== site) return route.abort();
    if (url.pathname === '/api/meta') return route.fulfill({ json: { icao: 'YMML' } });
    if (url.pathname === '/api/aircraft') return route.fulfill({ json: { source: 'fixture', aircraft } });
    if (url.pathname === '/scene.json') {
      await sceneReady;
      const scene = JSON.parse(await readFile(new URL('scene.json', publicFiles), 'utf8'));
      // This fixture compares the stand pose with an unmasked sprite. Terminal
      // and jet bridge depth are exercised in aircraft-occlusion.test.js.
      return route.fulfill({ json: { ...scene, buildings: [], terminals: [], bridges: [], hangars: [] } });
    }
    const file = new URL(url.pathname === '/' ? 'index.html' : url.pathname.slice(1), publicFiles);
    return route.fulfill({ path: fileURLToPath(file) });
  });

  try {
    await page.goto(site, { waitUntil: 'domcontentloaded' });
    await page.selectOption('#lighting', 'day');
    await checkAircraft(page, aircraft[0], null);
  } finally {
    releaseScene();
  }
  await page.locator('.scene-overview').first().waitFor({ state: 'attached' });

  // G51, C4 and G47 point along their individual lead-in lines. Only
  // stationary aircraft without a reported heading use the stand direction.
  const headings = [81, 82, 172, null, 270, null];
  for (const [index, heading] of headings.entries()) {
    await checkAircraft(page, aircraft[index], heading);
  }

  const zoomIn = page.locator('#zoom-in');
  for (let i = 0; i < 10 && await zoomIn.isEnabled(); i++) await zoomIn.click();
  await page.locator('.ac canvas[width="360"]').first().waitFor({ state: 'attached' });
  for (const [index, heading] of headings.entries()) {
    await checkAircraft(page, aircraft[index], heading, true);
  }
  assert.deepEqual(errors, []);
});
