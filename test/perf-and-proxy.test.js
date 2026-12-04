import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { gunzipSync } from 'node:zlib';
import { chromium } from 'playwright';
import { createServer } from '../server.js';
import worker from '../worker/worker.js';

const site = 'https://tinymel.test';
const publicFiles = new URL('../public/', import.meta.url);
const leafletFiles = new URL('../node_modules/leaflet/dist/', import.meta.url);

async function startTestServer(fetchImpl) {
  const server = createServer({ fetchImpl, cacheMs: 60_000 });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  return { server, baseUrl: `http://127.0.0.1:${port}` };
}

test('server caches by radius, serves stale on upstream error, compresses static JSON with ETag, and guards paths', async (t) => {
  let failUpstreams = false;
  let upstreamCalls = 0;
  const { server, baseUrl } = await startTestServer(async (url) => {
    upstreamCalls += 1;
    if (failUpstreams) throw new Error('upstream down');
    const radius = Number(url.split('/').at(-1));
    return new Response(
      JSON.stringify({
        aircraft: [{ hex: `r${radius}`, flight: `TST${radius}`, lat: -37.67, lon: 144.84, alt_baro: 1000 }],
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  });
  t.after(() => new Promise((resolve) => server.close(resolve)));

  // Distinct radius values cache independently
  const res5 = await fetch(`${baseUrl}/api/aircraft?radius=5`).then((r) => r.json());
  const res50 = await fetch(`${baseUrl}/api/aircraft?radius=50`).then((r) => r.json());
  assert.equal(res5.aircraft[0].hex, 'r5');
  assert.equal(res50.aircraft[0].hex, 'r50');
  assert.equal(upstreamCalls, 2);

  const res5Cached = await fetch(`${baseUrl}/api/aircraft?radius=5`).then((r) => r.json());
  assert.equal(res5Cached.cached, true);
  assert.equal(res5Cached.aircraft[0].hex, 'r5');
  assert.equal(upstreamCalls, 2);

  // Stale fallback when cache expires or new radius fails after prior cache: test expired cacheMs=0
  const { server: staleServer, baseUrl: staleUrl } = await startTestServer(async () => {
    throw new Error('offline');
  });
  t.after(() => new Promise((resolve) => staleServer.close(resolve)));
  const badRes = await fetch(`${staleUrl}/api/aircraft?radius=10`);
  assert.equal(badRes.status, 502);

  // Separate server with short cacheMs=10ms to verify stale fallback after a good fetch
  let shouldFail = false;
  const shortServer = createServer({
    cacheMs: 10,
    fetchImpl: async () => {
      if (shouldFail) throw new Error('upstream down');
      return new Response(
        JSON.stringify({ aircraft: [{ hex: 'ok1', lat: -37.67, lon: 144.84, alt_baro: 0 }] }),
        { status: 200 },
      );
    },
  });
  await new Promise((resolve) => shortServer.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise((resolve) => shortServer.close(resolve)));
  const shortUrl = `http://127.0.0.1:${shortServer.address().port}`;
  const firstOk = await fetch(`${shortUrl}/api/aircraft?radius=15`).then((r) => r.json());
  assert.equal(firstOk.aircraft[0].hex, 'ok1');
  shouldFail = true;
  await new Promise((r) => setTimeout(r, 25));
  const staleRes = await fetch(`${shortUrl}/api/aircraft?radius=15`).then((r) => r.json());
  assert.equal(staleRes.stale, true);
  assert.equal(staleRes.aircraft[0].hex, 'ok1');

  // Gzip compression + ETag + 304 on /scene.json (use raw http via fetch with custom Accept-Encoding or node:http)
  const http = await import('node:http');
  const gzipped = await new Promise((resolve, reject) => {
    http.get(`${baseUrl}/scene.json`, { headers: { 'Accept-Encoding': 'gzip' } }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) }));
      res.on('error', reject);
    });
  });
  assert.equal(gzipped.status, 200);
  assert.equal(gzipped.headers['content-encoding'], 'gzip');
  assert.ok(gzipped.headers.etag);
  const rawSize = statSync(new URL('../public/scene.json', import.meta.url)).size;
  assert.ok(gzipped.body.length < rawSize * 0.4, `Expected gzip < 40% of raw (${gzipped.body.length} vs ${rawSize})`);
  const parsed = JSON.parse(gunzipSync(gzipped.body).toString('utf8'));
  assert.ok(Array.isArray(parsed.roads));

  const notModified = await fetch(`${baseUrl}/scene.json`, {
    headers: { 'If-None-Match': gzipped.headers.etag },
  });
  assert.equal(notModified.status, 304);

  // Error handling for malformed URI, path traversal, and invalid HTTP method
  const badUri = await fetch(`${baseUrl}/%E0%A4%A`);
  assert.equal(badUri.status, 400);

  const traversal = await new Promise((resolve, reject) => {
    http.get({ host: '127.0.0.1', port: server.address().port, path: '/%2e%2e/package.json' }, (res) => {
      res.resume();
      res.on('end', () => resolve(res.statusCode));
      res.on('error', reject);
    });
  });
  assert.equal(traversal, 403);

  const badMethod = await fetch(`${baseUrl}/api/aircraft`, { method: 'POST' });
  assert.equal(badMethod.status, 405);
});

test('worker count reflects filtered positioned aircraft', async (t) => {
  const originalFetch = globalThis.fetch;
  t.after(() => { globalThis.fetch = originalFetch; });
  globalThis.fetch = async () => new Response(
    JSON.stringify({
      ac: [
        { hex: 'a1', lat: -37.67, lon: 144.84, alt_baro: 500 },
        { hex: 'mlat1', alt_baro: 1200 }, // positionless MLAT target
        { hex: 'a2', lat: -37.68, lon: 144.85, alt_baro: 'ground' },
      ],
    }),
    { status: 200, headers: { 'Content-Type': 'application/json' } },
  );

  const res = await worker.fetch(new Request('https://worker.test/api/aircraft?radius=15'));
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.aircraft.length, 2);
  assert.equal(body.count, 2);
});

test('scene.json is split cleanly from parkingMarkings in scene-detail.json', () => {
  const sceneBytes = statSync(new URL('../public/scene.json', import.meta.url)).size;
  assert.ok(sceneBytes < 2 * 1024 * 1024, `Expected scene.json < 2 MB, got ${sceneBytes}`);
  const scene = JSON.parse(readFileSync(new URL('../public/scene.json', import.meta.url), 'utf8'));
  assert.equal(scene.parkingMarkings, undefined);

  const detail = JSON.parse(readFileSync(new URL('../public/scene-detail.json', import.meta.url), 'utf8'));
  assert.ok(Array.isArray(detail.parkingMarkings) && detail.parkingMarkings.length > 0);
});

test('scene-detail.json is lazy-loaded only when zooming into detail view', { timeout: 30000 }, async (t) => {
  const browser = await chromium.launch({ executablePath: process.env.TINYMEL_TEST_CHROMIUM });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
  page.setDefaultTimeout(5000);

  const errors = [];
  let detailRequests = 0;
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });

  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.origin === 'https://unpkg.com' && url.pathname.startsWith('/leaflet@1.9.4/dist/')) {
      const file = new URL(url.pathname.split('/').at(-1), leafletFiles);
      return route.fulfill({ path: fileURLToPath(file), headers: { 'Access-Control-Allow-Origin': '*' } });
    }
    if (url.origin !== site) return route.abort();
    if (url.pathname === '/api/meta') return route.fulfill({ json: { icao: 'YMML' } });
    if (url.pathname === '/api/aircraft') return route.fulfill({ json: { source: 'fixture', aircraft: [] } });
    if (url.pathname === '/scene-detail.json') detailRequests += 1;
    const file = new URL(url.pathname === '/' ? 'index.html' : url.pathname.slice(1), publicFiles);
    return route.fulfill({ path: fileURLToPath(file) });
  });

  await page.goto(site, { waitUntil: 'domcontentloaded' });
  await page.locator('.scene-overview').first().waitFor({ state: 'attached' });
  await page.waitForTimeout(200);
  assert.equal(detailRequests, 0, 'scene-detail.json should not load at initial overview zoom');

  const detailResponse = page.waitForResponse('**/scene-detail.json');
  const zoomIn = page.locator('#zoom-in');
  for (let i = 0; i < 8 && (await zoomIn.isEnabled()); i++) await zoomIn.click();
  await detailResponse;
  await page.waitForTimeout(300);
  assert.equal(detailRequests, 1, 'scene-detail.json should load once when zooming into detail view');
  assert.deepEqual(errors, []);
});

test('a failed scene-detail.json fetch retries instead of losing markings for the session', { timeout: 45000 }, async (t) => {
  const browser = await chromium.launch({ executablePath: process.env.TINYMEL_TEST_CHROMIUM });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
  page.setDefaultTimeout(5000);

  const errors = [];
  let detailRequests = 0;
  let failDetail = true;
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('console', (msg) => {
    // The deliberate 503 below is reported by the browser as a resource error.
    if (msg.type() === 'error' && !/Failed to load resource.*503/.test(msg.text())) errors.push(msg.text());
  });

  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.origin === 'https://unpkg.com' && url.pathname.startsWith('/leaflet@1.9.4/dist/')) {
      const file = new URL(url.pathname.split('/').at(-1), leafletFiles);
      return route.fulfill({ path: fileURLToPath(file), headers: { 'Access-Control-Allow-Origin': '*' } });
    }
    if (url.origin !== site) return route.abort();
    if (url.pathname === '/api/meta') return route.fulfill({ json: { icao: 'YMML' } });
    if (url.pathname === '/api/aircraft') return route.fulfill({ json: { source: 'fixture', aircraft: [] } });
    if (url.pathname === '/scene-detail.json') {
      detailRequests += 1;
      if (failDetail) return route.fulfill({ status: 503, body: 'upstream down' });
    }
    const file = new URL(url.pathname === '/' ? 'index.html' : url.pathname.slice(1), publicFiles);
    return route.fulfill({ path: fileURLToPath(file) });
  });

  const waitForRequests = async (n) => {
    for (let i = 0; i < 80; i++) {
      if (detailRequests >= n) return;
      await page.waitForTimeout(100);
    }
    throw new Error(`expected ${n} scene-detail.json requests, saw ${detailRequests}`);
  };
  // The scenery canvas sits under the aircraft markers, so its pixels change only
  // when the airport itself is repainted — a stable way to spot the detail layer.
  const sceneryHash = () => page.evaluate(() => {
    const canvas = document.querySelector('.scene-canvas:not(.scene-overview)');
    if (!canvas) return null;
    const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
    let hash = 0;
    for (let i = 0; i < data.length; i += 37) hash = (hash * 31 + data[i]) | 0;
    return hash;
  });

  await page.goto(site, { waitUntil: 'domcontentloaded' });
  await page.locator('.scene-overview').first().waitFor({ state: 'attached' });
  await page.waitForTimeout(200);

  // Three clicks lands around z16.5: past the detail threshold and over the aprons,
  // so the parking markings are actually inside the painted window.
  const zoomIn = page.locator('#zoom-in');
  for (let i = 0; i < 3; i++) await zoomIn.click();
  await waitForRequests(1);
  await page.waitForTimeout(600);
  const failedAttempts = detailRequests;
  const withoutDetail = await sceneryHash();
  assert.ok(withoutDetail !== null, 'scenery canvas should exist');

  // Recover the upstream, then interact: the next repaint should ask again and draw markings.
  failDetail = false;
  const zoomOut = page.locator('#zoom-out');
  await zoomOut.click();
  await page.waitForTimeout(400);
  await zoomIn.click();
  await waitForRequests(failedAttempts + 1);
  await page.waitForTimeout(800);

  assert.ok(detailRequests > failedAttempts, `expected a retry after the failed fetch, saw ${detailRequests} request(s)`);
  assert.notEqual(await sceneryHash(), withoutDetail, 'parking markings should appear after the retry');
  assert.deepEqual(errors, []);
});
