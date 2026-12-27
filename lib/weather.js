const config = require('./config');
const { fetchWithTimeout, withRetry, singleFlight } = require('./net');

// On failure the last good forecast stays in place (current/daily/hourly are
// only replaced on success); `error` + `lastSuccessAt` tell the caller it's stale.
let state = { current: null, daily: null, hourly: null, label: '', updatedAt: null, lastSuccessAt: null, error: null };

async function getJson(url, what) {
  const res = await fetchWithTimeout(url, {}, 15000);
  if (!res.ok) {
    const err = new Error(`${what} http ${res.status}`);
    if (res.status >= 400 && res.status < 500 && res.status !== 429) err.noRetry = true; // bad request won't fix itself
    throw err;
  }
  try {
    return await res.json();
  } catch (e) {
    throw new Error(`${what} returned malformed JSON`);
  }
}

async function geocode(label) {
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(label)}&count=1`;
  const data = await getJson(url, 'geocode');
  const hit = data.results && data.results[0];
  if (!hit) throw Object.assign(new Error(`no geocoding match for "${label}"`), { noRetry: true });
  return { lat: hit.latitude, lon: hit.longitude, resolvedLabel: `${hit.name}, ${hit.admin1 || hit.country}` };
}

async function doRefresh() {
  const cfg = config.get();
  let { lat, lon, label } = cfg.location || {};

  try {
    await withRetry(async () => {
      if ((lat == null || lon == null) && label) {
        const geo = await geocode(label);
        lat = geo.lat;
        lon = geo.lon;
        label = geo.resolvedLabel;
      }
      if (lat == null || lon == null) {
        throw Object.assign(new Error('location not configured — set location.lat/lon or location.label in config.json'), { noRetry: true });
      }

      const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
        `&current=temperature_2m,apparent_temperature,weather_code,relative_humidity_2m,wind_speed_10m,wind_direction_10m,pressure_msl` +
        `&hourly=temperature_2m,apparent_temperature,weather_code,precipitation_probability,visibility,relative_humidity_2m,wind_speed_10m,uv_index,pressure_msl` +
        `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,sunrise,sunset,uv_index_max` +
        `&temperature_unit=fahrenheit&wind_speed_unit=mph&precipitation_unit=inch&timezone=auto&forecast_days=10`;

      const data = await getJson(url, 'forecast');
      if (!data.current || !data.daily || !data.hourly) throw new Error('forecast response missing current/daily/hourly');

      const now = new Date().toISOString();
      state = { current: data.current, daily: data.daily, hourly: data.hourly, label, updatedAt: now, lastSuccessAt: now, error: null };
    });
  } catch (err) {
    const stale = state.lastSuccessAt ? ` (showing forecast from ${state.lastSuccessAt})` : ' (no forecast yet)';
    state = { ...state, error: `weather refresh failed: ${err.message}`, updatedAt: new Date().toISOString() };
    console.error(`[weather] refresh failed: ${err.message}${stale}`);
  }
}

const refresh = singleFlight(doRefresh);

function getCached() {
  return state;
}

module.exports = { refresh, getCached };
