import {
  AlertCircle,
  Cloud,
  CloudFog,
  CloudLightning,
  CloudRain,
  Droplets,
  Info,
  Loader2,
  MapPin,
  RefreshCw,
  Snowflake,
  Sun,
  Thermometer,
  Wind,
} from 'lucide-react';
import type { StructuredRouteData } from '@/src/types/route';
import type {
  RoutePointWeather,
  RouteWeatherSuccessResponse,
  WeatherPointRole,
} from '@/src/types/weather';

interface LiveWeatherSectionProps {
  routeData: StructuredRouteData;
  weatherData: RouteWeatherSuccessResponse | null;
  isLoadingWeather: boolean;
  weatherError: string | null;
  onRefreshWeather: () => void;
}

function renderWeatherConditionIcon(kind: string) {
  switch (kind) {
    case 'clear':
      return <Sun className="h-4 w-4 text-amber-600 shrink-0" aria-hidden="true" />;
    case 'rain':
      return <CloudRain className="h-4 w-4 text-blue-700 shrink-0" aria-hidden="true" />;
    case 'storm':
      return <CloudLightning className="h-4 w-4 text-indigo-700 shrink-0" aria-hidden="true" />;
    case 'snow':
      return <Snowflake className="h-4 w-4 text-sky-600 shrink-0" aria-hidden="true" />;
    case 'fog':
      return <CloudFog className="h-4 w-4 text-slate-600 shrink-0" aria-hidden="true" />;
    default:
      return <Cloud className="h-4 w-4 text-blue-600 shrink-0" aria-hidden="true" />;
  }
}

function getRoleBadgeText(role: WeatherPointRole): string {
  switch (role) {
    case 'start':
      return 'Starting Point';
    case 'destination':
      return 'Destination';
    default:
      return 'Along Route';
  }
}

function formatRainfall(point: RoutePointWeather): string {
  if (point.rainMm !== null) {
    return `${point.rainMm.toFixed(1)} ${point.rainfallUnit}`;
  }
  if (point.precipitationMm !== null) {
    return `${point.precipitationMm.toFixed(1)} ${point.rainfallUnit}`;
  }
  return 'Unavailable';
}

export function LiveWeatherSection({
  routeData,
  weatherData,
  isLoadingWeather,
  weatherError,
  onRefreshWeather,
}: LiveWeatherSectionProps) {
  const formattedUpdatedTime = weatherData
    ? new Date(weatherData.fetchedAt).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    : null;

  return (
    <section
      aria-label="Weather Conditions"
      className="mt-6 border-t border-slate-200/80 pt-6"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700">
              <CloudRain className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Data Source: Open-Meteo Weather API</span>
            </span>
            <span className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-900">
              Live Retrieved Data
            </span>
          </div>
          <h4 className="mt-1 font-display text-lg font-bold text-navy-950">
            Weather Conditions
          </h4>
          <p className="mt-0.5 text-xs text-slate-600">
            Sampled at the starting point, intermediate waypoint(s), and destination for{' '}
            <span className="font-semibold text-navy-950">{routeData.routeTitle}</span>.
            {formattedUpdatedTime && (
              <span className="ml-1 text-slate-500 tabular-nums">
                Last updated at {formattedUpdatedTime}.
              </span>
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={onRefreshWeather}
          disabled={isLoadingWeather}
          className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl border border-blue-200 bg-blue-50/70 px-4 py-2 text-xs font-semibold text-blue-900 whitespace-nowrap shrink-0 transition-colors duration-150 hover:bg-blue-100/80 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 cursor-pointer"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 shrink-0 ${isLoadingWeather ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>{isLoadingWeather ? 'Refreshing Weather...' : 'Refresh Weather'}</span>
        </button>
      </div>

      {/* Loading Indicator */}
      {isLoadingWeather && !weatherData && (
        <div
          role="status"
          className="mt-4 flex items-center gap-3 rounded-xl border border-blue-200/80 bg-[#F4F8FF]/80 px-4 py-5 text-xs font-medium text-navy-900"
        >
          <Loader2 className="h-4 w-4 animate-spin text-blue-700 shrink-0" aria-hidden="true" />
          <span>
            Retrieving live weather from Open-Meteo for {routeData.routeTitle} coordinates...
          </span>
        </div>
      )}

      {/* Useful Error / Unavailable Weather Notice */}
      {weatherError && !isLoadingWeather && (
        <div
          role="alert"
          className="mt-4 flex flex-col gap-2 rounded-xl border border-amber-200 bg-amber-50/85 p-4 text-xs text-amber-950 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
            <div>
              <p className="font-semibold text-amber-950">Live weather data unavailable</p>
              <p className="mt-0.5 leading-relaxed text-amber-900">{weatherError}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onRefreshWeather}
            className="inline-flex min-h-[36px] items-center justify-center rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-950 whitespace-nowrap shrink-0 hover:bg-amber-100/60 cursor-pointer"
          >
            Try Again
          </button>
        </div>
      )}

      {/* Live Weather Cards per Route Point */}
      {weatherData && weatherData.points.length > 0 && (
        <div className="mt-4 grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:grid-cols-3">
          {weatherData.points.map((point) => (
            <article
              key={point.id}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-2xs"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="inline-block rounded-md border border-blue-200 bg-[#F4F8FF] px-2 py-0.5 text-[11px] font-semibold text-blue-900">
                      {getRoleBadgeText(point.role)}
                    </span>
                    <h5
                      className="mt-1.5 truncate text-sm font-bold text-navy-950"
                      title={point.label}
                    >
                      {point.label}
                    </h5>
                  </div>

                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50">
                    {renderWeatherConditionIcon(point.conditionKind)}
                  </div>
                </div>

                <p className="mt-1 inline-flex items-center gap-1 text-[11px] text-slate-500 tabular-nums">
                  <MapPin className="h-3 w-3 text-slate-400 shrink-0" aria-hidden="true" />
                  <span>
                    {point.requestedCoordinates.lat.toFixed(4)},{' '}
                    {point.requestedCoordinates.lng.toFixed(4)}
                  </span>
                </p>

                {!point.available ? (
                  <p className="mt-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
                    Live weather readings were unavailable for these coordinates.
                  </p>
                ) : (
                  <dl className="mt-3 grid grid-cols-2 gap-2.5 text-xs">
                    <div className="rounded-lg border border-slate-200/80 bg-slate-50/70 px-3 py-2">
                      <dt className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                        <Thermometer className="h-3 w-3 text-blue-700 shrink-0" aria-hidden="true" />
                        <span>Temperature</span>
                      </dt>
                      <dd className="mt-0.5 font-bold text-navy-950 tabular-nums">
                        {point.temperatureC !== null
                          ? `${point.temperatureC.toFixed(1)} ${point.temperatureUnit}`
                          : 'Unavailable'}
                      </dd>
                    </div>

                    <div className="rounded-lg border border-slate-200/80 bg-slate-50/70 px-3 py-2">
                      <dt className="text-[11px] text-slate-500">Conditions</dt>
                      <dd className="mt-0.5 font-bold text-navy-950">{point.weatherCondition}</dd>
                    </div>

                    <div className="rounded-lg border border-slate-200/80 bg-slate-50/70 px-3 py-2">
                      <dt className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                        <CloudRain className="h-3 w-3 text-blue-700 shrink-0" aria-hidden="true" />
                        <span>Rainfall</span>
                      </dt>
                      <dd className="mt-0.5 font-bold text-navy-950 tabular-nums">
                        {formatRainfall(point)}
                      </dd>
                    </div>

                    <div className="rounded-lg border border-slate-200/80 bg-slate-50/70 px-3 py-2">
                      <dt className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                        <Wind className="h-3 w-3 text-blue-700 shrink-0" aria-hidden="true" />
                        <span>Wind Speed</span>
                      </dt>
                      <dd className="mt-0.5 font-bold text-navy-950 tabular-nums">
                        {point.windSpeedKmh !== null
                          ? `${point.windSpeedKmh.toFixed(1)} ${point.windSpeedUnit}`
                          : 'Unavailable'}
                      </dd>
                    </div>

                    <div className="col-span-2 flex items-center justify-between rounded-lg border border-slate-200/80 bg-slate-50/70 px-3 py-2">
                      <dt className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                        <Droplets className="h-3 w-3 text-blue-700 shrink-0" aria-hidden="true" />
                        <span>Humidity</span>
                      </dt>
                      <dd className="font-bold text-navy-950 tabular-nums">
                        {point.humidityPercent !== null
                          ? `${Math.round(point.humidityPercent)}%`
                          : 'Unavailable'}
                      </dd>
                    </div>
                  </dl>
                )}
              </div>

              {point.observedAt && (
                <p className="mt-2.5 text-[11px] text-slate-400 tabular-nums">
                  Station observation: {point.observedAt}
                  {point.timezone ? ` (${point.timezone})` : ''}
                  {point.isDay !== null ? ` · ${point.isDay ? 'Daytime' : 'Nighttime'}` : ''}
                </p>
              )}
            </article>
          ))}
        </div>
      )}

      {/* Honest Sampling Boundary Notice */}
      <p className="mt-4 flex items-start gap-2 rounded-xl border border-slate-200/80 bg-slate-50/80 px-4 py-3 text-xs leading-relaxed text-slate-600">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" aria-hidden="true" />
        <span>
          Displayed conditions are recently retrieved live readings from the{' '}
          <strong className="font-semibold text-navy-950">Open-Meteo Weather API</strong> at the
          listed starting, midpoint, and destination coordinates only. Local microclimates between
          sampled points may vary, so these readings do not represent every point along the entire
          route.
        </span>
      </p>
    </section>
  );
}
