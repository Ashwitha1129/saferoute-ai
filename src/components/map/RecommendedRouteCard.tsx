import {
  AlertCircle,
  Award,
  Clock,
  Info,
  Loader2,
  Navigation,
  Route as RouteIcon,
} from 'lucide-react';
import { RISK_VISUAL_STYLES } from '@/src/types/safetyPrediction';
import type { RouteRecommendationResult } from '@/src/utils/routeRecommendation';

interface RecommendedRouteCardProps {
  recommendation: RouteRecommendationResult | null;
  isPredicting: boolean;
  hasRoutes: boolean;
  selectedRouteIndex: number;
  onViewRecommendedRoute: (routeIndex: number) => void;
}

export function RecommendedRouteCard({
  recommendation,
  isPredicting,
  hasRoutes,
  selectedRouteIndex,
  onViewRecommendedRoute,
}: RecommendedRouteCardProps) {
  if (!hasRoutes) {
    return null;
  }

  if (!recommendation) {
    return (
      <section
        aria-label="Recommended Route"
        className="mt-5 rounded-xl border border-slate-200 bg-slate-50/80 p-5"
      >
        <div className="flex items-start gap-3">
          {isPredicting ? (
            <Loader2
              className="mt-0.5 h-5 w-5 animate-spin text-blue-700 shrink-0"
              aria-hidden="true"
            />
          ) : (
            <AlertCircle
              className="mt-0.5 h-5 w-5 text-slate-500 shrink-0"
              aria-hidden="true"
            />
          )}
          <div>
            <p className="text-xs font-semibold text-blue-700">Recommended Route</p>
            <h4 className="mt-0.5 font-display text-base font-bold text-navy-950">
              {isPredicting
                ? 'Analyzing routes for safety recommendation...'
                : 'Safety recommendation unavailable'}
            </h4>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              {isPredicting
                ? 'Waiting for valid ML predictions across all available routes before recommending a route.'
                : 'Valid ML safety predictions are not available for all routes yet, so no safety-based route recommendation is shown.'}
            </p>
          </div>
        </div>
      </section>
    );
  }

  const { recommendedRoute, prediction, reasons } = recommendation;
  const riskStyle = RISK_VISUAL_STYLES[prediction.riskCategory];
  const isAlreadySelected = recommendedRoute.index === selectedRouteIndex;

  return (
    <section
      aria-label="Recommended Route"
      className="mt-5 rounded-xl border border-navy-900/15 bg-[#F4F8FF]/80 p-4 sm:p-5 shadow-xs"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700">
              <Award className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Recommended Route</span>
            </span>

            <span
              className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-semibold ${riskStyle.badgeClass}`}
            >
              <span className={`h-2 w-2 rounded-full ${riskStyle.dotClass}`} aria-hidden="true" />
              <span>{riskStyle.label}</span>
            </span>
          </div>

          <h4 className="font-display text-lg font-bold text-navy-950 break-words">
            {recommendedRoute.title}
            {recommendedRoute.description ? ` via ${recommendedRoute.description}` : ''}
          </h4>
        </div>

        <button
          type="button"
          onClick={() => onViewRecommendedRoute(recommendedRoute.index)}
          className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-navy-900 px-4 py-2.5 text-xs font-semibold text-white whitespace-nowrap shrink-0 shadow-xs transition-colors duration-150 hover:bg-navy-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-900 cursor-pointer"
        >
          <Navigation className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>
            {isAlreadySelected ? 'Recommended Route Selected' : 'View Recommended Route'}
          </span>
        </button>
      </div>

      {/* Key Metrics */}
      <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-lg border border-slate-200/80 bg-white px-3 py-2.5">
          <dt className="text-xs text-slate-500">Predicted Risk</dt>
          <dd className={`mt-0.5 text-sm font-bold ${riskStyle.textClass}`}>
            {riskStyle.label}
          </dd>
        </div>

        <div className="rounded-lg border border-slate-200/80 bg-white px-3 py-2.5">
          <dt className="text-xs text-slate-500">Risk Probability</dt>
          <dd className="mt-0.5 text-sm font-bold text-navy-950 tabular-nums">
            {(prediction.riskProbability * 100).toFixed(1)}%
          </dd>
        </div>

        <div className="rounded-lg border border-slate-200/80 bg-white px-3 py-2.5">
          <dt className="text-xs text-slate-500">Distance</dt>
          <dd className="mt-0.5 inline-flex items-center gap-1.5 text-sm font-bold text-navy-950 tabular-nums">
            <RouteIcon className="h-3.5 w-3.5 text-slate-500 shrink-0" aria-hidden="true" />
            <span>{recommendedRoute.distanceText}</span>
          </dd>
        </div>

        <div className="rounded-lg border border-slate-200/80 bg-white px-3 py-2.5">
          <dt className="text-xs text-slate-500">Estimated Travel Time</dt>
          <dd className="mt-0.5 inline-flex items-center gap-1.5 text-sm font-bold text-navy-950 tabular-nums">
            <Clock className="h-3.5 w-3.5 text-blue-700 shrink-0" aria-hidden="true" />
            <span>{recommendedRoute.durationText}</span>
          </dd>
        </div>
      </dl>

      {/* Reasons for Recommendation */}
      <div className="mt-4 rounded-lg border border-slate-200/80 bg-white px-4 py-3">
        <p className="text-xs font-semibold text-navy-950">Reasons for Recommendation</p>
        <ul className="mt-1.5 space-y-1 text-xs leading-relaxed text-slate-700">
          {reasons.map((reason, idx) => (
            <li key={idx}>&bull; {reason}</li>
          ))}
        </ul>
      </div>

      {/* Honest Disclaimer */}
      <p className="mt-3 flex items-start gap-1.5 text-[11px] leading-relaxed text-slate-600">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-700" aria-hidden="true" />
        <span>
          This recommendation is based on the ML model&apos;s estimated risk (trained on synthetic
          data), not verified real-world safety. The lowest predicted risk route is not guaranteed to
          be safe.
        </span>
      </p>
    </section>
  );
}
