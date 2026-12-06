const CLOUD_COVER = new Set(['FEW', 'SCT', 'BKN', 'OVC']);
const CLEAR_SKY = new Set(['CLR', 'SKC', 'NSC', 'NCD']);
const PRECIPITATION_KINDS = {
  DZ: 'rain', RA: 'rain', SN: 'snow', SG: 'snow',
  IC: 'ice', PL: 'ice', GR: 'ice', GS: 'ice', UP: 'unknown',
};
const WEATHER_GROUP = /^([+-]|VC)?(MI|PR|BC|DR|BL|SH|TS|FZ)?((?:DZ|RA|SN|SG|IC|PL|GR|GS|UP|BR|FG|FU|VA|DU|SA|HZ|PY|PO|SQ|FC|SS|DS)*)$/;
const INTENSITY_RANK = { light: 1, moderate: 2, heavy: 3 };
const REPORT_END = /^(?:RMK|NOSIG|BECMG|TEMPO|INTER|FM\d{4}|PROB\d{2})$/;

function number(value) {
  return Number.isFinite(value) ? value : null;
}

function utcTimestamp(value) {
  // AWC supplies some date-time strings without a zone. They are UTC.
  const utc = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}:\d{2}(?:\.\d+)?$/.test(value)
    ? `${value.replace(' ', 'T')}Z`
    : value;
  const date = new Date(typeof utc === 'number' ? utc * 1000 : Date.parse(utc));
  return Number.isFinite(date.getTime()) ? date.toISOString() : null;
}

function bodyTokens(raw, icao) {
  const tokens = raw.trim().replace(/=$/, '').split(/\s+/);
  const station = tokens.indexOf(icao);
  return station >= 0 && /^\d{6}Z$/.test(tokens[station + 1]) ? tokens.slice(station + 2) : [];
}

function before(tokens, end) {
  const index = tokens.findIndex((token) => end.test(token));
  return index === -1 ? tokens : tokens.slice(0, index);
}

function statuteMilesVisibility(value, whole = 0) {
  const match = /^(M|P)?(\d+(?:\.\d+)?)(?:\/(\d+))?(\+)?$/.exec(value);
  if (!match || match[3] === '0') return null;
  const [, prefix, amount, divisor, plus] = match;
  const metres = Math.round((whole + Number(amount) / (Number(divisor) || 1)) * 1609.344);
  const qualifier = prefix === 'M' ? 'less-than' : prefix === 'P' || plus ? 'at-least' : 'exact';
  return { metres, qualifier };
}

function visibilityOf(value, tokens, cavok) {
  if (cavok) return { metres: 10_000, qualifier: 'at-least' };
  // Preserve the exact metric reading from the report. The decoded feed rounds
  // Australian readings into statute miles and collapses 9999 into "6+".
  for (const [index, token] of tokens.entries()) {
    if (/^\d{4}(?:NDV)?$/.test(token)) {
      const metres = Number(token.slice(0, 4));
      if (metres === 9999) return { metres: 10_000, qualifier: 'at-least' };
      if (metres === 0) return { metres: 50, qualifier: 'less-than' };
      return { metres, qualifier: 'exact' };
    }
    if (token.endsWith('SM')) {
      const whole = token.includes('/') && /^\d{1,2}$/.test(tokens[index - 1]) ? Number(tokens[index - 1]) : 0;
      const miles = statuteMilesVisibility(token.slice(0, -2), whole);
      if (miles) return miles;
    }
  }
  // The JSON field visib is in statute miles.
  return statuteMilesVisibility(String(value));
}

function cloudLayers(decoded, tokens) {
  const raw = tokens.flatMap((token) => {
    const layer = /^(FEW|SCT|BKN|OVC|VV)(\d{3}|\/\/\/)(?:CB|TCU|\/\/\/)?$/.exec(token);
    if (layer) return [{ cover: layer[1], baseFt: layer[2] === '///' ? null : Number(layer[2]) * 100 }];
    return CLEAR_SKY.has(token) ? [{ cover: token, baseFt: null }] : [];
  });
  if (raw.length) return raw;
  return (Array.isArray(decoded.clouds) ? decoded.clouds : []).flatMap((layer) => {
    const cover = layer?.cover === 'OVX' ? 'VV' : layer?.cover;
    if (CLEAR_SKY.has(cover)) return [{ cover, baseFt: null }];
    if (!CLOUD_COVER.has(cover) && cover !== 'VV') return [];
    const base = layer.base ?? (cover === 'VV' ? decoded.vertVis : null);
    return [{ cover, baseFt: base >= 0 ? number(base) : null }];
  });
}

function weatherGroup(token) {
  if (token === 'NSW') return { token };
  const match = WEATHER_GROUP.exec(token);
  if (!match) return null;
  const [, qualifier, descriptor, phenomena] = match;
  return phenomena || descriptor === 'TS' || descriptor === 'SH'
    ? { token, qualifier, descriptor, phenomena }
    : null;
}

function presentWeatherOf(decoded, tokens, cavok) {
  const unknown = { state: 'unknown', kind: null, intensity: null, thunder: false };
  const none = { ...unknown, state: 'none' };
  if (cavok) return { presentWeather: null, precipitation: none };
  // The Australian automatic report uses // when present weather is unavailable.
  if (tokens.includes('//')) return { presentWeather: null, precipitation: unknown };
  const groups = [...new Set([...tokens, ...String(decoded.wxString ?? '').trim().split(/\s+/)])]
    .map(weatherGroup)
    .filter(Boolean);
  if (!groups.length) return { presentWeather: null, precipitation: unknown };
  const presentWeather = groups.map(({ token }) => token).join(' ');
  if (groups.some(({ token }) => token === 'NSW')) return { presentWeather, precipitation: none };

  const stationGroups = groups.filter(({ qualifier }) => qualifier !== 'VC');
  const thunder = stationGroups.some(({ descriptor }) => descriptor === 'TS');
  let precipitation = { ...none, thunder };
  for (const { qualifier, descriptor, phenomena } of stationGroups) {
    // Drifting or blowing snow is lifted from the ground.
    if (descriptor === 'DR' || descriptor === 'BL') continue;
    const kind = phenomena?.match(/../g)?.map((code) => PRECIPITATION_KINDS[code]).find(Boolean);
    if (!kind) continue;
    const intensity = qualifier === '+' ? 'heavy' : qualifier === '-' ? 'light' : 'moderate';
    if (!precipitation.kind || (precipitation.kind === 'unknown' && kind !== 'unknown')
      || (kind !== 'unknown' && INTENSITY_RANK[intensity] > INTENSITY_RANK[precipitation.intensity])) {
      precipitation = { state: 'reported', kind, intensity, thunder };
    }
  }
  return { presentWeather, precipitation };
}

function conditions(decoded, tokens) {
  const cavok = tokens.includes('CAVOK') || decoded.clouds?.some?.((layer) => layer?.cover === 'CAVOK') === true;
  const clouds = cavok ? [] : cloudLayers(decoded, tokens);
  const bases = clouds.filter(({ cover, baseFt }) => CLOUD_COVER.has(cover) && baseFt !== null).map(({ baseFt }) => baseFt);
  return {
    windDir: decoded.wdir === 'VRB' ? 'VRB' : number(decoded.wdir),
    windKt: number(decoded.wspd),
    gustKt: number(decoded.wgst),
    visibility: visibilityOf(decoded.visib, tokens, cavok),
    clouds,
    cloudBaseFt: bases.length ? Math.min(...bases) : null,
    cavok,
    ...presentWeatherOf(decoded, tokens, cavok),
  };
}

export function normalizeMetar(entry, icao = 'YMML') {
  const raw = typeof entry.rawOb === 'string' ? entry.rawOb : '';
  const tokens = before(bodyTokens(raw, icao), REPORT_END);
  return {
    icao,
    raw,
    observedAt: utcTimestamp(entry.obsTime) ?? utcTimestamp(entry.reportTime),
    tempC: number(entry.temp),
    qnh: Number.isFinite(entry.altim) ? Math.round(entry.altim) : null,
    flightCategory: entry.fltCat ?? '',
    ...conditions(entry, tokens),
    generated: Date.now(),
  };
}

function forecastGroups(tokens) {
  const groups = [{ change: 'INITIAL', probability: null, tokens: [] }];
  for (const token of tokens) {
    if (/^(?:FM\d{6}|BECMG|TEMPO|INTER|PROB\d{2})$/.test(token)) {
      const change = token.replace(/\d+$/, '');
      const previous = groups.at(-1);
      if (previous.change === 'PROB' && !previous.tokens.length && (change === 'TEMPO' || change === 'INTER')) continue;
      groups.push({ change, probability: change === 'PROB' ? Number(token.slice(4)) : null, tokens: [] });
    } else {
      groups.at(-1).tokens.push(token);
    }
  }
  return groups;
}

export function normalizeTaf(entry, icao = 'YMML') {
  const raw = typeof entry.rawTAF === 'string' ? entry.rawTAF : '';
  const tokens = before(bodyTokens(raw, icao), /^RMK$/);
  const rawGroups = forecastGroups(tokens);
  const decodedGroups = Array.isArray(entry.fcsts) ? entry.fcsts : [];
  // Pair the textual groups when they line up with the decoder. Otherwise use
  // each decoded group on its own to avoid attributing a distant group to it.
  const rawGroupsMatch = decodedGroups.length === rawGroups.length && decodedGroups.every((group, i) => {
    const change = group.fcstChange ?? 'INITIAL';
    return change.replace(/\d+$/, '') === rawGroups[i].change || (group.probability && rawGroups[i].change === 'PROB');
  });
  const periods = tokens.includes('CNL') || tokens.includes('NIL') ? [] : decodedGroups.flatMap((group, i) => {
    const from = utcTimestamp(group.timeFrom);
    const to = utcTimestamp(group.timeTo);
    if (!from || !to || from >= to) return [];
    const decodedChange = group.fcstChange ?? 'INITIAL';
    const rawGroup = rawGroupsMatch ? rawGroups[i] : null;
    return [{
      from,
      to,
      transitionTo: utcTimestamp(group.timeBec),
      change: rawGroup?.change ?? decodedChange,
      probability: number(group.probability) ?? rawGroup?.probability ?? null,
      ...conditions(group, rawGroup?.tokens ?? []),
    }];
  });
  return {
    icao,
    raw,
    issuedAt: utcTimestamp(entry.issueTime),
    validFrom: utcTimestamp(entry.validTimeFrom),
    validTo: utcTimestamp(entry.validTimeTo),
    periods,
    generated: Date.now(),
  };
}

export const AIRPORT_WEATHER_PRODUCTS = new Map([
  ['/api/weather', { name: 'metar', normalize: normalizeMetar }],
  ['/api/forecast', { name: 'taf', normalize: normalizeTaf }],
]);

export async function fetchAirportWeather(icao, product, fetchImpl, options) {
  const response = await fetchImpl(`https://aviationweather.gov/api/data/${product.name}?ids=${icao}&format=json`, options);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const entries = response.status === 204 ? [] : await response.json();
  const report = Array.isArray(entries) ? entries.find((entry) => entry && (!entry.icaoId || entry.icaoId === icao)) : null;
  if (!report) throw new Error(`empty ${product.name.toUpperCase()} response`);
  return product.normalize(report, icao);
}
