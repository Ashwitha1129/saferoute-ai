import {
  AlertTriangle,
  Database,
  Info,
  ListOrdered,
  Navigation,
} from 'lucide-react';
import type { StructuredRouteData } from '@/src/types/route';

interface RouteDetailsPanelProps {
  routeData: StructuredRouteData;
  totalRoutesCount: number;
}

function formatRouteLabel(label: string): string {
  switch (label) {
    case 'DEFAULT_ROUTE':
      return 'Default Route';
    case 'DEFAULT_ROUTE_ALTERNATE':
      return 'Alternative Route';
    case 'FUEL_EFFICIENT':
      return 'Fuel Efficient';
    case 'SHORTER_DISTANCE':
      return 'Shorter Distance';
    default:
      return label.replace(/_/g, ' ').toLowerCase();
  }
}

export function RouteDetailsPanel({
  routeData,
  totalRoutesCount,
}: RouteDetailsPanelProps) {
  const {
    routeId,
    routeTitle,
    travelModeLabel,
    startingLocation,
    destination,
    totalDistance,
    estimatedDuration,
    legCount,
    polylinePointCount,
    navigationSteps,
    roadAndTravelInfo,
  } = routeData;

  return (
    <div className="mt-6 border-t border-slate-200/80 pt-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold text-blue-700">Extracted Route Details</p>
          <h4 className="mt-0.5 font-display text-base font-bold text-navy-950">
            {routeTitle} &middot; {travelModeLabel}
          </h4>
        </div>
        <p className="text-xs text-slate-500 tabular-nums">
          Route ID: <span className="font-semibold text-navy-900">{routeId}</span>
          {totalRoutesCount > 1 && (
            <span> &middot; {totalRoutesCount} routes stored for comparison</span>
          )}
        </p>
      </div>

      {/* Structured Key Metrics */}
      <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-3">
          <dt className="text-xs font-medium text-slate-500">Total Distance</dt>
          <dd className="mt-1 text-sm font-bold text-navy-950 tabular-nums">
            {totalDistance.text}
          </dd>
          {totalDistance.meters !== null && (
            <dd className="mt-0.5 text-xs text-slate-500 tabular-nums">
              {totalDistance.meters.toLocaleString()} m
            </dd>
          )}
        </div>

        <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-3">
          <dt className="text-xs font-medium text-slate-500">Estimated Duration</dt>
          <dd className="mt-1 text-sm font-bold text-navy-950 tabular-nums">
            {estimatedDuration.text}
          </dd>
          {estimatedDuration.staticText !== estimatedDuration.text &&
            estimatedDuration.staticText !== 'Duration unavailable' && (
              <dd className="mt-0.5 text-xs text-slate-500 tabular-nums">
                Without traffic: {estimatedDuration.staticText}
              </dd>
            )}
        </div>

        <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-3">
          <dt className="text-xs font-medium text-slate-500">Route Legs</dt>
          <dd className="mt-1 text-sm font-bold text-navy-950 tabular-nums">
            {legCount > 0 ? legCount : 'Unavailable'}
          </dd>
          <dd className="mt-0.5 text-xs text-slate-500">
            {navigationSteps.length} navigation {navigationSteps.length === 1 ? 'step' : 'steps'}
          </dd>
        </div>

        <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-3">
          <dt className="text-xs font-medium text-slate-500">Polyline Coordinates</dt>
          <dd className="mt-1 text-sm font-bold text-navy-950 tabular-nums">
            {polylinePointCount > 0 ? `${polylinePointCount.toLocaleString()} points` : 'Unavailable'}
          </dd>
          <dd className="mt-0.5 text-xs text-slate-500">Extracted from route path</dd>
        </div>
      </dl>

      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left: Navigation Steps */}
        <div className="rounded-xl border border-slate-200/80 bg-white p-4 lg:col-span-7">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <ListOrdered className="h-4 w-4 text-blue-700 shrink-0" aria-hidden="true" />
              <h5 className="text-sm font-bold text-navy-950">Available Navigation Steps</h5>
            </div>
            <span className="text-xs text-slate-500 tabular-nums">
              {navigationSteps.length} {navigationSteps.length === 1 ? 'step' : 'steps'}
            </span>
          </div>

          {navigationSteps.length === 0 ? (
            <p className="py-6 text-xs leading-relaxed text-slate-500">
              No turn-by-turn navigation steps were returned by Google Maps for this route.
            </p>
          ) : (
            <ol className="mt-3 max-h-72 divide-y divide-slate-100 overflow-y-auto pr-1">
              {navigationSteps.map((step) => (
                <li key={step.stepNumber} className="py-2.5 first:pt-1 last:pb-1">
                  <div className="flex items-start gap-3">
                    <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[#F4F8FF] text-xs font-semibold text-navy-900 tabular-nums">
                      {step.stepNumber}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium leading-relaxed text-navy-950">
                        {step.instruction}
                      </p>

                      {step.transitInfo && (
                        <p className="mt-1 text-xs text-blue-800">
                          {step.transitInfo.lineShortName || step.transitInfo.lineName || 'Transit'}
                          {step.transitInfo.departureStop && step.transitInfo.arrivalStop
                            ? ` · ${step.transitInfo.departureStop} to ${step.transitInfo.arrivalStop}`
                            : ''}
                          {step.transitInfo.stopCount !== null
                            ? ` (${step.transitInfo.stopCount} stops)`
                            : ''}
                        </p>
                      )}

                      <p className="mt-1 text-xs text-slate-500 tabular-nums">
                        {step.distanceText} &middot; {step.durationText}
                        {step.travelMode ? ` · ${step.travelMode.toLowerCase()}` : ''}
                      </p>
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </div>

        {/* Right: Road, Travel & Data Availability */}
        <div className="space-y-4 lg:col-span-5">
          <div className="rounded-xl border border-slate-200/80 bg-white p-4">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <Navigation className="h-4 w-4 text-blue-700 shrink-0" aria-hidden="true" />
              <h5 className="text-sm font-bold text-navy-950">Road &amp; Travel Information</h5>
            </div>

            <dl className="mt-3 space-y-2.5 text-xs">
              <div className="flex items-start justify-between gap-3">
                <dt className="text-slate-500 shrink-0">Starting Point:</dt>
                <dd className="min-w-0 break-words text-right font-medium text-navy-950">
                  {startingLocation.label}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-3">
                <dt className="text-slate-500 shrink-0">Destination:</dt>
                <dd className="min-w-0 break-words text-right font-medium text-navy-950">
                  {destination.label}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-3">
                <dt className="text-slate-500 shrink-0">Main Corridor:</dt>
                <dd className="min-w-0 break-words text-right text-slate-700">
                  {roadAndTravelInfo.corridorDescription ?? 'Unavailable from API'}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-3">
                <dt className="text-slate-500 shrink-0">Route Labels:</dt>
                <dd className="min-w-0 break-words text-right text-slate-700">
                  {roadAndTravelInfo.routeLabels.length > 0
                    ? roadAndTravelInfo.routeLabels.map(formatRouteLabel).join(', ')
                    : 'Unavailable from API'}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-3">
                <dt className="text-slate-500 shrink-0">Tolls:</dt>
                <dd className="text-right text-slate-700">
                  {roadAndTravelInfo.hasTolls === true
                    ? 'Tolls expected'
                    : roadAndTravelInfo.hasTolls === false
                      ? 'None reported'
                      : 'Unavailable from API'}
                </dd>
              </div>
              {roadAndTravelInfo.transitFareText && (
                <div className="flex items-start justify-between gap-3">
                  <dt className="text-slate-500 shrink-0">Estimated Fare:</dt>
                  <dd className="text-right font-medium text-navy-950 tabular-nums">
                    {roadAndTravelInfo.transitFareText}
                  </dd>
                </div>
              )}
            </dl>

            {roadAndTravelInfo.warnings.length > 0 && (
              <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50/80 p-3">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-900">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Google Maps Route Notices</span>
                </div>
                <ul className="mt-1.5 space-y-1 text-xs leading-relaxed text-amber-900">
                  {roadAndTravelInfo.warnings.map((warning, idx) => (
                    <li key={idx}>&bull; {warning}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-200/80 bg-[#F4F8FF]/60 p-4">
            <div className="flex items-center gap-2">
              <Database className="h-4 w-4 text-navy-900 shrink-0" aria-hidden="true" />
              <h5 className="text-sm font-bold text-navy-950">Safety Data Availability</h5>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              Google Maps, Open-Meteo, and local time supply route weather, driving traffic, road/pedestrian
              cues, and day/night detection. Missing telemetry stays marked unavailable:
            </p>
            <dl className="mt-2.5 space-y-1.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-600">Physical street lighting sensors</dt>
                <dd className="font-medium text-slate-500">Unavailable</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-600">Historical crime incidents</dt>
                <dd className="font-medium text-slate-500">Unavailable</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-600">Pavement &amp; surface quality</dt>
                <dd className="font-medium text-slate-500">Unavailable</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-600">Real-time crowd activity</dt>
                <dd className="font-medium text-slate-500">Unavailable</dd>
              </div>
            </dl>
            <div className="mt-3 flex items-start gap-1.5 text-xs text-slate-500">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-700" aria-hidden="true" />
              <span>
                Structured data for {totalRoutesCount}{' '}
                {totalRoutesCount === 1 ? 'route' : 'routes'} is synchronized with the ML safety
                comparison and route information sections above.
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
