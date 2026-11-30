/* tinymel — live YMML traffic viewer.
   The front end is deliberately dependency-light: Leaflet + plain JS. */

import { aircraftArtwork, renderAircraft } from './aircraft-art.js';
import { makeAirportScene, miniatureAircraftCamera, miniatureHeading, miniatureProjection, pixelsPerMetre } from './airport-scene.js';

const CFG = {
  center: [-37.6733, 144.8433],
  airportBounds: [[-37.6877, 144.8197], [-37.6513, 144.8554]],
  refreshMs: 5000,
  radiusNm: 15,
  trailMax: 40,
  stalePolls: 3,
};

const BAND = { GROUND: 'b-ground', LOW: 'b-low', MID: 'b-mid', HIGH: 'b-high' };
const BAND_COLOR = {
  [BAND.GROUND]: '#aa5808',
  [BAND.LOW]: '#38743a',
  [BAND.MID]: '#1b6886',
  [BAND.HIGH]: '#694790',
};

const $ = (id) => document.getElementById(id);

/* Same-origin by default; the metas let a static host point at a separate API.
   tinymel-api-fallback is optional and used only when the first host is cold/down. */
const metaContent = (name) => document.querySelector(`meta[name="${name}"]`)?.content?.trim() ?? '';
const apiBase = (raw) => (raw ? `${raw.replace(/\/+$/, '')}/` : '');
const API_PRIMARY = apiBase(metaContent('tinymel-api'));
const META_BASES = API_PRIMARY ? [API_PRIMARY, apiBase(metaContent('tinymel-api-fallback'))].filter(Boolean) : [''];
const hostLabel = (base) => {
  if (!base) return location.host;
  try {
    return new URL(base).host;
  } catch {
    return base;
  }
};
const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const state = {
  apiBases: META_BASES,
  planes: new Map(),
  selected: null,
  showGround: true,
  showLabels: true,
  showTrails: true,
  lastOk: 0,
  error: '',
  paused: false,
  timer: null,
};
let showAircraftDetail = false;

/* ------------------------------------------------------------------ map */

const miniatureCrs = miniatureProjection(L);
const map = L.map('map', {
  crs: miniatureCrs,
  center: CFG.center,
  zoom: 13.5,
  minZoom: 9,
  maxZoom: 19,
  zoomSnap: 0,
  zoomDelta: 0.5,
  scrollWheelZoom: false,
  doubleClickZoom: false,
  zoomControl: false,
});

map.attributionControl.setPrefix('');
map.createPane('scenery').style.zIndex = 250;

// Drive Leaflet's zoom lifecycle continuously so the scenery and aircraft share
// every intermediate frame. The scene renderer redraws its detail on moveend.
function makeCameraZoom() {
  let zooming = null;
  let request = 0;
  let finishTimer = 0;

  function stop() {
    if (!zooming) return;
    cancelAnimationFrame(request);
    clearTimeout(finishTimer);
    request = 0;
    zooming = null;
    map._moveEnd(true);
  }

  function animate(time) {
    request = 0;
    const { target, position, location, previous, direct } = zooming;
    const current = map.getZoom();
    const remaining = target - current;
    const fraction = 1 - Math.exp(-Math.min(time - previous, 64) / 35);
    const zoom = direct || Math.abs(remaining) < 0.003 ? target : current + remaining * fraction;
    const offset = position.subtract(map.getSize().divideBy(2));
    const center = map.unproject(map.project(location, zoom).subtract(offset), zoom);
    map._move(center, zoom, { pinch: true });
    if (direct) return;
    if (zoom === target) {
      stop();
    } else {
      zooming.previous = time;
      request = requestAnimationFrame(animate);
    }
  }

  function change(delta, position = map.getSize().divideBy(2), direct = false) {
    if (map._animatingZoom || !delta) return;
    const origin = zooming?.target ?? map.getZoom();
    const target = Math.max(map.getMinZoom(), Math.min(map.getMaxZoom(), origin + delta));
    if (target === origin) return;
    if (prefersReduced) {
      map.setZoomAround(position, target, { animate: false });
      return;
    }
    const alreadyZooming = Boolean(zooming);
    if (!alreadyZooming) map._stop();
    const location = zooming?.position.equals(position) ? zooming.location : map.containerPointToLatLng(position);
    zooming = { target, position, direct, location, previous: performance.now() };
    if (!alreadyZooming) {
      map._moveStart(true);
    }
    clearTimeout(finishTimer);
    if (direct) finishTimer = setTimeout(stop, 110);
    if (!request) request = requestAnimationFrame(animate);
  }

  L.DomEvent.on(map.getContainer(), 'wheel', (event) => {
    L.DomEvent.stop(event);
    const pixels = event.deltaMode === 0 ? -event.deltaY : L.DomEvent.getWheelDelta(event);
    change(pixels / (event.ctrlKey ? 70 : 145), map.mouseEventToContainerPoint(event), true);
  });
  map.on('dblclick', (event) => change(event.originalEvent.shiftKey ? -0.65 : 0.65, event.containerPoint));
  map.on('mousedown touchstart keydown', stop);
  return { change, stop };
}

const cameraZoom = makeCameraZoom();

function centreAirport() {
  cameraZoom.stop();
  const referenceZoom = 15.5;
  const bounds = L.latLngBounds(CFG.airportBounds);
  const corners = [bounds.getNorthWest(), bounds.getNorthEast(), bounds.getSouthEast(), bounds.getSouthWest()];
  const projected = L.bounds(corners.map((corner) => map.project(corner, referenceZoom)));
  const size = map.getSize();
  const footprint = projected.getSize();
  const scale = Math.min(1, (size.x - (size.x < 600 ? 38 : 90)) / footprint.x, (size.y - 100) / footprint.y);
  const fittedZoom = map.getScaleZoom(Math.max(0.01, scale), referenceZoom);
  map.setView(map.unproject(projected.getCenter(), referenceZoom), fittedZoom, { animate: false });
}

function updateZoomControls() {
  const zoom = map.getZoom();
  $('zoom-in').disabled = zoom >= map.getMaxZoom();
  $('zoom-out').disabled = zoom <= map.getMinZoom();
  $('map').style.setProperty('--metre-size', `${pixelsPerMetre(zoom)}px`);
}

$('zoom-in').addEventListener('click', () => cameraZoom.change(0.65));
$('zoom-out').addEventListener('click', () => cameraZoom.change(-0.65));
$('reset-camera').addEventListener('click', centreAirport);
map.on('zoom', updateZoomControls);

/* Basemaps, both keyless: Esri imagery, or Esri's dark canvas + labels. */
const BASEMAPS = {
  imagery: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    options: {
      maxZoom: 19,
      attribution:
        'Imagery &copy; <a href="https://www.esri.com/">Esri</a>, Maxar, Earthstar Geographics',
    },
  },
  dark: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
    options: {
      maxZoom: 19,
      attribution: 'Basemap &copy; <a href="https://www.esri.com/">Esri</a>, HERE, Garmin, &copy; OpenStreetMap contributors',
    },
    labels: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}',
  },
};

let basemap = null;
let labelLayer = null;
let scenery = null;
let standLines = [];
let basemapKey = 'illustrated';
let sceneryFailed = false;

const airportLayer = L.layerGroup([], {
  attribution: 'Airport geometry © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
});
const sceneLabels = L.layerGroup();
const trailLayer = L.layerGroup().addTo(map);

function setBasemap(key) {
  cameraZoom.stop();
  basemapKey = key;
  $('map').dataset.basemap = key;
  basemap?.remove();
  labelLayer?.remove();
  scenery?.remove();
  airportLayer.remove();
  sceneLabels.remove();
  basemap = labelLayer = null;
  const projection = key === 'illustrated' ? miniatureCrs : L.CRS.EPSG3857;
  if (map.options.crs !== projection) {
    const center = map.getCenter();
    map.options.crs = projection;
    map.setView(center, map.getZoom(), { reset: true });
    for (const plane of state.planes.values()) drawPlane(plane);
  }
  const north = key === 'illustrated' ? miniatureHeading(0) : 0;
  document.querySelector('.compass').style.setProperty('--north-angle', `${north}deg`);

  if (key === 'illustrated') {
    if (scenery) {
      scenery.addTo(map);
      updateSceneLabels();
    } else {
      airportLayer.addTo(map);
    }
    return;
  }

  const def = BASEMAPS[key];
  airportLayer.addTo(map);
  basemap = L.tileLayer(def.url, def.options).addTo(map);
  basemap.setZIndex(0);

  if (def.labels) {
    labelLayer = L.tileLayer(def.labels, { maxZoom: 19, opacity: 0.85 }).addTo(map);
    labelLayer.setZIndex(1);
  }
}

/* The range ring is the area we actually query, so the edge is honest. */
L.circle(CFG.center, {
  radius: CFG.radiusNm * 1852,
  color: 'rgba(86, 211, 200, 0.15)',
  weight: 1,
  dashArray: '3 9',
  fill: false,
  interactive: false,
}).addTo(map);

async function loadAirport() {
  const airportPromise = fetch('airport.json', { cache: 'no-cache' }).then(readJson);
  const scenePromise = fetch('scene.json').then(readJson);
  try {
    const [airport, scene] = await Promise.all([airportPromise.then((geometry) => {
      drawAirport(geometry);
      return geometry;
    }), scenePromise]);
    scenery = makeAirportScene(L, airport, scene, miniatureCrs);
    standLines = scene.stands;
    for (const plane of state.planes.values()) {
      if (plane.heading !== null) continue;
      plane.standHeading = parkingHeading(plane.data);
      drawPlane(plane);
    }
    placeSceneLabels();
    if (basemapKey === 'illustrated') setBasemap(basemapKey);
  } catch (err) {
    console.warn('Miniature map unavailable:', err.message);
    sceneryFailed = true;
    $('basemap').querySelector('[value="illustrated"]').disabled = true;
    if (basemapKey === 'illustrated') {
      $('basemap').value = 'imagery';
      setBasemap('imagery');
    }
    renderBanner();
  }
}

function readJson(res) {
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

function placeSceneLabels() {
  const labels = [
    { at: [-37.6458, 144.8238], text: 'Oaklands Junction' },
    { at: [-37.6777, 144.8099], text: 'Maribyrnong River' },
    { at: [-37.6814, 144.8742], text: 'Tullamarine' },
  ];
  for (const { at, text } of labels) addAirportLabel(sceneLabels, at, text);
}

function addAirportLabel(layer, at, text, type = '') {
  L.marker(at, {
    interactive: false,
    keyboard: false,
    icon: L.divIcon({
      className: 'airport-label',
      html: `<span class="${type}" aria-hidden="true">${esc(text)}</span>`,
      iconSize: [0, 0],
    }),
  }).addTo(layer);
}

function updateSceneLabels() {
  if (basemapKey === 'illustrated' && scenery && map.getZoom() >= 13.5) sceneLabels.addTo(map);
  else sceneLabels.remove();
}

function drawAirport(airport) {
  for (const apron of airport.aprons ?? []) {
    L.polygon(apron, {
      color: '#243139',
      weight: 1,
      opacity: 0.8,
      fillColor: '#121b21',
      fillOpacity: 0.4,
      interactive: false,
    }).addTo(airportLayer);
  }

  for (const rwy of airport.runways ?? []) {
    L.polyline(rwy.line, {
      color: 'rgba(6, 14, 18, 0.55)',
      weight: 7,
      opacity: 0.7,
      lineCap: 'butt',
      interactive: false,
    }).addTo(airportLayer);
    L.polyline(rwy.line, {
      color: 'rgba(150, 235, 228, 0.5)',
      weight: 1.2,
      dashArray: '6 10',
      interactive: false,
    }).addTo(airportLayer);

    const mid = rwy.line[Math.floor(rwy.line.length / 2)];
    addAirportLabel(airportLayer, mid, rwy.ref, 'runway-label');
  }
}

/* ------------------------------------------------------------- helpers */

const esc = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );

const isGround = (d) => d.ground || d.alt === 0;

function band(d) {
  if (isGround(d)) return BAND.GROUND;
  if (d.alt == null) return BAND.MID;
  if (d.alt < 5000) return BAND.LOW;
  if (d.alt < 15000) return BAND.MID;
  return BAND.HIGH;
}

const fmtAlt = (d) => (isGround(d) ? 'GND' : d.alt == null ? '—' : `${Math.round(d.alt).toLocaleString('en-AU')} ft`);
const fmtGs = (d) => (d.gs == null ? '—' : `${Math.round(d.gs)} kt`);
const fmtVs = (d) => (d.vs == null ? '—' : `${d.vs > 0 ? '+' : ''}${Math.round(d.vs / 50) * 50} fpm`);
const callSign = (d) => d.flight || d.reg || d.hex.toUpperCase();

function popupHtml(d) {
  const rows = [
    ['Type', [d.type, d.desc].filter(Boolean).join(' · ') || '—'],
    ['Reg', d.reg || '—'],
    ['Altitude', fmtAlt(d)],
    ['Ground speed', fmtGs(d)],
    ['Track', d.track == null ? '—' : `${Math.round(d.track)}°`],
    ['Vertical rate', fmtVs(d)],
    ['Squawk', d.squawk || '—'],
    ['Operator', d.operator || '—'],
  ];

  return `<div class="pop-title"><b>${esc(callSign(d))}</b><span>${esc(d.hex.toUpperCase())}</span></div>
    <dl class="pop-grid">${rows.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
    <a class="pop-link" href="https://globe.adsb.fi/?icao=${encodeURIComponent(d.hex)}" target="_blank" rel="noopener">history ↗</a>`;
}

const wrap360 = (angle) => ((angle % 360) + 360) % 360;
const headingDelta = (from, to) => wrap360(to - from + 180) - 180;
const reportedHeading = (d) => d.heading ?? d.track ?? null;

function drawPlane(p) {
  if (!p.art) return;
  const detail = showAircraftDetail;
  const step = detail ? 3 : 7.5;
  const heading = p.disp.heading ?? p.standHeading;
  const bearing = heading === null ? null : wrap360(Math.round(heading / step) * step);
  const key = `${basemapKey}/${detail}/${bearing}`;
  if (p.viewKey === key) return;
  p.viewKey = key;
  if (bearing === null) {
    // The head-on view shows the aircraft without implying a map bearing.
    renderAircraft(p.canvas, p.art, { heading: 180, pitch: 0, detail });
    return;
  }
  const camera = basemapKey === 'illustrated' ? miniatureAircraftCamera(bearing) : { heading: bearing, pitch: 1 };
  renderAircraft(p.canvas, p.art, { ...camera, detail });
}

function offsetMetres(a, b) {
  const north = (b.lat - a.lat) * 111320;
  const east = (b.lon - a.lon) * 111320 * Math.cos((a.lat * Math.PI) / 180);
  return { east, north };
}

function metresBetween(a, b) {
  const { east, north } = offsetMetres(a, b);
  return Math.hypot(east, north);
}

function movementHeading(a, b) {
  if (b.gs === 0) return null;
  const { east, north } = offsetMetres(a, b);
  const distance = Math.hypot(east, north);
  // Ignore position jitter and large jumps between reports.
  if (distance < 15 || distance >= 15000) return null;
  return wrap360(Math.atan2(east, north) * 180 / Math.PI);
}

function parkingHeading(d) {
  if (!isGround(d) || d.gs > 2) return null;
  let nearest = 40;
  let heading = null;
  for (const line of standLines) {
    const [lat, lon] = line.at(-1);
    const stop = { lat, lon };
    const { east, north } = offsetMetres(stop, d);
    const distance = Math.hypot(east, north);
    if (distance >= nearest) continue;

    // Match the aircraft to the end of a stand's lead-in line.
    const [approachLat, approachLon] = line.at(-2);
    const approach = offsetMetres({ lat: approachLat, lon: approachLon }, stop);
    const length = Math.hypot(approach.east, approach.north);
    if (length < 1) continue;
    const ahead = (east * approach.east + north * approach.north) / length;
    const across = (east * approach.north - north * approach.east) / length;
    if (ahead > 12 || Math.abs(across) > 12) continue;

    nearest = distance;
    heading = wrap360(Math.atan2(approach.east, approach.north) * 180 / Math.PI);
  }
  return heading;
}

/* -------------------------------------------------------------- planes */

function createPlane(d) {
  const heading = reportedHeading(d);
  const marker = L.marker([d.lat, d.lon], {
    icon: L.divIcon({
      className: 'ac-wrap',
      html: '<div class="ac"><canvas width="96" height="96" aria-hidden="true"></canvas><span class="tag"></span></div>',
      iconSize: [34, 34],
      iconAnchor: [17, 17],
      popupAnchor: [0, -16],
    }),
    keyboard: false,
    riseOnHover: true,
  })
    .bindPopup(popupHtml(d), { closeButton: true, autoPanPadding: [24, 24] })
    .addTo(map);

  const el = marker.getElement().querySelector('.ac');
  const p = {
    data: d,
    marker,
    el,
    canvas: el.querySelector('canvas'),
    art: null,
    viewKey: '',
    tag: el.querySelector('.tag'),
    trail: state.showTrails ? [[d.lat, d.lon]] : [],
    trailLine: null,
    heading,
    standHeading: heading === null ? parkingHeading(d) : null,
    disp: { lat: d.lat, lon: d.lon, heading },
    anim: null,
    missed: 0,
    band: null,
  };

  marker.on('popupopen', () => {
    state.selected = d.hex;
    el.classList.add('is-selected');
    renderList();
  });

  marker.on('popupclose', () => {
    if (state.selected === d.hex) state.selected = null;
    el.classList.remove('is-selected');
    renderList();
  });

  el.style.opacity = '0';
  requestAnimationFrame(() => {
    el.style.opacity = '';
  });

  paint(p);
  return p;
}

function paint(p) {
  const d = p.data;
  const b = band(d);
  const art = aircraftArtwork(d);
  if (p.art !== art) {
    p.art = art;
    p.viewKey = '';
    p.el.style.setProperty('--aircraft-metres', art.metres);
    p.el.classList.toggle('is-vehicle', art.family === 'vehicle');
  }
  drawPlane(p);

  if (p.band !== b) {
    if (p.band) p.el.classList.remove(p.band);
    p.el.classList.add(b);
    p.band = b;
    p.trailLine?.setStyle({ color: BAND_COLOR[b] });
  }

  const name = d.flight || d.reg;
  // Flight levels only above the transition layer; below that, plain feet.
  const alt = isGround(d) || d.alt == null
    ? ''
    : d.alt >= 10000
      ? `FL${String(Math.round(d.alt / 100)).padStart(3, '0')}`
      : `${Math.round(d.alt / 100) * 100}`;
  const tag = name ? `${esc(name)}${alt ? `<span class="a">${alt}</span>` : ''}` : '';
  if (p.tag.innerHTML !== tag) p.tag.innerHTML = tag;
  const hidden = !state.showGround && isGround(d);
  updateLabelVisibility(p);
  p.el.style.display = hidden ? 'none' : '';
  p.marker.getElement().style.pointerEvents = hidden ? 'none' : '';

  p.marker.setPopupContent(popupHtml(d));
}

function updateLabelVisibility(p) {
  p.tag.classList.toggle('is-hidden', !state.showLabels || map.getZoom() < 12.5 || (!state.showGround && isGround(p.data)));
}

function updateTrail(p) {
  if (!state.showTrails) return;
  const d = p.data;
  const last = p.trail[p.trail.length - 1];

  if (!last || metresBetween({ lat: last[0], lon: last[1] }, d) > 40) {
    p.trail.push([d.lat, d.lon]);
    if (p.trail.length > CFG.trailMax) p.trail.shift();
  }
  if (p.trail.length < 2) return;

  if (!p.trailLine) {
    p.trailLine = L.polyline(p.trail, {
      color: BAND_COLOR[p.band],
      weight: 1.2,
      opacity: 0.65,
      interactive: false,
    }).addTo(trailLayer);
  } else {
    p.trailLine.setLatLngs(p.trail);
  }
}

function upsert(d) {
  const now = performance.now();
  const existing = state.planes.get(d.hex);

  if (!existing) {
    state.planes.set(d.hex, createPlane(d));
    return;
  }

  const p = existing;
  const jump = metresBetween(p.disp, d);
  p.heading = reportedHeading(d) ?? movementHeading(p.data, d) ?? p.heading;
  p.standHeading = p.heading === null ? parkingHeading(d) : null;
  p.disp.heading ??= p.heading;
  const fromHeading = p.disp.heading;
  const animate = !prefersReduced && jump < 15000;

  p.data = d;
  p.missed = 0;
  p.el.classList.remove('is-missing');

  if (animate) {
    p.anim = {
      from: { ...p.disp },
      to: {
        lat: d.lat,
        lon: d.lon,
        heading: fromHeading === null ? null : fromHeading + headingDelta(fromHeading, p.heading),
      },
      start: now,
      dur: CFG.refreshMs,
    };
  } else {
    p.anim = null;
    p.disp = { lat: d.lat, lon: d.lon, heading: p.heading };
    p.marker.setLatLng([d.lat, d.lon]);
    drawPlane(p);
  }

  paint(p);
  updateTrail(p);
}

function sweep(seen) {
  for (const [hex, p] of state.planes) {
    if (seen.has(hex)) continue;
    p.missed += 1;
    p.el.classList.add('is-missing');
    if (p.missed < CFG.stalePolls) continue;

    map.removeLayer(p.marker);
    p.trailLine?.remove();
    state.planes.delete(hex);
    if (state.selected === hex) state.selected = null;
  }
}

/* ---------------------------------------------------------- animation */

function frame(ts) {
  for (const p of state.planes.values()) {
    const a = p.anim;
    if (!a) continue;
    const k = Math.min(1, (ts - a.start) / a.dur);
    const heading = a.from.heading === null
      ? null
      : wrap360(a.from.heading + (a.to.heading - a.from.heading) * k);

    p.disp = {
      lat: a.from.lat + (a.to.lat - a.from.lat) * k,
      lon: a.from.lon + (a.to.lon - a.from.lon) * k,
      heading,
    };
    p.marker.setLatLng([p.disp.lat, p.disp.lon]);
    drawPlane(p);
    if (k === 1) p.anim = null;
  }
  requestAnimationFrame(frame);
}

/* -------------------------------------------------------------- panel */

function sortedPlanes() {
  return [...state.planes.values()]
    .filter((p) => state.showGround || !isGround(p.data))
    .sort(
      (a, b) =>
        Number(isGround(b.data)) - Number(isGround(a.data)) ||
        (a.data.alt ?? 0) - (b.data.alt ?? 0) ||
        callSign(a.data).localeCompare(callSign(b.data)),
    );
}

function renderList() {
  if ($('panel').hidden) return;
  const list = $('traffic-list');
  const planes = sortedPlanes();
  $('panel-sub').textContent = `${planes.length} in ${CFG.radiusNm} nm`;

  const focused = list.contains(document.activeElement) ? document.activeElement.dataset.hex : null;
  const scroll = list.scrollTop;
  if (!planes.length) {
    const message = state.error ? 'Flight feed unavailable.' : state.lastOk ? 'No aircraft to show.' : 'Waiting for aircraft…';
    list.innerHTML = `<li class="empty">${message}</li>`;
    if (focused) $('toggle-list').focus();
    return;
  }
  list.innerHTML = planes
    .slice(0, 60)
    .map(
      ({ data: d, band: b }) => `
      <li>
        <button type="button" class="traffic-row ${b}" data-hex="${esc(d.hex)}" aria-current="${d.hex === state.selected}">
          <span class="cs">${esc(callSign(d))}</span>
          <span class="num">${esc(fmtAlt(d))}</span>
          <span class="meta">${esc([d.type, d.reg].filter(Boolean).join(' · ') || d.hex.toUpperCase())}</span>
          <span class="num">${esc(fmtGs(d))}</span>
        </button>
      </li>`,
    )
    .join('');
  list.scrollTop = scroll;
  if (focused) {
    const row = [...list.querySelectorAll('button')].find((button) => button.dataset.hex === focused);
    (row ?? $('toggle-list')).focus({ preventScroll: true });
  }
}

$('traffic-list').addEventListener('click', (ev) => {
  const row = ev.target.closest('button[data-hex]');
  const p = row && state.planes.get(row.dataset.hex);
  if (!p) return;
  cameraZoom.stop();
  if (matchMedia('(max-width: 560px)').matches) {
    setListOpen(false);
    $('toggle-list').focus();
  }
  map.setView(p.marker.getLatLng(), Math.max(map.getZoom(), 14.5), { animate: false });
  p.marker.openPopup();
});

/* ---------------------------------------------------------------- poll */

function setStatus(kind) {
  const dot = $('status-dot');
  dot.classList.toggle('is-live', kind === 'ok');
  dot.classList.toggle('is-down', kind === 'down');
  const text = { ok: 'Live feed', down: 'Feed offline', stale: 'Feed delayed' }[kind];
  const status = $('status-text');
  if (text && status.textContent !== text) status.textContent = text;
}

function renderBanner() {
  const banner = $('banner');
  const message = state.error || (sceneryFailed ? 'Miniature map unavailable. Satellite and dark maps are available.' : '');
  if (banner.textContent !== message) banner.textContent = message;
  banner.hidden = !message;
}

/** One attempt against one API host; short timeout so a cold host fails fast. */
async function fetchTraffic(base) {
  const ctrl = new AbortController();
  const timeoutMs = 6000;
  const deadline = performance.now() + timeoutMs;
  let timeout = setTimeout(() => {
    if (performance.now() - deadline > 50) {
      // A stalled main thread can leave a healthy response queued behind this
      // timer. Give that response a turn before aborting the request.
      timeout = setTimeout(() => ctrl.abort(), 250);
    } else {
      ctrl.abort();
    }
  }, timeoutMs);
  try {
    const res = await fetch(`${base}api/aircraft?radius=${CFG.radiusNm}`, {
      signal: ctrl.signal,
      cache: 'no-store',
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(body.error || `HTTP ${res.status}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timeout);
  }
}

/* If a tinymel server is serving this page (npm start), it can proxy for us —
   that keeps localhost and LAN dev working without touching the hosted CORS. */
async function resolveApiBases() {
  try {
    const res = await fetch('api/meta', { cache: 'no-store' });
    if (!res.ok) return META_BASES;
    const meta = await res.json();
    return meta?.icao ? [''] : META_BASES;
  } catch {
    return META_BASES;
  }
}

async function poll() {
  try {
    let payload = null;
    let lastErr = null;

    for (const base of state.apiBases) {
      try {
        payload = await fetchTraffic(base);
        $('source').title = hostLabel(base);
        break;
      } catch (err) {
        const message = err.name === 'AbortError' ? 'request timed out' : err.message;
        lastErr = new Error(`${hostLabel(base)}: ${message}`, { cause: err });
      }
    }
    if (!payload) throw lastErr ?? new Error('no API configured');

    const seen = new Set();

    for (const d of payload.aircraft ?? []) {
      if (!d.hex) continue;
      seen.add(d.hex);
      upsert(d);
    }
    sweep(seen);

    $('count').textContent = state.planes.size;
    $('source').textContent = payload.source ? `· ${payload.source}` : '';
    if (!payload.stale) state.lastOk = Date.now();
    setStatus(payload.stale ? 'stale' : 'ok');
    state.error = payload.stale ? 'Showing the last reported positions. Retrying…' : '';
    renderBanner();
    renderList();
  } catch (err) {
    console.warn('Flight feed poll failed:', err);
    state.error = 'Flight feed unavailable. Retrying…';
    renderBanner();
    setStatus(state.lastOk ? 'stale' : 'down');
    renderList();
  } finally {
    schedule();
  }
}

function schedule() {
  clearTimeout(state.timer);
  if (state.paused) return;
  state.timer = setTimeout(poll, CFG.refreshMs);
}

/* --------------------------------------------------------------- clock */

const melbourneTime = new Intl.DateTimeFormat('en-AU', {
  timeZone: 'Australia/Melbourne',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
});
function tickClock() {
  $('clock').textContent = melbourneTime.format(new Date());
}

/* ------------------------------------------------------------- toggles */

function toggleChip(id, key, onChange) {
  const btn = $(id);
  btn.addEventListener('click', () => {
    state[key] = !state[key];
    btn.setAttribute('aria-pressed', String(state[key]));
    onChange?.();
  });
}

toggleChip('toggle-ground', 'showGround', () => {
  for (const p of state.planes.values()) {
    if (!state.showGround && isGround(p.data)) p.marker.closePopup();
    paint(p);
  }
  renderList();
});

toggleChip('toggle-labels', 'showLabels', () => {
  for (const p of state.planes.values()) updateLabelVisibility(p);
});

toggleChip('toggle-trails', 'showTrails', () => {
  if (!state.showTrails) {
    trailLayer.clearLayers();
    for (const p of state.planes.values()) {
      p.trail = [];
      p.trailLine = null;
    }
  } else {
    for (const p of state.planes.values()) {
      p.trail = [[p.disp.lat, p.disp.lon]];
      updateTrail(p);
    }
  }
});

$('basemap').addEventListener('change', (ev) => {
  setBasemap(ev.currentTarget.value);
});

function setListOpen(show) {
  $('panel').hidden = !show;
  $('toggle-list').setAttribute('aria-expanded', String(show));
  if (show) renderList();
}

$('toggle-list').addEventListener('click', () => setListOpen($('panel').hidden));
$('panel').addEventListener('keydown', (ev) => {
  if (ev.key !== 'Escape') return;
  setListOpen(false);
  $('toggle-list').focus();
});

document.addEventListener('visibilitychange', () => {
  state.paused = document.hidden;
  if (state.paused) {
    clearTimeout(state.timer);
  } else {
    poll();
  }
});

/* ---------------------------------------------------------------- boot */

loadAirport();
tickClock();
setInterval(tickClock, 1000);
setInterval(() => {
  if (state.lastOk && Date.now() - state.lastOk > CFG.refreshMs * 4) setStatus('stale');
}, 2000);

map.on('zoomend', () => {
  showAircraftDetail = map.getZoom() >= 16.6;
  for (const p of state.planes.values()) {
    updateLabelVisibility(p);
    drawPlane(p);
  }
  updateSceneLabels();
});

requestAnimationFrame(frame);
centreAirport();
updateZoomControls();
setBasemap($('basemap').value);

(async () => {
  state.apiBases = await resolveApiBases();
  poll();
})();
