import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { chromium } from 'playwright';

const site = 'https://tinymel.test';
const publicFiles = new URL('../public/', import.meta.url);
const leafletFiles = new URL('../node_modules/leaflet/dist/', import.meta.url);

async function openFixture(t, aircraft, scenery) {
  const browser = await chromium.launch({ executablePath: process.env.TINYMEL_TEST_CHROMIUM });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 1440, height: 980 }, reducedMotion: 'reduce' });
  page.setDefaultTimeout(10_000);
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.origin === 'https://unpkg.com' && url.pathname.startsWith('/leaflet@1.9.4/dist/')) {
      const file = new URL(url.pathname.split('/').at(-1), leafletFiles);
      return route.fulfill({ path: fileURLToPath(file), headers: { 'Access-Control-Allow-Origin': '*' } });
    }
    if (url.origin !== site) return route.abort();
    if (url.pathname === '/api/meta') return route.fulfill({ json: { icao: 'YMML' } });
    if (url.pathname === '/api/aircraft') return route.fulfill({ json: { source: 'fixture', aircraft } });
    if (scenery && url.pathname === '/airport.json') return route.fulfill({ json: { aprons: [], runways: [] } });
    if (scenery && url.pathname === '/scene.json') return route.fulfill({ json: scenery });
    const file = new URL(url.pathname === '/' ? 'index.html' : url.pathname.slice(1), publicFiles);
    return route.fulfill({ path: fileURLToPath(file) });
  });

  await page.goto(site, { waitUntil: 'domcontentloaded' });
  // Wait for the miniature before touching the Light control: it only exists on
  // the illustrated basemap, and a scene that fails to load makes the app fall
  // back to satellite, where the control is hidden. Reaching for it first turns
  // a slow scene read into a missing-select timeout that says nothing about the
  // cause.
  await page.locator('.scene-overview').first().waitFor({ state: 'attached' });
  await page.selectOption('#lighting', 'day');
  await page.locator('.ac .tag').filter({ hasText: aircraft.at(-1).flight }).waitFor({ state: 'visible' });
  const zoomIn = page.locator('#zoom-in');
  for (let i = 0; i < 10 && !await page.locator('.ac canvas[width="360"]').count(); i++) await zoomIn.click();
  await page.locator('.ac canvas[width="360"]').first().waitFor({ state: 'attached' });
  return page;
}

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

function opaqueSpritePixels(page, flight) {
  return page.locator('.ac').filter({ hasText: flight }).locator('canvas').evaluate((canvas) => {
    const { data } = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);
    let pixels = 0;
    for (let i = 3; i < data.length; i += 4) {
      if (data[i] >= 128) pixels++;
    }
    return pixels;
  });
}

test('terminal depth hides only the part of a grounded aircraft behind it', { timeout: 30000 }, async (t) => {
  const page = await openFixture(t, traffic, scene);
  const labels = page.locator('.ac .tag');

  const [behind, airborne, inFront, clear, airborneClear, behindConcourse] = await visibleAircraftPixels(page);
  assert.ok(clear > 100, `the unobstructed aircraft is visible (${clear} pixels)`);
  assert.ok(inFront > clear * .85, `aircraft in front stays visible (${inFront}/${clear} pixels)`);
  assert.ok(airborne > airborneClear * .85, `airborne aircraft above the terminal stays visible (${airborne}/${airborneClear} pixels)`);
  assert.ok(await labels.filter({ hasText: 'JST101' }).isVisible(), 'the occluded aircraft keeps its callsign');
  assert.ok(behind > clear * .1 && behind < clear * .8, `terminal should obscure part of the aircraft behind it (${behind}/${clear} pixels)`);
  assert.ok(behindConcourse > clear * .1 && behindConcourse < clear * .8, `the second roof also obscures the aircraft behind it (${behindConcourse}/${clear} pixels)`);

  // Both 737s have the same pose and paint. Compare the sprites' opacity
  // directly so the bridge's colour and the apron underneath cannot skew it.
  const [underBridge, clearSprite] = await Promise.all([
    opaqueSpritePixels(page, 'JST707'),
    opaqueSpritePixels(page, 'JST404'),
  ]);
  assert.ok(underBridge > 0, 'the uncovered part of the aircraft stays visible');
  assert.ok(underBridge < clearSprite, `the bridge masks part of the sprite (${underBridge}/${clearSprite} pixels)`);

  await page.selectOption('#basemap', 'imagery');
  const [satelliteBehind, , , satelliteClear] = await visibleAircraftPixels(page);
  assert.ok(satelliteClear > 100, 'the unobstructed satellite marker is visible');
  assert.ok(satelliteBehind > satelliteClear * .85, 'the 3D terminal does not obscure aircraft in satellite view');
});

test('stationary aircraft clear the actual T3 footprint at a mapped stand', { timeout: 30000 }, async (t) => {
  const airport = JSON.parse(await readFile(new URL('scene.json', publicFiles), 'utf8'));
  const stand = airport.stands.find((line) => line.at(-1).join() === '-37.671069,144.845812'); // E8
  const [lat, lon] = stand.at(-1);
  const [approachLat, approachLon] = stand.at(-2);
  const [, , terminalFootprint] = airport.terminals.find(([name]) => name === 'T3');
  const parked = { hex: 'bb0001', flight: 'JST452', type: 'A321', lat, lon, ground: true, alt: 0, gs: 0 };
  const taxiing = { ...parked, hex: 'bb0002', flight: 'JST999', gs: 8, heading: 352 };
  const clear = {
    ...parked, hex: 'bb0003', flight: 'JST888',
    lat: lat + 2.3 * (approachLat - lat), lon: lon + 2.3 * (approachLon - lon),
  };
  const airborne = { ...taxiing, hex: 'bb0004', flight: 'JST777', ground: false, alt: 1800, gs: 130 };
  const page = await openFixture(t, [parked, taxiing, clear, airborne]);

  const boxes = await page.evaluate(() => {
    function centre(rect) {
      return [rect.left + rect.width / 2, rect.top + rect.height / 2];
    }
    return [...document.querySelectorAll('.ac-wrap')].map((marker) => {
      const canvas = marker.querySelector('canvas');
      const [x, y] = centre(marker.getBoundingClientRect());
      const [cx, cy] = centre(canvas.getBoundingClientRect());
      const lift = parseFloat(marker.querySelector('.ac').style.getPropertyValue('--lift')) || 0;
      return { flight: marker.querySelector('.tag').firstChild.textContent, anchor: [x, y],
        shift: [cx - x, cy - y + lift], width: canvas.getBoundingClientRect().width };
    });
  });
  const positions = Object.fromEntries(boxes.map(({ flight, ...box }) => [flight, box]));
  const adjusted = positions[parked.flight];
  assert.deepEqual(adjusted.anchor, positions[taxiing.flight].anchor, 'the reported marker anchor stays put');
  assert.ok(Math.hypot(...positions[taxiing.flight].shift) < 0.1, 'a taxiing aircraft uses its reported position');
  assert.ok(Math.hypot(...positions[clear.flight].shift) < 0.1, 'a clear parked aircraft uses its reported position');
  assert.ok(Math.hypot(...positions[airborne.flight].shift) < 0.1, 'an airborne aircraft only gets its normal altitude lift');

  const geometry = await page.evaluate(async ({ parked, stand, terminalFootprint, adjusted }) => {
    const { aircraftArtwork } = await import('/aircraft-art.js');
    const { miniatureProjection, pixelsPerMetre } = await import('/airport-scene.js');
    const crs = miniatureProjection(L);
    const art = aircraftArtwork(parked);
    const latLng = L.latLng(parked.lat, parked.lon);
    const projected = crs.latLngToPoint(latLng, 16);
    const direction = crs.latLngToPoint(L.latLng(stand.at(-2)), 16).subtract(projected);
    const [dx, dy] = adjusted.shift;
    const along = (dx * direction.x + dy * direction.y) / Math.hypot(direction.x, direction.y);
    const across = (dx * direction.y - dy * direction.x) / Math.hypot(direction.x, direction.y);
    const scale = pixelsPerMetre(16) * art.canvasMetres / adjusted.width;
    const anchor = crs.pointToLatLng(projected.add([dx * scale, dy * scale]), 16);

    const [previousLat, previousLon] = stand.at(-2);
    const heading = Math.atan2((parked.lon - previousLon) * Math.cos(parked.lat * Math.PI / 180), parked.lat - previousLat);
    function withinTerminal(lat, lon) {
      let inside = false;
      for (let i = 0, j = terminalFootprint.length - 1; i < terminalFootprint.length; j = i++) {
        const [aLat, aLon] = terminalFootprint[j];
        const [bLat, bLon] = terminalFootprint[i];
        if ((aLat > lat) !== (bLat > lat) && lon < aLon + (bLon - aLon) * (lat - aLat) / (bLat - aLat)) inside = !inside;
      }
      return inside;
    }
    function intersects({ lat, lon }) {
      const lonMetres = 111320 * Math.cos(lat * Math.PI / 180);
      return art.faces.some((face) => face.points.some(([x, y]) => {
        const east = x * Math.cos(heading) - y * Math.sin(heading);
        const north = -x * Math.sin(heading) - y * Math.cos(heading);
        return withinTerminal(lat + north / 111320, lon + east / lonMetres);
      }));
    }
    return { along, across, overlapsBefore: intersects(parked), overlapsAfter: intersects(anchor) };
  }, { parked, stand, terminalFootprint, adjusted });
  assert.equal(geometry.overlapsBefore, true, 'the fixture actually intrudes into the terminal');
  assert.ok(geometry.along > 1 && Math.abs(geometry.across) < 1, 'the sprite moves back along the lead-in');
  assert.equal(geometry.overlapsAfter, false, 'the parked aircraft clears the walls and roof footprint');
  assert.ok(await page.locator('.ac .tag').filter({ hasText: parked.flight }).isVisible(), 'the corrected aircraft keeps its callsign');

  await page.selectOption('#basemap', 'imagery');
  const satelliteOffset = await page.locator('.ac-wrap').filter({ hasText: parked.flight }).evaluate((marker) => {
    const box = marker.getBoundingClientRect();
    const canvas = marker.querySelector('canvas').getBoundingClientRect();
    return Math.hypot(canvas.x + canvas.width / 2 - box.x - box.width / 2,
      canvas.y + canvas.height / 2 - box.y - box.height / 2);
  });
  assert.ok(satelliteOffset < 0.1, 'satellite view draws the aircraft at its reported position');
});
