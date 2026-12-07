export const YMML = { lat: -37.6733, lon: 144.8433 };

const EARTH_RADIUS_NM = 3440.065;
const RAD = Math.PI / 180;
const weatherNumber = new Intl.NumberFormat('en-AU', { maximumFractionDigits: 1 });
const melbourneDate = new Intl.DateTimeFormat('en-AU', {
  day: 'numeric', month: 'short', timeZone: 'Australia/Melbourne',
});
const melbourneWeatherClock = new Intl.DateTimeFormat('en-AU', {
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Australia/Melbourne', timeZoneName: 'short',
});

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

function formatWind(w) {
  if (!Number.isFinite(w.windKt)) return '';
  if (w.windKt === 0) return 'Calm';
  const dir = w.windDir === 'VRB' ? 'VRB' : Number.isFinite(w.windDir)
    ? `${String(Math.round(w.windDir)).padStart(3, '0')}°` : '';
  const gust = Number.isFinite(w.gustKt) && w.gustKt > w.windKt ? `G${Math.round(w.gustKt)}` : '';
  return [dir, `${Math.round(w.windKt)}${gust} kt`].filter(Boolean).join(' ');
}

function formatVisibility(visibility) {
  const metres = visibility?.metres;
  if (!Number.isFinite(metres)) return '';
  const distance = metres >= 1000 ? `${weatherNumber.format(metres / 1000)} km` : `${weatherNumber.format(metres)} m`;
  if (visibility.qualifier === 'at-least') return `${distance}+`;
  if (visibility.qualifier === 'less-than') return `<${distance}`;
  return distance;
}

function formatCloudBase(w) {
  if (Number.isFinite(w.cloudBaseFt)) return `${weatherNumber.format(w.cloudBaseFt)} ft AGL`;
  if (w.cavok) return 'No low cloud';
  if (w.clouds?.some(({ cover }) => cover === 'VV')) return 'Sky obscured';
  if (w.clouds?.some(({ cover }) => ['SKC', 'CLR', 'NSC', 'NCD'].includes(cover))) return 'None reported';
  return '';
}

function formatPrecipitation(w) {
  const { state, kind, intensity } = w.precipitation ?? {};
  if (state === 'none') return 'None reported';
  if (state !== 'reported') return '';
  const code = w.presentWeather ?? '';
  const names = {
    rain: /FZRA/.test(code) ? 'freezing rain' : /DZ/.test(code) && !/RA/.test(code) ? 'drizzle' : 'rain',
    snow: 'snow',
    ice: /GR|GS/.test(code) ? 'hail' : 'ice pellets',
  };
  const name = names[kind];
  if (!name) return 'Reported';
  const label = intensity === 'light' || intensity === 'heavy' ? `${intensity} ${name}` : name;
  return label[0].toUpperCase() + label.slice(1);
}

/** Format a normalized weather payload into compact HUD readout strings. */
export function formatMetarSummary(w) {
  if (!w) return null;
  const temp = typeof w.tempC === 'number' && Number.isFinite(w.tempC) ? `${Math.round(w.tempC)}°C` : '';
  const qnh = typeof w.qnh === 'number' && Number.isFinite(w.qnh) ? `QNH ${Math.round(w.qnh)}` : '';
  const active = Number.isFinite(w.windKt) ? inferActiveRunways(w.windDir, w.windKt) : [];
  const runways = active.length ? `RWY ${active.join('/')}` : '';
  const fltCat = w.flightCategory ? String(w.flightCategory).toUpperCase() : '';
  return {
    temp, wind: formatWind(w), qnh, runways, fltCat, active,
    visibility: formatVisibility(w.visibility) || 'Unknown',
    cloudBase: formatCloudBase(w) || 'Unknown',
    precipitation: formatPrecipitation(w) || 'Unknown',
  };
}

export function formatAirportWeatherTime(value, now = Date.now()) {
  const time = Date.parse(value);
  if (!Number.isFinite(time)) return '';
  const date = melbourneDate.format(time);
  const clock = melbourneWeatherClock.format(time);
  return date === melbourneDate.format(now) ? clock : `${date} ${clock}`;
}

function isConditional(period) {
  return Number.isFinite(period.probability) || /PROB|TEMPO|INTER/.test(period.change);
}

/** Show the next forecast change, or the prevailing forecast if no change remains. */
export function formatTafSummary(forecast, now = Date.now()) {
  const validTo = Date.parse(forecast?.validTo);
  if (!(validTo > now) || !Array.isArray(forecast.periods)) return null;
  const validFrom = Date.parse(forecast.validFrom);
  const periods = forecast.periods.map((period) => ({
    ...period,
    start: Math.max(Date.parse(period.from), Number.isFinite(validFrom) ? validFrom : -Infinity),
    end: Math.min(Date.parse(period.to), validTo),
  })).filter(({ start, end }) => start < end && end > now);
  const upcoming = periods.filter(({ start }) => start > now)
    .sort((a, b) => a.start - b.start || Number(isConditional(a)) - Number(isConditional(b)));
  const ongoing = periods.filter(({ start }) => start <= now).sort((a, b) => b.start - a.start);
  const period = upcoming[0] ?? ongoing.find((item) => !isConditional(item)) ?? ongoing[0];
  if (!period) return null;

  const startsLater = period.start > now;
  const transitionTo = Date.parse(period.transitionTo);
  let time = startsLater ? period.start : period.end;
  let when = startsLater ? 'From' : 'Until';
  if (Number.isFinite(period.probability)) when = `${period.probability}% chance ${when.toLowerCase()}`;
  else if (isConditional(period)) when = `Temporary ${when.toLowerCase()}`;
  else if (period.change === 'BECMG' && transitionTo > now && transitionTo <= period.end) {
    when = 'Becoming by';
    time = transitionTo;
  } else if (period.change === 'BECMG' && startsLater) when = 'Becoming from';

  const visibility = formatVisibility(period.visibility);
  const cloud = formatCloudBase(period);
  const precipitation = formatPrecipitation(period);
  const conditions = [
    period.precipitation?.thunder && 'Thunderstorms',
    precipitation && (period.precipitation?.state === 'none' ? 'No precipitation forecast' : precipitation),
    visibility && `${visibility} visibility`,
    cloud && (Number.isFinite(period.cloudBaseFt) ? `Cloud base ${cloud}` : cloud),
  ].filter(Boolean).join(' · ');
  return { timing: `${when} ${formatAirportWeatherTime(new Date(time).toISOString(), now)}`, conditions: conditions || formatWind(period) };
}
