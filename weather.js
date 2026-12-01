import { normalizeForecast, normalizeObservation } from './weather-report.js';

const minute = 60_000;
const day = 24 * 60 * minute;

function duration(value, fallback, min, max) {
  const ms = Number(value);
  return Number.isSafeInteger(ms) && ms >= min && ms <= max ? ms : fallback;
}

function unavailable(reason) {
  return { status: 'unavailable', fetchedAt: null, reason, report: null };
}

function retryDelay(header, now) {
  if (!header) return 0;
  const delay = /^\d+$/.test(header) ? Number(header) * 1000 : Date.parse(header) - now;
  return Number.isNaN(delay) ? 0 : Math.max(0, Math.min(delay, day));
}

function createProduct({ icao, kind, key, fetchWeather, now, timeout, ttl, normalize, ageReason }) {
  let report = null;
  let fetchedAt = null;
  let nextFetch = -Infinity;
  let failure = null;
  let inflight;

  async function refresh() {
    let delay = ttl;
    failure = 'upstream';
    try {
      const response = await fetchWeather(`https://api.checkwx.com/v2/${kind}/${icao}/decoded`, {
        headers: { Accept: 'application/json', 'X-API-Key': key },
        redirect: 'error',
        signal: AbortSignal.timeout(timeout),
      });
      if (!response.ok) {
        if (response.status === 429) {
          failure = 'rate-limited';
          delay = Math.max(delay, retryDelay(response.headers.get('Retry-After'), now()));
        }
        await response.body?.cancel();
        return;
      }
      const body = await response.json();
      if (!Array.isArray(body?.data)) return;
      if (!body.data.length) {
        failure = 'no-report';
        return;
      }
      const entry = body.data.find((item) => item?.icao === icao);
      const nextReport = entry && normalize(entry);
      if (nextReport) {
        report = nextReport;
        fetchedAt = new Date(now()).toISOString();
        failure = null;
      }
    } catch {
      // Upstream errors and diagnostic payloads stay outside the public API.
    } finally {
      nextFetch = now() + delay;
    }
  }

  return async () => {
    if (now() >= nextFetch) {
      inflight ??= refresh().finally(() => { inflight = null; });
      await inflight;
    }
    if (!report) return unavailable(failure);
    const reason = failure ?? ageReason(report, now());
    return { status: reason ? 'stale' : 'current', fetchedAt, reason, report };
  };
}

export function createWeatherService({ icao, env, fetchWeather, now }) {
  const key = env.CHECKWX_API_KEY?.trim();
  if (!key) {
    return async () => ({
      icao,
      source: 'CheckWX',
      observation: unavailable('unconfigured'),
      forecast: unavailable('unconfigured'),
    });
  }

  const timeout = duration(env.CHECKWX_TIMEOUT_MS, 5000, 1, minute);
  const maxObservationAge = duration(env.WEATHER_OBSERVATION_MAX_AGE_MS, 90 * minute, 1, day);
  const dependencies = { icao, key, fetchWeather, now, timeout };
  const getObservation = createProduct({
    ...dependencies,
    kind: 'metar',
    ttl: duration(env.CHECKWX_METAR_CACHE_MS, 15 * minute, 1, day),
    normalize: (entry) => normalizeObservation(entry, maxObservationAge),
    ageReason: (report, time) => time >= Date.parse(report.visualUntil) ? 'old' : null,
  });
  const getForecast = createProduct({
    ...dependencies,
    kind: 'taf',
    ttl: duration(env.CHECKWX_TAF_CACHE_MS, 60 * minute, 1, day),
    normalize: normalizeForecast,
    ageReason: (report, time) => report.disposition === 'active' && time >= Date.parse(report.validTo) ? 'expired' : null,
  });

  return async () => {
    const [observation, forecast] = await Promise.all([getObservation(), getForecast()]);
    return { icao, source: 'CheckWX', observation, forecast };
  };
}
