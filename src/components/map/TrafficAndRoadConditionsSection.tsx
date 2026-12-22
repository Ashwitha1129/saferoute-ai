import {
  Activity,
  AlertCircle,
  AlertTriangle,
  Ban,
  CheckCircle2,
  Clock,
  Construction,
  Gauge,
  Info,
  RefreshCw,
  Timer,
} from 'lucide-react';
import type {
  ComputedRouteOption,
  StructuredRouteData,
  TrafficCongestionLevel,
} from '@/src/types/route';

interface TrafficAndRoadConditionsSectionProps {
  routeData: StructuredRouteData;
  routes?: ComputedRouteOption[];
  selectedRouteIndex?: number;
  onSelectRoute?: (index: number) => void;
  isRefreshing: boolean;
  onRefreshTraffic?: () => void;
}

function getCongestionBadgeStyle(level: TrafficCongestionLevel): {
  badgeClass: string;
  dotClass: string;
} {
  switch (level) {
    case 'Low':
      return {
        badgeClass: 'border-green-200 bg-green-100 text-green-900',
        dotClass: 'bg-green-600',
      };
    case 'Moderate':
      return {
        badgeClass: 'border-orange-200 bg-orange-100 text-orange-900',
        dotClass: 'bg-orange-600',
      };
    case 'Heavy':
      return {
        badgeClass: 'border-red-200 bg-red-100 text-red-900',
        dotClass: 'bg-red-600',
      };
    default:
      return {
        badgeClass: 'border-slate-200 bg-slate-100 text-slate-700',
        dotClass: 'bg-slate-400',
      };
  }
}

function getNormalDurationDisplay(routeData: StructuredRouteData): {
  available: boolean;
  text: string;
} {
  const { millis, staticMillis, text, staticText } = routeData.estimatedDuration;
  const hasStaticMillis =
    typeof staticMillis === 'number' && Number.isFinite(staticMillis) && staticMillis > 0;
  const hasValidStaticText =
    Boolean(staticText) && staticText !== 'Duration unavailable';

  if (hasStaticMillis && hasValidStaticText) {
    return { available: true, text: staticText };
  }

  // For non-traffic-aware routes where Google only provides baseline durationMillis/text
  if (!routeData.trafficInfo.available && typeof millis === 'number' && millis > 0 && text !== 'Duration unavailable') {
    return { available: true, text };
  }

  return { available: false, text: 'Unavailable' };
}

function getTrafficDelayDisplay(routeData: StructuredRouteData): {
  available: boolean;
  text: string;
  toneClass: string;
} {
  const { trafficInfo } = routeData;
  if (!trafficInfo.available || trafficInfo.delayMinutes === null) {
    return {
      available: false,
      text: 'Data unavailable',
      toneClass: 'text-slate-600',
    };
  }

  if (trafficInfo.delayMinutes > 0) {
    return {
      available: true,
      text: `+${trafficInfo.delayMinutes} min delay`,
      toneClass: trafficInfo.delayMinutes >= 5 ? 'text-red-800' : 'text-orange-800',
    };
  }

  return {
    available: true,
    text: 'No delay (0 min)',
    toneClass: 'text-green-800',
  };
}

export function TrafficAndRoadConditionsSection({
  routeData,
  routes = [],
  selectedRouteIndex = routeData.routeIndex,
  onSelectRoute,
  isRefreshing,
  onRefreshTraffic,
}: TrafficAndRoadConditionsSectionProps) {
  const { trafficInfo, roadAndTravelInfo, estimatedDuration } = routeData;
  const badgeStyle = getCongestionBadgeStyle(trafficInfo.congestionLevel);
  const normalDuration = getNormalDurationDisplay(routeData);
  const delayDisplay = getTrafficDelayDisplay(routeData);

  const formattedUpdatedTime = new Date(routeData.extractedAtIso).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  const hasWarnings = roadAndTravelInfo.warnings.length > 0;
  const hasRestrictedNotice = roadAndTravelInfo.restrictionsPartiallyIgnored === true;

  return (
    <section
      aria-label="Traffic and Road Conditions"
      className="mt-6 border-t border-slate-200/80 pt-6"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700">
              <Activity className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Data Source: {trafficInfo.source}</span>
            </span>
            <span
              className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                trafficInfo.available
                  ? 'border-blue-200 bg-blue-50 text-blue-900'
                  : 'border-slate-200 bg-slate-100 text-slate-700'
              }`}
            >
              {trafficInfo.available ? 'Real-Time Traffic API' : 'Live Traffic Unavailable'}
            </span>
          </div>

          <h4 className="mt-1 font-display text-lg font-bold text-navy-950">
            Traffic and Road Conditions
          </h4>
          <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
            Live Google Maps traffic metrics for{' '}
            <span className="font-semibold text-navy-950">
              {routeData.routeTitle} ({routeData.travelModeLabel})
            </span>
            .{' '}
            <span className="text-slate-500 tabular-nums">
              Last updated at {formattedUpdatedTime}.
            </span>
          </p>
        </div>

        {onRefreshTraffic && (
          <button
            type="button"
            onClick={onRefreshTraffic}
            disabled={isRefreshing}
            className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl border border-blue-200 bg-blue-50/70 px-4 py-2 text-xs font-semibold text-blue-900 whitespace-nowrap shrink-0 transition-colors duration-150 hover:bg-blue-100/80 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 cursor-pointer"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 shrink-0 ${isRefreshing ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>{isRefreshing ? 'Refreshing Traffic...' : 'Refresh Traffic'}</span>
          </button>
        )}
      </div>

      {/* Mode / Unavailable Reason Callout */}
      {!trafficInfo.available && trafficInfo.unavailableReason && (
        <div
          role="status"
          className="mt-4 flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50/85 px-4 py-3 text-xs leading-relaxed text-slate-700"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
          <span>{trafficInfo.unavailableReason}</span>
        </div>
      )}

      {/* Primary Selected Route Live Traffic Metrics Summary (Traffic Level, Travel Time with Traffic, Normal Duration, Delay) */}
      <dl className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3">
          <dt className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
            <Gauge className="h-3.5 w-3.5 text-blue-700 shrink-0" aria-hidden="true" />
            <span>Traffic Level</span>
          </dt>
          <dd className="mt-1.5 flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-0.5 text-xs font-bold ${badgeStyle.badgeClass}`}
            >
              <span className={`h-2 w-2 rounded-full ${badgeStyle.dotClass}`} aria-hidden="true" />
              <span>{trafficInfo.available ? trafficInfo.congestionLevel : 'Data unavailable'}</span>
            </span>
          </dd>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3">
          <dt className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
            <Clock className="h-3.5 w-3.5 text-blue-700 shrink-0" aria-hidden="true" />
            <span>Duration (With Traffic)</span>
          </dt>
          <dd className="mt-1.5 text-sm font-bold text-navy-950 tabular-nums">
            {trafficInfo.available ? estimatedDuration.text : 'Data unavailable'}
          </dd>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3">
          <dt className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
            <Clock className="h-3.5 w-3.5 text-slate-500 shrink-0" aria-hidden="true" />
            <span>Normal Duration</span>
          </dt>
          <dd className="mt-1.5 text-sm font-bold text-navy-950 tabular-nums">
            {normalDuration.text}
          </dd>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3">
          <dt className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
            <Timer className="h-3.5 w-3.5 text-blue-700 shrink-0" aria-hidden="true" />
            <span>Traffic Delay</span>
          </dt>
          <dd className={`mt-1.5 text-sm font-bold tabular-nums ${delayDisplay.toneClass}`}>
            {delayDisplay.text}
          </dd>
        </div>
      </dl>

      {/* All Alternative Routes Live Traffic Comparison */}
      {routes.length > 0 && (
        <div className="mt-4 rounded-xl border border-slate-200/80 bg-[#F4F8FF]/55 p-4">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h5 className="text-xs font-bold text-navy-950">
                Real-Time Traffic Across All Route Options ({routes.length})
              </h5>
              <p className="text-[11px] text-slate-600">
                Select any route below to synchronize map highlights and detailed traffic conditions.
              </p>
            </div>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {routes.map((option) => {
              const sd = option.structuredData;
              const isSelected = option.index === selectedRouteIndex;
              const optBadge = getCongestionBadgeStyle(sd.trafficInfo.congestionLevel);
              const optNormal = getNormalDurationDisplay(sd);
              const optDelay = getTrafficDelayDisplay(sd);

              return (
                <button
                  key={sd.routeId}
                  type="button"
                  onClick={() => onSelectRoute?.(option.index)}
                  aria-pressed={isSelected}
                  className={`flex min-h-[44px] flex-col justify-between rounded-xl border p-3.5 text-left transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 ${
                    isSelected
                      ? 'border-blue-700 bg-white ring-2 ring-blue-700/15 shadow-xs'
                      : 'border-slate-200 bg-white hover:border-blue-300'
                  }`}
                >
                  <div className="flex w-full items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-navy-950">
                        {isSelected && (
                          <CheckCircle2 className="h-3.5 w-3.5 text-blue-700 shrink-0" aria-hidden="true" />
                        )}
                        <span className="truncate">{option.title}</span>
                      </span>
                      {option.description && (
                        <p className="mt-0.5 truncate text-[11px] text-slate-500">
                          via {option.description}
                        </p>
                      )}
                    </div>

                    <span
                      className={`inline-flex shrink-0 items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold ${optBadge.badgeClass}`}
                    >
                      <span className={`h-1.5 w-1.5 rounded-full ${optBadge.dotClass}`} aria-hidden="true" />
                      <span>
                        {sd.trafficInfo.available ? sd.trafficInfo.congestionLevel : 'Unavailable'}
                      </span>
                    </span>
                  </div>

                  <dl className="mt-3 grid grid-cols-3 gap-2 border-t border-slate-100 pt-2.5 text-[11px] tabular-nums">
                    <div>
                      <dt className="text-slate-500">With traffic</dt>
                      <dd className="font-bold text-navy-950">
                        {sd.trafficInfo.available ? sd.estimatedDuration.text : 'Unavailable'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Normal</dt>
                      <dd className="font-semibold text-slate-700">{optNormal.text}</dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Delay</dt>
                      <dd className={`font-bold ${optDelay.toneClass}`}>
                        {sd.trafficInfo.available && sd.trafficInfo.delayMinutes !== null
                          ? sd.trafficInfo.delayMinutes > 0
                            ? `+${sd.trafficInfo.delayMinutes} min`
                            : '0 min'
                          : 'Unavailable'}
                      </dd>
                    </div>
                  </dl>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Detailed Traffic & Road Condition Cards */}
      <div className="mt-4 grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:grid-cols-3">
        {/* 1. Traffic Conditions & Speed Segments */}
        <article className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4">
          <div>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50">
                  <Activity className="h-4 w-4 text-blue-700" aria-hidden="true" />
                </div>
                <h5 className="text-sm font-bold text-navy-950">Traffic conditions</h5>
              </div>
              <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                {trafficInfo.available ? 'Google Maps API' : 'Unavailable'}
              </span>
            </div>

            <p className="mt-2.5 text-xs font-semibold text-navy-950">
              {trafficInfo.available ? trafficInfo.trafficConditionsSummary : 'Data unavailable'}
            </p>

            {trafficInfo.available && trafficInfo.speedSegmentCounts.totalIntervals > 0 ? (
              <dl className="mt-2.5 grid grid-cols-3 gap-2 text-center text-[11px]">
                <div className="rounded-lg border border-green-200 bg-green-50/70 px-2 py-1.5">
                  <dt className="text-green-800">Normal</dt>
                  <dd className="font-bold text-green-950 tabular-nums">
                    {trafficInfo.speedSegmentCounts.normal}
                  </dd>
                </div>
                <div className="rounded-lg border border-orange-200 bg-orange-50/70 px-2 py-1.5">
                  <dt className="text-orange-800">Slow</dt>
                  <dd className="font-bold text-orange-950 tabular-nums">
                    {trafficInfo.speedSegmentCounts.slow}
                  </dd>
                </div>
                <div className="rounded-lg border border-red-200 bg-red-50/70 px-2 py-1.5">
                  <dt className="text-red-800">Jam</dt>
                  <dd className="font-bold text-red-950 tabular-nums">
                    {trafficInfo.speedSegmentCounts.trafficJam}
                  </dd>
                </div>
              </dl>
            ) : (
              <p className="mt-1 text-[11px] leading-relaxed text-slate-600">
                {trafficInfo.available
                  ? `Traffic-aware duration: ${estimatedDuration.text} (normal baseline: ${normalDuration.text}).`
                  : 'Segment speed conditions are not returned for this travel mode.'}
              </p>
            )}
          </div>
        </article>

        {/* 2. Road Incidents */}
        <article className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4">
          <div>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50">
                  <AlertTriangle className="h-4 w-4 text-slate-600" aria-hidden="true" />
                </div>
                <h5 className="text-sm font-bold text-navy-950">Road incidents</h5>
              </div>
              <span className="rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                Data unavailable
              </span>
            </div>

            <p className="mt-2.5 text-xs font-bold text-slate-700">Data unavailable</p>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-600">
              Google Maps Routes API does not return a structured live road-accident or incident
              feed, and no external traffic-incident API (such as TomTom, HERE, or regional 511) is
              configured.
            </p>
          </div>
        </article>

        {/* 3. Road Closures */}
        <article className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4">
          <div>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50">
                  <Ban className="h-4 w-4 text-slate-600" aria-hidden="true" />
                </div>
                <h5 className="text-sm font-bold text-navy-950">Road closures</h5>
              </div>
              <span className="rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                {hasWarnings || hasRestrictedNotice ? 'Advisory Notice' : 'Data unavailable'}
              </span>
            </div>

            <p className="mt-2.5 text-xs font-bold text-slate-700">
              {hasRestrictedNotice ? 'Route restriction notice returned' : 'Data unavailable'}
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-600">
              {trafficInfo.routingPreferenceUsed === 'TRAFFIC_AWARE'
                ? 'Google Maps TRAFFIC_AWARE routing automatically avoids known major road closures, but does not expose a structured list of closed segments.'
                : 'Structured road closure feeds require an external road-event API or municipal 511 feed.'}
            </p>
          </div>
        </article>

        {/* 4. Road Condition Information */}
        <article className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 md:col-span-2 lg:col-span-3">
          <div>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50">
                  <Construction className="h-4 w-4 text-slate-600" aria-hidden="true" />
                </div>
                <h5 className="text-sm font-bold text-navy-950">Road condition information</h5>
              </div>
              <span className="rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                Pavement Data unavailable
              </span>
            </div>

            <div className="mt-2.5 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-lg border border-slate-200/80 bg-slate-50/70 px-3 py-2.5">
                <p className="text-[11px] font-medium text-slate-500">Surface &amp; Road Quality</p>
                <p className="mt-0.5 text-xs font-bold text-slate-700">Data unavailable</p>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
                  Pavement quality, construction zones, and physical surface defects are not
                  returned by Google Maps Routes API.
                </p>
              </div>

              <div className="rounded-lg border border-slate-200/80 bg-slate-50/70 px-3 py-2.5">
                <p className="text-[11px] font-medium text-slate-500">
                  Google Maps Route Advisories Returned
                </p>
                <p className="mt-0.5 text-xs font-semibold text-navy-950">
                  {roadAndTravelInfo.corridorDescription
                    ? `Corridor: ${roadAndTravelInfo.corridorDescription}`
                    : 'No specific corridor summary'}
                  {roadAndTravelInfo.hasTolls === true ? ' · Tolls expected' : ''}
                </p>
                {hasWarnings ? (
                  <ul className="mt-1 space-y-0.5 text-[11px] text-amber-900">
                    {roadAndTravelInfo.warnings.map((w, idx) => (
                      <li key={idx}>&bull; {w}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-1 text-[11px] text-slate-500">
                    No active route warnings reported by Google Maps for this route.
                  </p>
                )}
              </div>
            </div>
          </div>
        </article>
      </div>

      {/* Honest Configuration & Synthetic-vs-Live Separation Notice */}
      <p className="mt-4 flex items-start gap-2 rounded-xl border border-slate-200/80 bg-slate-50/80 px-4 py-3 text-xs leading-relaxed text-slate-600">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" aria-hidden="true" />
        <span>
          <strong className="font-semibold text-navy-950">Live Traffic vs. Synthetic ML Note:</strong>{' '}
          Traffic levels (<strong className="font-semibold text-navy-950">Low</strong>,{' '}
          <strong className="font-semibold text-navy-950">Moderate</strong>,{' '}
          <strong className="font-semibold text-navy-950">Heavy</strong>), traffic-aware travel
          duration, and delays shown here come live from the{' '}
          <strong className="font-semibold text-navy-950">Google Maps Routes API</strong> when
          supported for driving routes. Synthetic traffic classes from the 5,000-record ML training
          dataset are never shown as live traffic conditions.
        </span>
      </p>
    </section>
  );
}
