import { Router } from 'express';

export type WeatherPointRole = 'start' | 'waypoint' | 'destination';

interface ValidatedWeatherPointInput {
  id: string;
  label: string;
  role: WeatherPointRole;
  lat: number;
  lng: number;
}

interface OpenMeteoCurrentBlock {
  time?: unknown;
  is_day?: unknown;
  temperature_2m?: unknown;
  relative_humidity_2m?: unknown;
  precipitation?: unknown;
  rain?: unknown;
  weather_code?: unknown;
  wind_speed_10m?: unknown;
}

interface OpenMeteoDailyBlock {
  sunrise?: unknown;
  sunset?: unknown;
}

interface OpenMeteoForecastBlock {
  latitude?: unknown;
  longitude?: unknown;
  timezone?: unknown;
  timezone_abbreviation?: unknown;
  current?: OpenMeteoCurrentBlock;
  current_units?: Record<string, unknown>;
  daily?: OpenMeteoDailyBlock;
}

const VALID_ROLES: ReadonlySet<string> = new Set(['start', 'waypoint', 'destination']);
const MAX_POINTS_PER_REQUEST = 5;
const OPEN_METEO_BASE_URL = 'https://api.open-meteo.com/v1/forecast';

const WMO_WEATHER_DESCRIPTIONS: Record<number, { label: string; conditionKind: string }> = {
  0: { label: 'Clear sky', conditionKind: 'clear' },
  1: { label: 'Mainly clear', conditionKind: 'clear' },
  2: { label: 'Partly cloudy', conditionKind: 'cloudy' },
  3: { label: 'Overcast', conditionKind: 'cloudy' },
  45: { label: 'Fog', conditionKind: 'fog' },
  48: { label: 'Depositing rime fog', conditionKind: 'fog' },
  51: { label: 'Light drizzle', conditionKind: 'rain' },
  53: { label: 'Moderate drizzle', conditionKind: 'rain' },
  55: { label: 'Dense drizzle', conditionKind: 'rain' },
  56: { label: 'Light freezing drizzle', conditionKind: 'rain' },
  57: { label: 'Dense freezing drizzle', conditionKind: 'rain' },
  61: { label: 'Slight rain', conditionKind: 'rain' },
  63: { label: 'Moderate rain', conditionKind: 'rain' },
  65: { label: 'Heavy rain', conditionKind: 'rain' },
  66: { label: 'Light freezing rain', conditionKind: 'rain' },
  67: { label: 'Heavy freezing rain', conditionKind: 'rain' },
  71: { label: 'Slight snowfall', conditionKind: 'snow' },
  73: { label: 'Moderate snowfall', conditionKind: 'snow' },
  75: { label: 'Heavy snowfall', conditionKind: 'snow' },
  77: { label: 'Snow grains', conditionKind: 'snow' },
  80: { label: 'Slight rain showers', conditionKind: 'rain' },
  81: { label: 'Moderate rain showers', conditionKind: 'rain' },
  82: { label: 'Violent rain showers', conditionKind: 'rain' },
  85: { label: 'Slight snow showers', conditionKind: 'snow' },
  86: { label: 'Heavy snow showers', conditionKind: 'snow' },
  95: { label: 'Thunderstorm', conditionKind: 'storm' },
  96: { label: 'Thunderstorm with slight hail', conditionKind: 'storm' },
  99: { label: 'Thunderstorm with heavy hail', conditionKind: 'storm' },
};

function describeWmoWeatherCode(code: number | null): { label: string; conditionKind: string } {
  if (code === null || !Number.isFinite(code)) {
    return { label: 'Unavailable', conditionKind: 'unknown' };
  }
  const rounded = Math.round(code);
  return (
    WMO_WEATHER_DESCRIPTIONS[rounded] ?? {
      label: `Weather code ${rounded}`,
      conditionKind: 'unknown',
    }
  );
}

function asFiniteNumber(val: unknown): number | null {
  return typeof val === 'number' && Number.isFinite(val) ? val : null;
}

function validateWeatherRequest(body: unknown):
  | { ok: true; routeId: string; points: ValidatedWeatherPointInput[] }
  | { ok: false; errors: string[] } {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    return { ok: false, errors: ['Request body must be a JSON object.'] };
  }

  const record = body as Record<string, unknown>;
  const errors: string[] = [];

  const routeId = typeof record.routeId === 'string' ? record.routeId.trim() : '';
  if (!routeId || routeId.length > 100) {
    errors.push('routeId must be a non-empty string up to 100 characters.');
  }

  if (!Array.isArray(record.points) || record.points.length === 0) {
    errors.push('points must be a non-empty array of route coordinates.');
  } else if (record.points.length > MAX_POINTS_PER_REQUEST) {
    errors.push(`points cannot exceed ${MAX_POINTS_PER_REQUEST} coordinates per request.`);
  }

  const validatedPoints: ValidatedWeatherPointInput[] = [];
  if (Array.isArray(record.points) && record.points.length <= MAX_POINTS_PER_REQUEST) {
    record.points.forEach((rawPoint, index) => {
      if (typeof rawPoint !== 'object' || rawPoint === null || Array.isArray(rawPoint)) {
        errors.push(`points[${index}] must be an object.`);
        return;
      }

      const pt = rawPoint as Record<string, unknown>;
      const id = typeof pt.id === 'string' ? pt.id.trim().slice(0, 64) : `point-${index}`;
      const label =
        typeof pt.label === 'string' && pt.label.trim().length > 0
          ? pt.label.trim().slice(0, 160)
          : `Route Point ${index + 1}`;
      const role = typeof pt.role === 'string' && VALID_ROLES.has(pt.role) ? (pt.role as WeatherPointRole) : null;
      const lat = asFiniteNumber(pt.lat);
      const lng = asFiniteNumber(pt.lng);

      if (!role) {
        errors.push(`points[${index}].role must be 'start', 'waypoint', or 'destination'.`);
      }
      if (lat === null || lat < -90 || lat > 90) {
        errors.push(`points[${index}].lat must be a finite number between -90 and 90.`);
      }
      if (lng === null || lng < -180 || lng > 180) {
        errors.push(`points[${index}].lng must be a finite number between -180 and 180.`);
      }

      if (role && lat !== null && lng !== null && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
        validatedPoints.push({
          id: id || `point-${index}`,
          label,
          role,
          lat: Number(lat.toFixed(5)),
          lng: Number(lng.toFixed(5)),
        });
      }
    });
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    routeId,
    points: validatedPoints,
  };
}

export const weatherRouter = Router();

weatherRouter.post('/route', async (req, res) => {
  const validation = validateWeatherRequest(req.body);
  if (!validation.ok) {
    res.status(400).json({
      status: 'invalid_request',
      code: 'VALIDATION_ERROR',
      error: 'Invalid weather lookup coordinates.',
      validationErrors: validation.errors,
      timestamp: new Date().toISOString(),
    });
    return;
  }

  const { routeId, points } = validation;

  const url = new URL(OPEN_METEO_BASE_URL);
  url.searchParams.set('latitude', points.map((p) => p.lat.toFixed(5)).join(','));
  url.searchParams.set('longitude', points.map((p) => p.lng.toFixed(5)).join(','));
  url.searchParams.set(
    'current',
    'temperature_2m,relative_humidity_2m,precipitation,rain,weather_code,wind_speed_10m,is_day'
  );
  url.searchParams.set('daily', 'sunrise,sunset');
  url.searchParams.set('forecast_days', '1');
  url.searchParams.set('timezone', 'auto');

  try {
    const upstreamResponse = await fetch(url.toString(), {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(8000),
    });

    if (!upstreamResponse.ok) {
      res.status(502).json({
        status: 'weather_unavailable',
        code: 'OPEN_METEO_HTTP_ERROR',
        error: `Open-Meteo weather service returned HTTP ${upstreamResponse.status}.`,
        details: 'Unable to retrieve live weather right now. Route safety checks can continue without weather data.',
        timestamp: new Date().toISOString(),
      });
      return;
    }

    const rawJson: unknown = await upstreamResponse.json();
    const rawBlocks: OpenMeteoForecastBlock[] = Array.isArray(rawJson)
      ? (rawJson as OpenMeteoForecastBlock[])
      : typeof rawJson === 'object' && rawJson !== null
        ? [rawJson as OpenMeteoForecastBlock]
        : [];

    if (rawBlocks.length === 0) {
      res.status(502).json({
        status: 'weather_unavailable',
        code: 'OPEN_METEO_EMPTY_RESPONSE',
        error: 'Open-Meteo returned no weather readings for the selected coordinates.',
        details: 'Weather information is currently unavailable for these coordinates.',
        timestamp: new Date().toISOString(),
      });
      return;
    }

    const normalizedPoints = points.map((point, index) => {
      const block = rawBlocks[index];
      const current = block?.current;
      const daily = block?.daily;
      const units = block?.current_units ?? {};

      const temperatureC = asFiniteNumber(current?.temperature_2m);
      const humidityPercent = asFiniteNumber(current?.relative_humidity_2m);
      const rainMm = asFiniteNumber(current?.rain);
      const precipitationMm = asFiniteNumber(current?.precipitation);
      const windSpeedKmh = asFiniteNumber(current?.wind_speed_10m);
      const weatherCode = asFiniteNumber(current?.weather_code);
      const rawIsDay = asFiniteNumber(current?.is_day);
      const isDay = rawIsDay === 1 ? true : rawIsDay === 0 ? false : null;
      const sunriseList = Array.isArray(daily?.sunrise) ? daily.sunrise : [];
      const sunsetList = Array.isArray(daily?.sunset) ? daily.sunset : [];
      const sunrise = typeof sunriseList[0] === 'string' ? sunriseList[0] : null;
      const sunset = typeof sunsetList[0] === 'string' ? sunsetList[0] : null;
      const { label: weatherCondition, conditionKind } = describeWmoWeatherCode(weatherCode);

      const hasAnyReading =
        temperatureC !== null ||
        humidityPercent !== null ||
        rainMm !== null ||
        precipitationMm !== null ||
        windSpeedKmh !== null ||
        weatherCode !== null;

      return {
        id: point.id,
        label: point.label,
        role: point.role,
        requestedCoordinates: { lat: point.lat, lng: point.lng },
        gridCoordinates:
          asFiniteNumber(block?.latitude) !== null && asFiniteNumber(block?.longitude) !== null
            ? {
                lat: asFiniteNumber(block.latitude) as number,
                lng: asFiniteNumber(block.longitude) as number,
              }
            : null,
        observedAt: typeof current?.time === 'string' ? current.time : null,
        timezone:
          typeof block?.timezone_abbreviation === 'string'
            ? block.timezone_abbreviation
            : typeof block?.timezone === 'string'
              ? block.timezone
              : null,
        isDay,
        sunrise,
        sunset,
        available: hasAnyReading,
        temperatureC,
        temperatureUnit: typeof units.temperature_2m === 'string' ? units.temperature_2m : '°C',
        weatherCode,
        weatherCondition,
        conditionKind,
        rainMm,
        precipitationMm,
        rainfallUnit: typeof units.rain === 'string' ? units.rain : 'mm',
        windSpeedKmh,
        windSpeedUnit: typeof units.wind_speed_10m === 'string' ? units.wind_speed_10m : 'km/h',
        humidityPercent,
      };
    });

    const anyAvailable = normalizedPoints.some((pt) => pt.available);
    if (!anyAvailable) {
      res.status(502).json({
        status: 'weather_unavailable',
        code: 'OPEN_METEO_MISSING_FIELDS',
        error: 'Open-Meteo returned no current weather measurements for these route points.',
        details: 'Live weather measurements were unavailable in the API response.',
        timestamp: new Date().toISOString(),
      });
      return;
    }

    res.status(200).json({
      status: 'ok',
      routeId,
      provider: 'Open-Meteo Weather API',
      dataFreshness: 'live',
      fetchedAt: new Date().toISOString(),
      points: normalizedPoints,
    });
  } catch (err) {
    const isTimeout = err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError');
    if (err instanceof Error) {
      console.error('Open-Meteo weather lookup failed:', err.message);
    }
    res.status(503).json({
      status: 'weather_unavailable',
      code: isTimeout ? 'OPEN_METEO_TIMEOUT' : 'OPEN_METEO_NETWORK_ERROR',
      error: isTimeout
        ? 'Timed out while retrieving live weather from Open-Meteo.'
        : 'Unable to reach the Open-Meteo Weather API right now.',
      details: 'Live weather could not be retrieved from Open-Meteo; safety checks will proceed without live weather values.',
      timestamp: new Date().toISOString(),
    });
  }
});
