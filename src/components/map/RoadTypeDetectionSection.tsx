import {
  AlertCircle,
  Brain,
  CheckCircle2,
  Compass,
  Home,
  Info,
  MapPin,
  RefreshCw,
  Route as RouteIcon,
  Signpost,
} from 'lucide-react';
import { useMemo } from 'react';
import type { ComputedRouteOption, StructuredRouteData } from '@/src/types/route';
import {
  type DetectedRoadCategory,
  analyzeRoadCategoriesFromRoute,
} from '@/src/utils/routeMapSignals';

interface RoadTypeDetectionSectionProps {
  routeData: StructuredRouteData;
  routes?: ComputedRouteOption[];
  selectedRouteIndex?: number;
  onSelectRoute?: (index: number) => void;
  isRefreshing?: boolean;
  onRefreshRoadData?: () => void;
}

const CATEGORY_METADATA: Record<
  DetectedRoadCategory,
  {
    subtitle: string;
    barClass: string;
    textClass: string;
    borderClass: string;
    bgClass: string;
    Icon: typeof RouteIcon;
  }
> = {
  Highway: {
    subtitle: 'Freeways, expressways, motorways, numbered highways, and toll corridors',
    barClass: 'bg-indigo-600',
    textClass: 'text-indigo-900',
    borderClass: 'border-indigo-200',
    bgClass: 'bg-indigo-50/60',
    Icon: RouteIcon,
  },
  'Main road': {
    subtitle: 'Boulevards, avenues, parkways, bypasses, and primary urban arterials',
    barClass: 'bg-blue-700',
    textClass: 'text-blue-900',
    borderClass: 'border-blue-200',
    bgClass: 'bg-[#F4F8FF]/70',
    Icon: Signpost,
  },
  'Residential road': {
    subtitle: 'Neighborhood lanes, drives, courts, places, crescents, and residential zones',
    barClass: 'bg-teal-600',
    textClass: 'text-teal-900',
    borderClass: 'border-teal-200',
    bgClass: 'bg-teal-50/50',
    Icon: Home,
  },
  'Local road': {
    subtitle: 'Local city streets, cross connectors, service roads, and alleyways',
    barClass: 'bg-amber-600',
    textClass: 'text-amber-900',
    borderClass: 'border-amber-200',
    bgClass: 'bg-amber-50/50',
    Icon: MapPin,
  },
  'Other / Unknown': {
    subtitle: 'Footpaths, transit corridors, or map segments without recognizable road names',
    barClass: 'bg-slate-500',
    textClass: 'text-slate-700',
    borderClass: 'border-slate-200',
    bgClass: 'bg-slate-50/75',
    Icon: Compass,
  },
};

function formatMeters(meters: number): string {
  if (!Number.isFinite(meters) || meters <= 0) return '0 m';
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(2)} km`;
}

export function RoadTypeDetectionSection({
  routeData,
  routes = [],
  selectedRouteIndex = routeData.routeIndex,
  onSelectRoute,
  isRefreshing = false,
  onRefreshRoadData,
}: RoadTypeDetectionSectionProps) {
  const activeAnalysis = useMemo(() => analyzeRoadCategoriesFromRoute(routeData), [routeData]);

  const alternativeAnalyses = useMemo(
    () =>
      routes.map((option) => ({
        option,
        analysis: analyzeRoadCategoriesFromRoute(option.structuredData),
      })),
    [routes]
  );

  const formattedUpdatedTime = new Date(activeAnalysis.lastUpdatedIso).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  const isSufficient = activeAnalysis.sufficiencyStatus === 'sufficient';
  const isPartial = activeAnalysis.sufficiencyStatus === 'partial_no_proportions';

  return (
    <section
      aria-label="Real Road Type Detection"
      className="mt-6 border-t border-slate-200/80 pt-6"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5 font-semibold text-blue-700">
              <Signpost className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Data Source: {activeAnalysis.sourceLabel}</span>
            </span>
            <span aria-hidden="true" className="text-slate-300">
              &middot;
            </span>
            <span className="text-slate-500 tabular-nums">
              Last updated at {formattedUpdatedTime}
            </span>
          </div>

          <h4 className="mt-1 font-display text-lg font-bold text-navy-950">
            Real Road Type Detection
          </h4>
          <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
            Map-derived road categories for{' '}
            <span className="font-semibold text-navy-950">
              {routeData.routeTitle} ({routeData.travelModeLabel})
            </span>
            {activeAnalysis.corridorName ? ` · Corridor: ${activeAnalysis.corridorName}` : ''}.
          </p>
        </div>

        {onRefreshRoadData && (
          <button
            type="button"
            onClick={onRefreshRoadData}
            disabled={isRefreshing}
            className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl border border-blue-200 bg-blue-50/70 px-4 py-2 text-xs font-semibold text-blue-900 whitespace-nowrap shrink-0 transition-colors duration-150 hover:bg-blue-100/80 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 cursor-pointer"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 shrink-0 ${isRefreshing ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>{isRefreshing ? 'Refreshing Road Data...' : 'Refresh Road Data'}</span>
          </button>
        )}
      </div>

      {/* Selected Route Summary Strip */}
      <dl className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3">
          <dt className="text-xs font-medium text-slate-500">Dominant Road Type</dt>
          <dd
            className={`mt-1.5 text-sm font-bold ${
              activeAnalysis.available && activeAnalysis.dominantCategory
                ? 'text-navy-950'
                : 'text-slate-600'
            }`}
          >
            {activeAnalysis.available && activeAnalysis.dominantCategory
              ? activeAnalysis.dominantCategory
              : 'Unavailable'}
          </dd>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3">
          <dt className="text-xs font-medium text-slate-500">Detected Road Types</dt>
          <dd className="mt-1.5 text-xs font-semibold text-navy-950 break-words">
            {activeAnalysis.available && activeAnalysis.identifiedCategories.length > 0
              ? activeAnalysis.identifiedCategories.join(' · ')
              : 'Unavailable'}
          </dd>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3">
          <dt className="text-xs font-medium text-slate-500">Step Distance Coverage</dt>
          <dd className="mt-1.5 text-sm font-bold text-navy-950 tabular-nums">
            {activeAnalysis.coveragePercent !== null && activeAnalysis.totalStepCount > 0
              ? `${activeAnalysis.coveragePercent.toFixed(1)}% (${activeAnalysis.recognizedStepCount}/${activeAnalysis.totalStepCount} steps)`
              : 'Unavailable'}
          </dd>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3">
          <dt className="text-xs font-medium text-slate-500">ML Model road_type Input</dt>
          <dd
            className={`mt-1.5 text-xs font-bold ${
              activeAnalysis.mlModelCategory ? 'text-blue-800' : 'text-slate-600'
            }`}
          >
            {activeAnalysis.mlModelCategory ?? 'Unavailable (Model Imputation)'}
          </dd>
        </div>
      </dl>

      {/* Unavailable or Partial Coverage Status Banner */}
      {!isSufficient && (
        <div
          role="status"
          className={`mt-4 flex items-start gap-2.5 rounded-xl border px-4 py-3 text-xs leading-relaxed ${
            isPartial
              ? 'border-amber-200 bg-amber-50/75 text-amber-950'
              : 'border-slate-200 bg-slate-50/85 text-slate-700'
          }`}
        >
          <AlertCircle
            className={`mt-0.5 h-4 w-4 shrink-0 ${
              isPartial ? 'text-amber-700' : 'text-slate-500'
            }`}
            aria-hidden="true"
          />
          <div>
            <p className="font-semibold">
              {isPartial
                ? 'Road Proportions Unavailable (Insufficient Distance Coverage)'
                : 'Road Type Information Unavailable'}
            </p>
            <p className="mt-0.5">{activeAnalysis.sufficiencyReason}</p>
          </div>
        </div>
      )}

      {/* 5-Category Road Type Breakdown Cards */}
      <div className="mt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h5 className="text-xs font-bold text-navy-950">
            Road Category Breakdown for {routeData.routeTitle}
          </h5>
          <span className="text-[11px] text-slate-500 tabular-nums">
            {activeAnalysis.proportionsAvailable
              ? `Measured across ${formatMeters(activeAnalysis.measuredDistanceMeters)}`
              : 'Proportions shown only when step coverage reaches 40%+'}
          </span>
        </div>

        <div className="mt-2.5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {activeAnalysis.categories.map((item) => {
            const meta = CATEGORY_METADATA[item.category];
            const CategoryIcon = meta.Icon;
            const hasStepPresence = item.stepCount > 0 || item.distanceMeters > 0;
            const pctText =
              activeAnalysis.proportionsAvailable && item.proportionPercent !== null
                ? `${item.proportionPercent.toFixed(1)}%`
                : 'Unavailable';
            const barWidthPercent =
              activeAnalysis.proportionsAvailable && item.proportionPercent !== null
                ? Math.max(0, Math.min(100, item.proportionPercent))
                : 0;

            return (
              <article
                key={item.category}
                className={`flex flex-col justify-between rounded-xl border p-3.5 ${
                  hasStepPresence && activeAnalysis.available
                    ? `${meta.borderClass} ${meta.bgClass}`
                    : 'border-slate-200 bg-white'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-navy-950">
                      <CategoryIcon
                        className={`h-3.5 w-3.5 shrink-0 ${
                          hasStepPresence ? meta.textClass : 'text-slate-400'
                        }`}
                        aria-hidden="true"
                      />
                      <span>{item.category}</span>
                    </span>
                    <span
                      className={`text-xs font-bold tabular-nums ${
                        activeAnalysis.proportionsAvailable && item.proportionPercent !== null
                          ? item.proportionPercent > 0
                            ? meta.textClass
                            : 'text-slate-400'
                          : 'text-slate-500'
                      }`}
                    >
                      {pctText}
                    </span>
                  </div>

                  {/* Proportion Bar */}
                  <div
                    className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200/80"
                    aria-hidden="true"
                  >
                    <div
                      className={`h-full rounded-full transition-all duration-200 ${meta.barClass}`}
                      style={{ width: `${barWidthPercent}%` }}
                    />
                  </div>

                  <p className="mt-2 text-[11px] leading-relaxed text-slate-600">
                    {meta.subtitle}
                  </p>
                </div>

                <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-200/70 pt-2 text-[11px] text-slate-500 tabular-nums">
                  <span>
                    {item.stepCount > 0
                      ? `${item.stepCount} ${item.stepCount === 1 ? 'step' : 'steps'}`
                      : activeAnalysis.available
                        ? '0 steps'
                        : 'Unavailable'}
                  </span>
                  <span>
                    {item.distanceMeters > 0
                      ? formatMeters(item.distanceMeters)
                      : activeAnalysis.proportionsAvailable
                        ? '0 m'
                        : 'Unavailable'}
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      </div>

      {/* All Alternative Routes Road Type Comparison */}
      {alternativeAnalyses.length > 0 && (
        <div className="mt-5 rounded-xl border border-slate-200/80 bg-[#F4F8FF]/55 p-4">
          <div>
            <h5 className="text-xs font-bold text-navy-950">
              Road Types Across All Route Options ({alternativeAnalyses.length})
            </h5>
            <p className="mt-0.5 text-[11px] text-slate-600">
              Select any route option below to inspect its road breakdown and synchronize map
              highlights.
            </p>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {alternativeAnalyses.map(({ option, analysis }) => {
              const isSelected = option.index === selectedRouteIndex;
              const nonZeroItems = analysis.categories.filter(
                (c) => (c.proportionPercent ?? 0) > 0 || c.stepCount > 0
              );

              return (
                <button
                  key={option.structuredData.routeId}
                  type="button"
                  onClick={() => onSelectRoute?.(option.index)}
                  aria-pressed={isSelected}
                  className={`flex min-h-[44px] flex-col justify-between rounded-xl border p-3.5 text-left transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 ${
                    isSelected
                      ? 'border-blue-700 bg-white ring-2 ring-blue-700/15 shadow-xs'
                      : 'border-slate-200 bg-white hover:border-blue-300'
                  }`}
                >
                  <div className="w-full min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <span className="inline-flex min-w-0 items-center gap-1.5 text-xs font-bold text-navy-950">
                        {isSelected && (
                          <CheckCircle2
                            className="h-3.5 w-3.5 text-blue-700 shrink-0"
                            aria-hidden="true"
                          />
                        )}
                        <span className="truncate">{option.title}</span>
                      </span>
                      <span className="text-[11px] font-semibold text-blue-800 shrink-0">
                        {analysis.available && analysis.dominantCategory
                          ? analysis.dominantCategory
                          : 'Unavailable'}
                      </span>
                    </div>

                    {option.description && (
                      <p className="mt-0.5 truncate text-[11px] text-slate-500">
                        via {option.description}
                      </p>
                    )}

                    {analysis.available && nonZeroItems.length > 0 ? (
                      <ul className="mt-2.5 space-y-1 border-t border-slate-100 pt-2 text-[11px] text-slate-700">
                        {nonZeroItems.slice(0, 4).map((c) => (
                          <li
                            key={c.category}
                            className="flex items-center justify-between gap-2 tabular-nums"
                          >
                            <span className="truncate">{c.category}</span>
                            <span className="font-semibold text-navy-950 shrink-0">
                              {analysis.proportionsAvailable && c.proportionPercent !== null
                                ? `${c.proportionPercent.toFixed(1)}%`
                                : `${c.stepCount} ${c.stepCount === 1 ? 'step' : 'steps'}`}
                            </span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-2.5 border-t border-slate-100 pt-2 text-[11px] font-medium text-slate-500">
                        Road type details: Unavailable
                      </p>
                    )}
                  </div>

                  <p className="mt-2.5 text-[11px] text-slate-500">
                    ML road_type:{' '}
                    <span className="font-semibold text-slate-700">
                      {analysis.mlModelCategory ?? 'Unavailable'}
                    </span>
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* ML Mapping & Honesty Footer */}
      <div className="mt-4 space-y-2 rounded-xl border border-slate-200/80 bg-slate-50/80 px-4 py-3 text-xs leading-relaxed text-slate-600">
        <p className="flex items-start gap-2">
          <Brain className="mt-0.5 h-4 w-4 shrink-0 text-indigo-700" aria-hidden="true" />
          <span>
            <strong className="font-semibold text-navy-950">ML Model Road Input:</strong>{' '}
            {activeAnalysis.mlMappingNote} The pre-trained Random Forest model (
            <code className="rounded bg-slate-200/70 px-1 py-0.5 text-[11px]">
              models/saferoute_model.joblib
            </code>
            ) is never modified or retrained at runtime.
          </span>
        </p>
        <p className="flex items-start gap-2 text-[11px] text-slate-500">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-700" aria-hidden="true" />
          <span>
            Source: {activeAnalysis.sourceLabel} &middot; Updated {formattedUpdatedTime}. Missing or
            unclassifiable segments remain marked <strong className="text-slate-700">Other / Unknown</strong>{' '}
            or <strong className="text-slate-700">Unavailable</strong> without invented guesses.
          </span>
        </p>
      </div>
    </section>
  );
}
