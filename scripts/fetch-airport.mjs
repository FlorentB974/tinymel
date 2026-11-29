#!/usr/bin/env node
// Bakes YMML runway / apron geometry from OpenStreetMap (Overpass API) into
// public/airport.json so the front end needs no runtime OSM dependency.
// Data © OpenStreetMap contributors, ODbL 1.0.

import { writeFile, mkdir } from 'node:fs/promises';

const CENTER = { lat: -37.6733, lon: 144.8433 };
const QUERY = `[out:json][timeout:60];
(
  way[aeroway=runway](around:3000,${CENTER.lat},${CENTER.lon});
  way[aeroway=apron](around:2000,${CENTER.lat},${CENTER.lon});
);
out geom;`;

const ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];

const round = (n) => Math.round(n * 1e5) / 1e5;

async function fetchOverpass() {
  let lastErr;
  for (const url of ENDPOINTS) {
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'User-Agent': 'tinymel/0.1 (airport geometry bake)',
        },
        body: new URLSearchParams({ data: QUERY }),
      });
      if (!res.ok) throw new Error(`${url} -> HTTP ${res.status}`);
      return await res.json();
    } catch (err) {
      lastErr = err;
      console.warn(`overpass failed: ${err.message}`);
    }
  }
  throw lastErr;
}

const data = await fetchOverpass();
const runways = [];
const aprons = [];

for (const el of data.elements ?? []) {
  const line = (el.geometry ?? []).map((p) => [round(p.lat), round(p.lon)]);
  if (line.length < 2) continue;
  if (el.tags?.aeroway === 'runway') {
    runways.push({ ref: el.tags.ref ?? el.id, line });
  } else if (el.tags?.aeroway === 'apron') {
    aprons.push(line);
  }
}

if (!runways.length) {
  throw new Error('no runways returned — refusing to write an empty airport.json');
}

runways.sort((a, b) => String(a.ref).localeCompare(String(b.ref)));

const out = {
  icao: 'YMML',
  name: 'Melbourne Airport',
  center: CENTER,
  generated: new Date().toISOString(),
  attribution: 'Airport geometry © OpenStreetMap contributors (ODbL)',
  runways,
  aprons,
};

await mkdir('public', { recursive: true });
await writeFile('public/airport.json', JSON.stringify(out));
console.log(
  `wrote public/airport.json — ${runways.length} runways (${runways
    .map((r) => r.ref)
    .join(', ')}), ${aprons.length} aprons`,
);
