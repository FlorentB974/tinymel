const clearCodes = new Set(['CLR', 'SKC', 'NSC', 'NCD']);
const cloudCodes = new Set(['FEW', 'SCT', 'BKN', 'OVC', 'VV', ...clearCodes]);
const phenomena = {
  BR: 'Mist', DS: 'Duststorm', DU: 'Dust', DZ: 'Drizzle', FC: 'Funnel cloud',
  FG: 'Fog', FU: 'Smoke', GR: 'Hail', GS: 'Small hail or snow pellets', HZ: 'Haze',
  IC: 'Ice crystals', PL: 'Ice pellets', PO: 'Dust devil', RA: 'Rain', SA: 'Sand',
  SG: 'Snow grains', SN: 'Snow', SQ: 'Squall', SS: 'Sandstorm', UP: 'Unidentified precipitation',
  VA: 'Volcanic ash',
};
const descriptors = {
  BC: 'Patches of', BL: 'Blowing', DR: 'Drifting', FZ: 'Freezing',
  MI: 'Shallow', PR: 'Partial', SH: 'Showers', TS: 'Thunderstorm',
};
const intensityCodes = new Set(['DS', 'DZ', 'FC', 'GR', 'GS', 'PL', 'RA', 'SG', 'SN', 'SS', 'UP']);

function number(value) {
  return Number.isFinite(value) ? value : null;
}

function instant(value) {
  if (typeof value !== 'string') return null;
  const match = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?)(Z|[+-]\d{2}:\d{2})?$/.exec(value);
  if (!match) return null;
  const date = new Date(`${match[1]}T${match[2]}${match[3] ?? 'Z'}`);
  return Number.isFinite(date.getTime()) ? date.toISOString() : null;
}

function code(value) {
  return typeof value === 'string' && /^[+-]?[A-Z0-9]{1,12}$/.test(value) ? value : null;
}

function windConditions(decoded, tokens) {
  const speeds = /^(\d{3}|VRB|\/\/\/)(\d{2,3}|\/\/)(?:G(\d{2,3}))?(KT|MPS|KMH)$/;
  const rawWind = tokens.map((token) => speeds.exec(token)).find(Boolean);
  if (rawWind) {
    const [, direction, speed, gust, unit] = rawWind;
    const multiplier = { KT: 1, MPS: 1.94384, KMH: 1 / 1.852 }[unit];
    const knots = (value) => value && value !== '//' ? Math.round(Number(value) * multiplier) : null;
    return {
      degrees: /^\d{3}$/.test(direction) && Number(direction) <= 360 ? Number(direction) : null,
      variable: direction === 'VRB',
      speedKt: knots(speed),
      gustKt: knots(gust),
    };
  }
  if (!decoded) return;
  const variable = /^(VRB|variable)$/i.test(decoded.direction ?? decoded.degrees);
  const degrees = !variable && Number.isInteger(decoded.degrees) && decoded.degrees >= 0 && decoded.degrees <= 360
    ? decoded.degrees : null;
  const speedKt = number(decoded.speed?.kts);
  const gustKt = number(decoded.gust?.kts);
  if (variable || degrees !== null || speedKt !== null || gustKt !== null) return { degrees, variable, speedKt, gustKt };
}

function cloudConditions(decoded, tokens) {
  const clouds = [];
  for (const token of tokens) {
    const layer = /^(FEW|SCT|BKN|OVC|VV)(\d{3}|\/\/\/)(?:CB|TCU)?$/.exec(token);
    if (layer) clouds.push({ code: layer[1], baseFt: layer[2] === '///' ? null : Number(layer[2]) * 100 });
    if (clearCodes.has(token)) clouds.push({ code: token, baseFt: null });
  }

  const fromRaw = clouds.length > 0;
  if (Array.isArray(decoded)) {
    for (const layer of decoded) {
      const layerCode = code(layer?.code);
      if (layerCode && (!fromRaw || !cloudCodes.has(layerCode))) {
        clouds.push({ code: layerCode, baseFt: clearCodes.has(layerCode) ? null : number(layer.feet) });
      }
    }
  }
  if (clouds.length) return clouds;
}

function weatherCondition(conditionCode, text) {
  if (conditionCode === 'NSW') return { code: conditionCode, intensity: null, description: 'No significant weather' };
  const parts = /^(\+|-|VC)?(.*)$/.exec(conditionCode);
  const modifier = parts[1];
  const terms = parts[2].match(/.{2}/g) ?? [];
  const descriptor = Object.hasOwn(descriptors, terms[0]) ? descriptors[terms.shift()] : null;
  const known = terms.every((term) => Object.hasOwn(phenomena, term));
  const complete = parts[2].length % 2 === 0;
  const words = known && complete ? terms.map((term) => phenomena[term].toLowerCase()) : [];
  const hasIntensity = modifier === '+' || modifier === '-' || terms.some((term) => intensityCodes.has(term));
  const intensities = { '+': 'heavy', '-': 'light', VC: null };
  const intensity = Object.hasOwn(intensities, modifier) ? intensities[modifier] : hasIntensity ? 'moderate' : null;
  let description = null;
  if (known && complete) {
    if (descriptor === 'Showers' && words.length) description = `${words.join(' and ')} showers`;
    else if (descriptor === 'Thunderstorm' && words.length) description = `Thunderstorm with ${words.join(' and ')}`;
    else description = [descriptor, words.join(' and ')].filter(Boolean).join(' ') || null;
    if (description && modifier === 'VC') description += ' in the vicinity';
    if (description) description = description[0].toUpperCase() + description.slice(1);
  }
  return { code: conditionCode, intensity, description: typeof text === 'string' && text.trim() ? text : description };
}

function weatherConditions(decoded, tokens) {
  const entries = new Map();
  if (Array.isArray(decoded)) {
    for (const item of decoded) {
      const conditionCode = code(item?.code);
      if (conditionCode) entries.set(conditionCode, weatherCondition(conditionCode, item.text));
    }
  }
  const reported = [];
  for (const token of tokens) {
    if (!/^([+-]|VC)?[A-Z]{2,8}$/.test(token)) continue;
    const decoded = entries.get(token);
    const condition = decoded ?? weatherCondition(token);
    if (decoded || condition.description) reported.push(condition);
    entries.delete(token);
  }
  const weather = [...reported, ...entries.values()];
  if (weather.some((condition) => condition.code === 'NSW')) return [weatherCondition('NSW')];
  if (weather.length) return weather;
}

function visibilityConditions(decoded, tokens) {
  for (const [index, token] of tokens.entries()) {
    if (/^\d{4}(?:NDV)?$/.test(token)) {
      const distance = Number(token.slice(0, 4));
      if (distance === 9999) return { metres: 10000, qualifier: 'at-least' };
      if (distance === 0) return { metres: 50, qualifier: 'less-than' };
      return { metres: distance, qualifier: 'exact' };
    }
    const miles = /^(M|P)?(\d+)(?:\/(\d+))?SM$/.exec(token);
    if (miles && miles[3] !== '0') {
      const fraction = miles[3] ? Number(miles[2]) / Number(miles[3]) : Number(miles[2]);
      const whole = miles[3] && /^\d{1,2}$/.test(tokens[index - 1]) ? Number(tokens[index - 1]) : 0;
      const qualifier = miles[1] === 'M' ? 'less-than' : miles[1] === 'P' ? 'at-least' : 'exact';
      return { metres: Math.round((fraction + whole) * 1609.344), qualifier };
    }
  }
  const metres = number(decoded?.meters);
  if (metres === null || metres < 0) return;
  if (metres === 9999) return { metres: 10000, qualifier: 'at-least' };
  const text = decoded.text ?? '';
  const qualifier = /less than|^</i.test(text) ? 'less-than' : /greater than|more than|^>/i.test(text) ? 'at-least' : 'exact';
  return { metres, qualifier };
}

function conditions(decoded, tokens) {
  const result = {};
  const wind = windConditions(decoded.wind, tokens);
  if (wind) result.wind = wind;
  if (tokens.includes('CAVOK')) {
    result.cavok = true;
    result.visibility = { metres: 10000, qualifier: 'at-least' };
    result.weather = [];
  } else {
    const clouds = cloudConditions(decoded.clouds, tokens);
    const visibility = visibilityConditions(decoded.visibility, tokens);
    const weather = weatherConditions(decoded.conditions, tokens);
    if (clouds) result.clouds = clouds;
    if (visibility) result.visibility = visibility;
    if (weather) result.weather = weather;
  }
  const temperature = tokens.map((token) => /^(M?\d{2})\/(?:M?\d{2}|\/\/)?$/.exec(token)).find(Boolean);
  const temperatureC = temperature ? Number(temperature[1].replace('M', '-')) : number(decoded.temperature?.celsius);
  if (temperatureC !== null) result.temperatureC = temperatureC;
  const qnh = tokens.find((token) => /^Q\d{4}$/.test(token));
  const qnhHpa = qnh ? Number(qnh.slice(1)) : number(decoded.pressure?.mb);
  if (qnhHpa !== null) result.qnhHpa = qnhHpa;
  return result;
}

function tokensOf(raw) {
  return raw.trim().replace(/\s*=$/, '').split(/\s+/);
}

function reportTokens(raw, icao, types) {
  const tokens = tokensOf(raw);
  const station = tokens.indexOf(icao);
  if (station < 0 || station > 2 || (station > 0 && !types.includes(tokens[0]))) return null;
  const afterStation = tokens[station + 1];
  if (!/^\d{6}Z$/.test(afterStation)) {
    return types.includes('TAF') && /^(?:CNL|NIL)$/.test(afterStation) ? [afterStation] : null;
  }
  const start = station + 2;
  const remarks = tokens.indexOf('RMK', start);
  return remarks < 0 ? tokens.slice(start) : tokens.slice(start, remarks);
}

export function normalizeObservation(entry, maxAge) {
  const raw = entry.raw_text;
  const observedAt = instant(entry.observed);
  if (typeof raw !== 'string' || !raw.trim() || !observedAt) return null;
  const tokens = reportTokens(raw, entry.icao, ['METAR', 'SPECI']);
  if (!tokens || tokens.includes('NIL')) return null;
  const trend = tokens.findIndex((token) => /^(?:NOSIG|BECMG|TEMPO|INTER|FM\d{4})$/.test(token));
  return {
    type: /^SPECI\b/.test(raw.trim()) || entry.report?.type === 'SPECI' ? 'SPECI' : 'METAR',
    observedAt,
    visualUntil: new Date(Date.parse(observedAt) + maxAge).toISOString(),
    raw,
    conditions: conditions(entry, trend < 0 ? tokens : tokens.slice(0, trend)),
  };
}

// Aviation group times omit the month and year. Resolve relative to the
// report's UTC period, including month ends and the 24:00 end-of-day notation.
function groupInstant(token, anchor) {
  const match = /^(\d{2})(\d{2})(\d{2})?$/.exec(token);
  if (!match || !anchor) return null;
  const [, dayText, hourText, minuteText = '0'] = match;
  const [day, hour, minute] = [dayText, hourText, minuteText].map(Number);
  if (day < 1 || day > 31 || hour > 24 || minute > 59 || (hour === 24 && minute)) return null;
  const reference = new Date(anchor);
  const candidates = [];
  for (const offset of [-1, 0, 1]) {
    const month = new Date(Date.UTC(reference.getUTCFullYear(), reference.getUTCMonth() + offset, 1));
    month.setUTCDate(day);
    if (month.getUTCDate() === day) {
      month.setUTCHours(hour, minute);
      candidates.push(month);
    }
  }
  candidates.sort((a, b) => Math.abs(a - reference) - Math.abs(b - reference));
  return candidates[0]?.toISOString() ?? null;
}

function groupPeriod(token, anchor) {
  const match = /^(\d{4})\/(\d{4})$/.exec(token);
  if (!match) return {};
  const from = groupInstant(match[1], anchor);
  const to = groupInstant(match[2], from);
  return { from, to: to > from ? to : null };
}

function splitForecast(tokens) {
  const sections = [];
  let section = { code: 'INITIAL', tokens: [] };
  for (let index = 0; index < tokens.length; index++) {
    const token = tokens[index];
    let code;
    if (/^FM\d{6}$/.test(token)) code = 'FM';
    else if (/^(?:BECMG|TEMPO|INTER|PROB\d{2})$/.test(token)) code = token;
    if (code) {
      if (section.tokens.length) sections.push(section);
      section = { code, tokens: [token] };
      if (code.startsWith('PROB') && /^(?:TEMPO|INTER)$/.test(tokens[index + 1])) {
        section.tokens.push(tokens[++index]);
        section.code += ` ${tokens[index]}`;
      }
    } else {
      section.tokens.push(token);
    }
  }
  if (section.tokens.length) sections.push(section);
  return sections;
}

function forecastGroups(entry, tokens, { issuedAt, validFrom, validTo }) {
  const decodedSections = new Map();
  if (Array.isArray(entry.forecast)) {
    for (const group of entry.forecast) {
      if (typeof group?.section === 'string') decodedSections.set(tokensOf(group.section).join(' '), group);
    }
  }

  const sections = splitForecast(tokens);
  const anchor = validFrom ?? issuedAt;
  const groups = sections.map((section, index) => {
    const id = `${issuedAt}/${index + 1}`;
    const { code, tokens } = section;
    const raw = tokens.join(' ');
    const decoded = decodedSections.get(raw) ?? {};
    decodedSections.delete(raw);
    if (code === 'INITIAL') {
      const body = /^\d{4}\/\d{4}$/.test(tokens[0]) ? tokens.slice(1) : tokens;
      return { id, kind: 'prevailing', code, from: validFrom, to: validTo, raw, conditions: conditions(decoded, body) };
    }
    if (code === 'FM') {
      const from = groupInstant(tokens[0].slice(2), anchor) ?? instant(decoded.change?.period?.from);
      return { id, kind: 'prevailing', code, from, to: validTo, raw, conditions: conditions(decoded, tokens.slice(1)) };
    }
    const indexOfPeriod = code.includes(' ') ? 2 : 1;
    const period = groupPeriod(tokens[indexOfPeriod], anchor);
    const from = period.from ?? instant(decoded.change?.period?.from);
    const to = period.to ?? instant(decoded.change?.period?.to);
    const kind = code === 'BECMG' ? 'transition' : 'variation';
    return { id, kind, code, from, to, raw, conditions: conditions(decoded, tokens.slice(indexOfPeriod + 1)) };
  });

  const body = ` ${tokens.join(' ')} `;
  for (const [raw, decoded] of decodedSections) {
    const code = decoded.change?.code;
    if (!raw || typeof code !== 'string' || !body.includes(` ${raw} `)) continue;
    if (/^(?:INITIAL|FM|BECMG|TEMPO|INTER|PROB\d{2})\b/.test(code)) continue;
    groups.push({
      id: `${issuedAt}/${groups.length + 1}`,
      kind: 'unknown',
      code,
      from: instant(decoded.change?.period?.from),
      to: instant(decoded.change?.period?.to),
      raw,
      conditions: conditions(decoded, []),
    });
  }

  const byStart = (a, b) => (a.from ?? '9999').localeCompare(b.from ?? '9999');
  const controlling = groups
    .filter((group) => group.kind !== 'variation' && group.kind !== 'unknown' && group.from
      && validFrom && validTo && group.from >= validFrom && group.from < validTo)
    .sort(byStart);
  for (const [index, group] of controlling.entries()) {
    const end = controlling[index + 1]?.from ?? validTo;
    if (group.kind === 'prevailing') group.to = end;
    // Australian BECMG includes the new prevailing conditions. They take
    // effect at an unspecified point in the window, so preview starts after it.
    if (group.kind === 'transition' && group.to > group.from && group.to < end) {
      groups.push({ ...group, id: `${group.id}/after`, kind: 'prevailing', from: group.to, to: end });
    }
  }
  return groups.sort(byStart);
}

export function normalizeForecast(entry) {
  const raw = entry.raw_text;
  const issuedAt = instant(entry.issued);
  if (typeof raw !== 'string' || !raw.trim() || !issuedAt) return null;
  const tokens = reportTokens(raw, entry.icao, ['TAF']);
  if (!tokens) return null;
  const period = groupPeriod(tokens[0], issuedAt);
  const validFrom = period.from ?? instant(entry.period?.from);
  const end = period.to ?? instant(entry.period?.to);
  const validTo = end > validFrom ? end : null;
  const disposition = tokens.includes('CNL') ? 'cancelled' : tokens.includes('NIL') ? 'nil' : 'active';
  const times = { issuedAt, validFrom, validTo };
  const groups = disposition === 'active' ? forecastGroups(entry, tokens, times) : [];
  return { ...times, raw, disposition, groups };
}
