export const YMML = { lat: -37.6733, lon: 144.8433 };

const EARTH_RADIUS_NM = 3440.065;
const RAD = Math.PI / 180;

const SQUAWKS = {
  '7500': 'Hijack',
  '7600': 'Radio failure',
  '7700': 'Emergency',
};

/** Great-circle distance in nautical miles between two { lat, lon } points. */
export function distanceNm(a, b) {
  if (!Number.isFinite(a?.lat) || !Number.isFinite(a?.lon) || !Number.isFinite(b?.lat) || !Number.isFinite(b?.lon)) {
    return null;
  }
  const dLat = (b.lat - a.lat) * RAD;
  const dLon = (b.lon - a.lon) * RAD;
  const lat1 = a.lat * RAD;
  const lat2 = b.lat * RAD;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_NM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Initial true bearing in degrees [0, 360) from `from` to `to`. */
export function bearingDeg(from, to) {
  const lat1 = from.lat * RAD;
  const lat2 = to.lat * RAD;
  const dLon = (to.lon - from.lon) * RAD;
  const y = Math.sin(dLon) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLon);
  return ((Math.atan2(y, x) / RAD) + 360) % 360;
}

/** Classify vertical rate (fpm) into climb, descent, or level. */
export function verticalTrend(vs) {
  if (typeof vs !== 'number' || !Number.isFinite(vs)) return 'level';
  if (vs >= 200) return 'climb';
  if (vs <= -200) return 'descent';
  return 'level';
}

/** Classify aircraft operational phase relative to YMML. */
export function flightPhase(d) {
  if (d.ground || d.alt === 0) return 'ground';
  const alt = d.alt ?? 99999;
  const vs = d.vs ?? 0;
  if (alt < 12000 && vs <= -200) return 'arrival';
  if (alt < 15000 && vs >= 200) return 'departure';
  return 'cruise';
}

/** Return emergency metadata for special transponder squawks, or null. */
export function emergencySquawk(squawk) {
  const code = String(squawk ?? '').trim();
  const label = SQUAWKS[code];
  return label ? { code, label } : null;
}

/** Infer likely active YMML runways (16/34 and 09/27) from surface wind. */
export function inferActiveRunways(windDir, windKt) {
  if (windDir === 'VRB' || typeof windDir !== 'number' || !Number.isFinite(windDir) || (windKt ?? 0) < 5) {
    return ['16'];
  }
  const headwind = (hdg) => windKt * Math.cos((windDir - hdg) * RAD);
  const mainHw16 = headwind(160);
  const mainHw34 = headwind(340);
  const main = mainHw16 >= mainHw34 ? { ref: '16', hw: mainHw16 } : { ref: '34', hw: mainHw34 };

  const crossHw09 = headwind(90);
  const crossHw27 = headwind(270);
  const cross = crossHw09 >= crossHw27 ? { ref: '09', hw: crossHw09 } : { ref: '27', hw: crossHw27 };

  const primaryFirst = main.hw + 3 >= cross.hw;
  const first = primaryFirst ? main : cross;
  const second = primaryFirst ? cross : main;
  return second.hw >= 5 ? [first.ref, second.ref] : [first.ref];
}

/** Check whether a callsign looks like a scheduled/airline flight rather than a VH- registration. */
export function isFlightCallsign(flight) {
  const cs = String(flight ?? '').trim().toUpperCase();
  if (cs.length < 3 || cs.length > 9) return false;
  if (cs.startsWith('VH')) return false;
  return /^[A-Z0-9]{2,4}\d[A-Z0-9]*$/.test(cs);
}

/** Estimate minutes to target when an airborne aircraft is closing within 25 nm. */
export function estimateEtaMin(d, target = YMML) {
  if (d.ground || d.alt === 0 || typeof d.gs !== 'number' || d.gs < 40) return null;
  const dist = distanceNm(d, target);
  if (dist == null || dist > 25) return null;
  const course = Number.isFinite(d.track) ? d.track : d.heading;
  if (!Number.isFinite(course)) return null;
  const toTarget = bearingDeg(d, target);
  const delta = Math.abs((((toTarget - course + 540) % 360) - 180));
  if (delta > 45) return null;
  return Math.max(1, Math.round((dist / d.gs) * 60));
}

/** Format a normalized weather payload into compact HUD readout strings. */
export function formatMetarSummary(w) {
  if (!w) return null;
  const temp = typeof w.tempC === 'number' && Number.isFinite(w.tempC) ? `${Math.round(w.tempC)}°C` : '';
  let wind = '';
  if (w.windKt === 0) {
    wind = 'Calm';
  } else if (w.windDir === 'VRB' && typeof w.windKt === 'number') {
    wind = `VRB ${Math.round(w.windKt)} kt`;
  } else if (typeof w.windDir === 'number' && typeof w.windKt === 'number') {
    const dir = String(Math.round(w.windDir)).padStart(3, '0');
    const gust = typeof w.gustKt === 'number' && w.gustKt > w.windKt ? `G${Math.round(w.gustKt)}` : '';
    wind = `${dir}° ${Math.round(w.windKt)}${gust} kt`;
  }
  const qnh = typeof w.qnh === 'number' && Number.isFinite(w.qnh) ? `QNH ${Math.round(w.qnh)}` : '';
  const active = inferActiveRunways(w.windDir, w.windKt);
  const runways = active.length ? `RWY ${active.join('/')}` : '';
  const fltCat = w.flightCategory ? String(w.flightCategory).toUpperCase() : '';
  return { temp, wind, qnh, runways, fltCat, active };
}
