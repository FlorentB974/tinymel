import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { chromium } from 'playwright';

const site = 'https://tinymel.test';
const publicFiles = new URL('../public/', import.meta.url);
const leafletFiles = new URL('../node_modules/leaflet/dist/', import.meta.url);

// Set up an axis-aligned terminal in the miniature's ground plane. Its roof
// projects up over the far apron and its near wall ends at screen Y=48 m.
function location(x, y) {
  const [lat, lon] = [-37.6695, 144.8375];
  const angle = -23 * Math.PI / 180;
  const east = x * Math.cos(angle) - (y / .73) * Math.sin(angle);
  const north = -x * Math.sin(angle) - (y / .73) * Math.cos(angle);
  return [lat + north / 111320, lon + east / (111320 * Math.cos(lat * Math.PI / 180))];
}

const terminal = [[-235, 0], [235, 0], [235, 48], [-235, 48], [-235, 0]].map(([x, y]) => location(x, y));
const concourse = [[-425, 0], [-275, 0], [-275, 48], [-425, 48], [-425, 0]].map(([x, y]) => location(x, y));
const jetBridge = [[260, 116], [405, 116]].map(([x, y]) => location(x, y));
const scene = {
  bounds: [[-37.685, 144.816], [-37.654, 144.861]],
  terminals: [['T', 65, terminal], ['C', 65, concourse]],
  bridges: [jetBridge],
  airport: [], approachLights: [], buildings: [], gateLabels: [],
  hangars: [], holdingPositions: [], land: [], parking: [], parkingMarkings: [],
  roads: [], stands: [], stopways: [], streams: [], taxiways: [], towers: [],
  treeRows: [], trees: [], water: [], woods: [],
};

function aircraft(hex, flight, x, y, altitude = 0) {
  const [lat, lon] = location(x, y);
  return { hex, flight, type: 'B738', lat, lon, heading: 337, alt: altitude, ground: altitude === 0, gs: 0 };
}

const traffic = [
  aircraft('aa0001', 'JST101', -140, -46), // the roof overlaps most of the nose
  aircraft('aa0002', 'JST202', 0, -46, 1200), // equal overlap in plan, but airborne
  aircraft('aa0003', 'JST303', 140, 55), // the nose can overlap the near wall
  aircraft('aa0004', 'JST404', 340, -46), // nothing nearby can obscure this one
  aircraft('aa0005', 'JST505', 340, -130, 1200), // the same airborne pose away from the terminal
  aircraft('aa0006', 'JST606', -350, -46), // a separate terminal roof also obscures an aircraft
  aircraft('aa0007', 'JST707', 340, 110), // the raised jet bridge crosses the fuselage
];

async function visibleAircraftPixels(page) {
  const boxes = await Promise.all(traffic.map(({ flight }) => page.locator('.ac').filter({ hasText: flight }).locator('canvas').boundingBox()));
  assert.ok(boxes.every(Boolean), 'each aircraft canvas is on screen');
  const shown = await page.screenshot({ animations: 'disabled' });
  const style = await page.addStyleTag({ content: '.ac canvas { visibility: hidden !important; }' });
  let hidden;
  try {
    hidden = await page.screenshot({ animations: 'disabled' });
  } finally {
    await style.evaluate((element) => element.remove());
  }
  // Compare composited pixels, so this detects both canvas and CSS masking.
  return page.evaluate(async ({ boxes, images }) => {
    const [withSprite, withoutSprite] = await Promise.all(images.map(async (data) => {
      const image = new Image();
      image.src = `data:image/png;base64,${data}`;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.width;
      canvas.height = image.height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(image, 0, 0);
      return ctx;
    }));
    return boxes.map(({ x, y, width, height }) => {
      const rect = [Math.floor(x), Math.floor(y), Math.ceil(width) + 1, Math.ceil(height) + 1];
      const before = withSprite.getImageData(...rect).data;
      const after = withoutSprite.getImageData(...rect).data;
      let pixels = 0;
      for (let i = 0; i < before.length; i += 4) {
        const colorDelta = Math.abs(before[i] - after[i])
          + Math.abs(before[i + 1] - after[i + 1]) + Math.abs(before[i + 2] - after[i + 2]);
        if (colorDelta > 15) pixels++;
      }
      return pixels;
    });
  }, { boxes, images: [shown.toString('base64'), hidden.toString('base64')] });
}

test('terminal depth hides only the part of a grounded aircraft behind it', { timeout: 30000 }, async (t) => {
  const browser = await chromium.launch({ executablePath: process.env.TINYMEL_TEST_CHROMIUM });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 1440, height: 980 }, reducedMotion: 'reduce' });
  page.setDefaultTimeout(5000);
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.origin === 'https://unpkg.com' && url.pathname.startsWith('/leaflet@1.9.4/dist/')) {
      const file = new URL(url.pathname.split('/').at(-1), leafletFiles);
      return route.fulfill({ path: fileURLToPath(file), headers: { 'Access-Control-Allow-Origin': '*' } });
    }
    if (url.origin !== site) return route.abort();
    if (url.pathname === '/api/meta') return route.fulfill({ json: { icao: 'YMML' } });
    if (url.pathname === '/api/aircraft') return route.fulfill({ json: { source: 'fixture', aircraft: traffic } });
    if (url.pathname === '/airport.json') return route.fulfill({ json: { aprons: [], runways: [] } });
    if (url.pathname === '/scene.json') return route.fulfill({ json: scene });
    const file = new URL(url.pathname === '/' ? 'index.html' : url.pathname.slice(1), publicFiles);
    return route.fulfill({ path: fileURLToPath(file) });
  });

  await page.goto(site, { waitUntil: 'domcontentloaded' });
  await page.selectOption('#lighting', 'day');
  await page.locator('.scene-overview').first().waitFor({ state: 'attached' });
  const labels = page.locator('.ac .tag');
  await labels.filter({ hasText: 'JST404' }).waitFor({ state: 'visible' });
  const zoomIn = page.locator('#zoom-in');
  for (let i = 0; i < 10 && !await page.locator('.ac canvas[width="360"]').count(); i++) await zoomIn.click();
  await page.locator('.ac canvas[width="360"]').first().waitFor({ state: 'attached' });

  const [behind, airborne, inFront, clear, airborneClear, behindConcourse, underBridge] = await visibleAircraftPixels(page);
  assert.ok(clear > 100, `the unobstructed aircraft is visible (${clear} pixels)`);
  assert.ok(inFront > clear * .85, `aircraft in front stays visible (${inFront}/${clear} pixels)`);
  assert.ok(airborne > airborneClear * .85, `airborne aircraft above the terminal stays visible (${airborne}/${airborneClear} pixels)`);
  assert.ok(await labels.filter({ hasText: 'JST101' }).isVisible(), 'the occluded aircraft keeps its callsign');
  assert.ok(behind > clear * .1 && behind < clear * .8, `terminal should obscure part of the aircraft behind it (${behind}/${clear} pixels)`);
  assert.ok(behindConcourse > clear * .1 && behindConcourse < clear * .8, `the second roof also obscures the aircraft behind it (${behindConcourse}/${clear} pixels)`);
  assert.ok(underBridge > clear * .7 && underBridge < clear * .97, `the jet bridge hides the aircraft where they overlap (${underBridge}/${clear} pixels)`);

  await page.selectOption('#basemap', 'imagery');
  const [satelliteBehind, , , satelliteClear] = await visibleAircraftPixels(page);
  assert.ok(satelliteClear > 100, 'the unobstructed satellite marker is visible');
  assert.ok(satelliteBehind > satelliteClear * .85, 'the 3D terminal does not obscure aircraft in satellite view');
});
