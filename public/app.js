/* tinymel — live YMML traffic viewer.
   The front end is deliberately dependency-light: Leaflet + plain JS. */

const CFG = {
  center: [-37.6733, 144.8433],
  refreshMs: 5000,
  radiusNm: 15,
  trailMax: 40,
  stalePolls: 3,
};

const BAND = { GROUND: 'b-ground', LOW: 'b-low', MID: 'b-mid', HIGH: 'b-high' };
const BAND_COLOR = {
  [BAND.GROUND]: '#f0b32a',
  [BAND.LOW]: '#55d67f',
  [BAND.MID]: '#4cc4e0',
  [BAND.HIGH]: '#c9d6dd',
};

const PLANE_SVG = `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" stroke="rgba(3,10,14,.85)" stroke-width=".7" stroke-linejoin="round" d="M12 1.8l2 6.6 7.6 4.1v1.9l-7.6-1.6v4.6l2.4 1.9v1.7L12 19.9l-4.4 1.1v-1.7l2.4-1.9v-4.6l-7.6 1.6v-1.9l7.6-4.1z"/></svg>`;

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

/* ------------------------------------------------------------------ map */

const map = L.map('map', {
  center: CFG.center,
  zoom: 13.5,
  zoomSnap: 0.5,
  zoomDelta: 0.5,
  wheelPxPerZoomLevel: 90,
  zoomControl: false,
});

map.attributionControl.setPrefix('');
L.control.zoom({ position: 'bottomright' }).addTo(map);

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
let basemapKey = 'imagery';

function setBasemap(key) {
  basemapKey = key;
  const def = BASEMAPS[key];
  if (basemap) map.removeLayer(basemap);
  if (labelLayer) {
    map.removeLayer(labelLayer);
    labelLayer = null;
  }

  basemap = L.tileLayer(def.url, def.options).addTo(map);
  basemap.setZIndex(0);

  if (def.labels) {
    labelLayer = L.tileLayer(def.labels, { maxZoom: 19, opacity: 0.85 }).addTo(map);
    labelLayer.setZIndex(1);
  }
}

const airportLayer = L.layerGroup().addTo(map);
const trailLayer = L.layerGroup().addTo(map);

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
  try {
    const res = await fetch('airport.json', { cache: 'no-cache' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    drawAirport(await res.json());
  } catch (err) {
    console.warn('airport.json unavailable:', err.message);
  }
}

function drawAirport(airport) {
  for (const apron of airport.aprons ?? []) {
    L.polyline(apron, {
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
    L.marker(mid, {
      interactive: false,
      icon: L.divIcon({ className: 'rwy-label', html: `<span>${rwy.ref}</span>`, iconSize: [1, 1] }),
    }).addTo(airportLayer);
  }
}

/* ------------------------------------------------------------- helpers */

const esc = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );

function band(d) {
  if (d.ground || d.alt === 0) return BAND.GROUND;
  if (d.alt == null) return BAND.MID;
  if (d.alt < 5000) return BAND.LOW;
  if (d.alt < 15000) return BAND.MID;
  return BAND.HIGH;
}

const fmtAlt = (d) => (d.ground ? 'GND' : d.alt == null ? '—' : `${Math.round(d.alt).toLocaleString('en-AU')} ft`);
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

const wrap360 = (t) => ((t % 360) + 360) % 360;
const trackDelta = (from, to) => ((to - from + 540) % 360) - 180;

function metresBetween(a, b) {
  const dy = (b.lat - a.lat) * 111320;
  const dx = (b.lon - a.lon) * 111320 * Math.cos((a.lat * Math.PI) / 180);
  return Math.hypot(dx, dy);
}

/* -------------------------------------------------------------- planes */

function createPlane(d) {
  const marker = L.marker([d.lat, d.lon], {
    icon: L.divIcon({
      className: 'ac-wrap',
      html: `<div class="ac"><div class="rot">${PLANE_SVG}</div><span class="tag"></span></div>`,
      iconSize: [28, 28],
      iconAnchor: [14, 14],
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
    rot: el.querySelector('.rot'),
    tag: el.querySelector('.tag'),
    trail: CFG.showTrails ? [[d.lat, d.lon]] : [],
    trailLine: null,
    disp: { lat: d.lat, lon: d.lon, track: d.track ?? 0 },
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

  if (p.band !== b) {
    if (p.band) p.el.classList.remove(p.band);
    p.el.classList.add(b);
    p.band = b;
    p.trailLine?.setStyle({ color: BAND_COLOR[b] });
  }

  const name = d.flight || d.reg;
  // Flight levels only above the transition layer; below that, plain feet.
  const alt = d.ground
    ? 'GND'
    : d.alt == null
      ? ''
      : d.alt >= 10000
        ? `FL${String(Math.round(d.alt / 100)).padStart(3, '0')}`
        : `${Math.round(d.alt / 100) * 100}`;
  p.tag.innerHTML = name ? `${esc(name)}<span class="a">${alt}</span>` : '';
  p.tag.classList.toggle(
    'is-hidden',
    !state.showLabels || (map.getZoom() < 12.5) || (!state.showGround && d.ground),
  );
  p.el.style.display = !state.showGround && d.ground ? 'none' : '';

  p.marker.setPopupContent(popupHtml(d));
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
      opacity: 0.4,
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
  const fromTrack = p.disp.track ?? 0;
  const toTrack = d.track ?? fromTrack;
  const animate = !prefersReduced && jump < 15000;

  p.data = d;
  p.missed = 0;
  p.el.classList.remove('is-missing');

  if (animate) {
    p.anim = {
      from: { ...p.disp },
      to: { lat: d.lat, lon: d.lon, track: fromTrack + trackDelta(fromTrack, toTrack) },
      start: now,
      dur: CFG.refreshMs,
    };
  } else {
    p.anim = null;
    p.disp = { lat: d.lat, lon: d.lon, track: wrap360(toTrack) };
    p.marker.setLatLng([d.lat, d.lon]);
    p.rot.style.transform = `rotate(${wrap360(toTrack)}deg)`;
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
    const track = a.from.track + (a.to.track - a.from.track) * k;

    p.disp = {
      lat: a.from.lat + (a.to.lat - a.from.lat) * k,
      lon: a.from.lon + (a.to.lon - a.from.lon) * k,
      track,
    };
    p.marker.setLatLng([p.disp.lat, p.disp.lon]);
    p.rot.style.transform = `rotate(${track}deg)`;
    if (k === 1) p.anim = null;
  }
  requestAnimationFrame(frame);
}

/* -------------------------------------------------------------- panel */

function sortedPlanes() {
  return [...state.planes.values()]
    .filter((p) => state.showGround || !p.data.ground)
    .sort(
      (a, b) =>
        Number(b.data.ground) - Number(a.data.ground) ||
        (a.data.alt ?? 0) - (b.data.alt ?? 0) ||
        callSign(a.data).localeCompare(callSign(b.data)),
    );
}

function renderList() {
  const list = $('traffic-list');
  const planes = sortedPlanes();
  $('panel-sub').textContent = `${planes.length} in ${CFG.radiusNm} nm`;

  const scroll = list.scrollTop;
  list.innerHTML = planes
    .slice(0, 60)
    .map(
      ({ data: d, band: b }) => `
      <li class="${b}${d.hex === state.selected ? ' is-selected' : ''}" data-hex="${esc(d.hex)}">
        <span class="cs">${esc(callSign(d))}</span>
        <span class="num">${esc(fmtAlt(d))}</span>
        <span class="meta">${esc([d.type, d.reg].filter(Boolean).join(' · ') || d.hex.toUpperCase())}</span>
        <span class="num">${esc(fmtGs(d))}</span>
      </li>`,
    )
    .join('');
  list.scrollTop = scroll;
}

$('traffic-list').addEventListener('click', (ev) => {
  const li = ev.target.closest('li[data-hex]');
  const p = li && state.planes.get(li.dataset.hex);
  if (!p) return;
  state.selected = p.data.hex;
  map.flyTo(p.marker.getLatLng(), Math.max(map.getZoom(), 14.5), { duration: 0.6 });
  p.marker.openPopup();
  renderList();
});

/* ---------------------------------------------------------------- poll */

function setStatus(kind) {
  const dot = $('status-dot');
  dot.classList.toggle('is-down', kind === 'down');
  dot.classList.toggle('is-stale', kind === 'stale');
}

function showError(msg) {
  state.error = msg;
  const banner = $('banner');
  banner.textContent = msg;
  banner.hidden = false;
  setStatus('down');
}

function clearError() {
  if (!state.error) return;
  state.error = '';
  $('banner').hidden = true;
}

/** One attempt against one API host; short timeout so a cold host fails fast. */
async function fetchTraffic(base) {
  const ctrl = new AbortController();
  const timeout = setTimeout(() => ctrl.abort(), 6000);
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
        lastErr = err.name === 'AbortError' ? new Error('timed out') : err;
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

    state.lastOk = Date.now();
    $('count').textContent = state.planes.size;
    $('source').textContent = payload.source ? `via ${payload.source}` : '';
    setStatus('ok');
    clearError();
    renderList();
  } catch (err) {
    showError(`feed unavailable — ${err.message}`);
    setStatus(state.lastOk ? 'stale' : 'down');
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

function tickClock() {
  const time = new Intl.DateTimeFormat('en-AU', {
    timeZone: 'Australia/Melbourne',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(new Date());
  $('clock').textContent = `${time} MEL`;
}

/* ------------------------------------------------------------- toggles */

function toggleChip(id, key, onChange) {
  const btn = $(id);
  btn.addEventListener('click', () => {
    state[key] = !state[key];
    btn.classList.toggle('is-on', state[key]);
    btn.setAttribute('aria-pressed', String(state[key]));
    onChange?.();
  });
}

toggleChip('toggle-ground', 'showGround', () => {
  for (const p of state.planes.values()) {
    if (!state.showGround) p.marker.closePopup();
    paint(p);
  }
  renderList();
});

toggleChip('toggle-labels', 'showLabels', () => {
  for (const p of state.planes.values()) paint(p);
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

$('toggle-basemap').addEventListener('click', () => {
  const btn = $('toggle-basemap');
  const next = basemapKey === 'imagery' ? 'dark' : 'imagery';
  setBasemap(next);
  const on = next === 'dark';
  btn.classList.toggle('is-on', on);
  btn.setAttribute('aria-pressed', String(on));
});

$('toggle-list').addEventListener('click', () => {
  const panel = $('panel');
  const show = panel.hidden;
  panel.hidden = !show;
  const btn = $('toggle-list');
  btn.classList.toggle('is-on', show);
  btn.setAttribute('aria-pressed', String(show));
  if (show) renderList();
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
  for (const p of state.planes.values()) paint(p);
});

requestAnimationFrame(frame);
setBasemap('imagery');

(async () => {
  state.apiBases = await resolveApiBases();
  poll();
})();
