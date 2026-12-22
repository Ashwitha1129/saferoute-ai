import {
  Brain,
  Car,
  CloudRain,
  Construction,
  Database,
  Footprints,
  Info,
  Network,
  Route as RouteIcon,
  ShieldAlert,
  Siren,
  Sun,
  Users,
} from 'lucide-react';
import { useMemo } from 'react';
import type { StructuredRouteData } from '@/src/types/route';
import type { SafetyPredictionSuccessResponse } from '@/src/types/safetyPrediction';
import type { RouteWeatherSuccessResponse } from '@/src/types/weather';
import {
  type RouteSafetyFactorCardItem,
  type SafetyFactorIconKey,
  buildRouteSafetyFactorCards,
} from '@/src/utils/routeSafetyInfo';

interface RouteSafetyInformationSectionProps {
  routeData: StructuredRouteData;
  weatherData: RouteWeatherSuccessResponse | null;
  prediction: SafetyPredictionSuccessResponse | null;
}

function renderFactorIcon(iconKey: SafetyFactorIconKey, isAvailable: boolean) {
  const iconClass = `h-4 w-4 shrink-0 ${isAvailable ? 'text-blue-700' : 'text-slate-500'}`;

  switch (iconKey) {
    case 'lighting':
      return <Sun className={iconClass} aria-hidden="true" />;
    case 'weather':
      return <CloudRain className={iconClass} aria-hidden="true" />;
    case 'traffic':
      return <Car className={iconClass} aria-hidden="true" />;
    case 'crowd':
      return <Users className={iconClass} aria-hidden="true" />;
    case 'road_type':
      return <RouteIcon className={iconClass} aria-hidden="true" />;
    case 'road_quality':
      return <Construction className={iconClass} aria-hidden="true" />;
    case 'road_connectivity':
      return <Network className={iconClass} aria-hidden="true" />;
    case 'incidents':
      return <ShieldAlert className={iconClass} aria-hidden="true" />;
    case 'pedestrian':
      return <Footprints className={iconClass} aria-hidden="true" />;
    case 'emergency':
      return <Siren className={iconClass} aria-hidden="true" />;
  }
}

export function RouteSafetyInformationSection({
  routeData,
  weatherData,
  prediction,
}: RouteSafetyInformationSectionProps) {
  const factors: RouteSafetyFactorCardItem[] = useMemo(
    () => buildRouteSafetyFactorCards(routeData, weatherData, prediction),
    [routeData, weatherData, prediction]
  );

  const apiAvailableCount = factors.filter((item) => item.sourceType === 'api_data').length;
  const derivedCount = factors.filter(
    (item) => item.sourceType === 'map_derived' || item.sourceType === 'local_time'
  ).length;
  const unavailableCount = factors.filter((item) => item.sourceType === 'unavailable').length;

  return (
    <section
      aria-label="Route Safety Information"
      className="mt-6 border-t border-slate-200/80 pt-6"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700">
            <Database className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Safety &amp; Environmental Factors</span>
          </p>
          <h4 className="mt-1 font-display text-lg font-bold text-navy-950">
            Route Safety Information
          </h4>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            Showing environmental and safety factors for{' '}
            <span className="font-semibold text-navy-950">
              {routeData.routeTitle} ({routeData.travelModeLabel})
            </span>
            .{' '}
            <span className="font-medium text-blue-800">{apiAvailableCount} live API</span> &middot;{' '}
            <span className="font-medium text-teal-800">{derivedCount} map/time derived</span> &middot;{' '}
            <span className="font-medium text-slate-700">{unavailableCount} unavailable</span>.
          </p>
        </div>

        {/* Source Distinction Legend */}
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200/80 bg-slate-50 px-3.5 py-2.5 text-[11px]">
          <span className="inline-flex items-center gap-1.5 font-medium text-blue-900">
            <span className="h-2 w-2 rounded-full bg-blue-600" aria-hidden="true" />
            <span>Actual API Data</span>
          </span>
          <span className="text-slate-300" aria-hidden="true">
            &middot;
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium text-teal-900">
            <span className="h-2 w-2 rounded-full bg-teal-600" aria-hidden="true" />
            <span>Map / Local Time</span>
          </span>
          <span className="text-slate-300" aria-hidden="true">
            &middot;
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium text-indigo-900">
            <Brain className="h-3 w-3 text-indigo-700" aria-hidden="true" />
            <span>Synthetic ML Baseline</span>
          </span>
          <span className="text-slate-300" aria-hidden="true">
            &middot;
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
            <span className="h-2 w-2 rounded-full bg-slate-400" aria-hidden="true" />
            <span>Data unavailable</span>
          </span>
        </div>
      </div>

      {/* Responsive 10-Factor Grid */}
      <div className="mt-4 grid grid-cols-1 gap-3.5 md:grid-cols-2">
        {factors.map((factor) => {
          const isApiData = factor.sourceType === 'api_data';
          const isDerivedData =
            factor.sourceType === 'map_derived' || factor.sourceType === 'local_time';
          const isActiveFactor = isApiData || isDerivedData;

          const cardClass = isApiData
            ? 'border-blue-200 bg-[#F4F8FF]/70'
            : isDerivedData
              ? 'border-teal-200 bg-teal-50/35'
              : 'border-slate-200 bg-white';

          const badgeClass = isApiData
            ? 'border-blue-200 bg-blue-100/80 text-blue-900'
            : isDerivedData
              ? 'border-teal-200 bg-teal-100/75 text-teal-900'
              : 'border-slate-200 bg-slate-100 text-slate-700';

          const dotClass = isApiData
            ? 'bg-blue-600'
            : isDerivedData
              ? 'bg-teal-600'
              : 'bg-slate-400';

          return (
            <article
              key={factor.id}
              className={`flex flex-col justify-between rounded-xl border p-4 transition-colors duration-150 ${cardClass}`}
            >
              <div>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div
                      className={`flex h-8 w-8 items-center justify-center rounded-lg border ${
                        isApiData
                          ? 'border-blue-200 bg-white'
                          : isDerivedData
                            ? 'border-teal-200 bg-white'
                            : 'border-slate-200 bg-slate-50'
                      }`}
                    >
                      {renderFactorIcon(factor.iconKey, isActiveFactor)}
                    </div>
                    <h5 className="text-sm font-bold text-navy-950">{factor.label}</h5>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-semibold ${badgeClass}`}
                  >
                    <span className={`h-1.5 w-1.5 rounded-full ${dotClass}`} aria-hidden="true" />
                    <span>{factor.sourceBadgeText}</span>
                  </span>
                </div>

                <p className="mt-2.5 text-xs leading-relaxed text-slate-600">
                  {factor.description}
                </p>

                <div className="mt-3 rounded-lg border border-slate-200/80 bg-white px-3 py-2">
                  <p className="text-[11px] font-medium text-slate-500">Current Route Status</p>
                  <p
                    className={`mt-0.5 text-xs font-bold ${
                      isActiveFactor ? 'text-navy-950' : 'text-slate-600'
                    }`}
                  >
                    {factor.displayValue}
                  </p>
                  {factor.apiContextNote && (
                    <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
                      {factor.apiContextNote}
                    </p>
                  )}
                </div>
              </div>

              <div className="mt-2.5 flex items-start gap-1.5 text-[11px] leading-relaxed text-indigo-950/85">
                <Brain className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-600" aria-hidden="true" />
                <span>
                  <span className="font-semibold">ML Model Note:</span>{' '}
                  {factor.mlModelHandlingNote}
                </span>
              </div>
            </article>
          );
        })}
      </div>

      <p className="mt-4 flex items-start gap-2 rounded-xl border border-slate-200/80 bg-slate-50/80 px-4 py-3 text-xs leading-relaxed text-slate-600">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" aria-hidden="true" />
        <span>
          Factors marked <strong className="font-semibold text-navy-950">Data unavailable</strong>{' '}
          are not returned by Google Maps or any unverified source. Synthetic values from the
          5,000-record ML training dataset are never presented as live street conditions.
        </span>
      </p>
    </section>
  );
}
