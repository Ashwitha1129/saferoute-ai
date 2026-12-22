import {
  AlertCircle,
  AlertTriangle,
  Brain,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Info,
  Loader2,
  Minus,
  Route as RouteIcon,
  ShieldAlert,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type { ComputedRouteOption } from '@/src/types/route';
import {
  type SafetyPredictionSuccessResponse,
  type SafetyPredictionUnavailableResponse,
  type SafetyRiskCategory,
  rankRoutesByPredictedSafety,
} from '@/src/types/safetyPrediction';

interface RouteComparisonSectionProps {
  routes: ComputedRouteOption[];
  selectedRouteIndex: number;
  onSelectRoute: (index: number) => void;
  isPredicting: boolean;
  predictionsByRouteId: Record<string, SafetyPredictionSuccessResponse>;
  unavailableState: SafetyPredictionUnavailableResponse | null;
  predictionError: string | null;
  onRetryPredictions: () => void;
}

const RISK_VISUALS: Record<
  SafetyRiskCategory,
  {
    label: string;
    boxClass: string;
    textClass: string;
    icon: typeof ShieldCheck;
  }
> = {
  Low: {
    label: 'Low Risk',
    boxClass: 'border-green-200 bg-green-50/80 text-green-900',
    textClass: 'text-green-700',
    icon: ShieldCheck,
  },
  Moderate: {
    label: 'Moderate Risk',
    boxClass: 'border-orange-200 bg-orange-50/80 text-orange-900',
    textClass: 'text-orange-700',
    icon: AlertTriangle,
  },
  High: {
    label: 'High Risk',
    boxClass: 'border-red-200 bg-red-50/80 text-red-900',
    textClass: 'text-red-700',
    icon: ShieldAlert,
  },
};

export function RouteComparisonSection({
  routes,
  selectedRouteIndex,
  onSelectRoute,
  isPredicting,
  predictionsByRouteId,
  unavailableState,
  predictionError,
  onRetryPredictions,
}: RouteComparisonSectionProps) {
  const [expandedExplanationKeys, setExpandedExplanationKeys] = useState<Record<string, boolean>>(
    {}
  );

  const rankedItems = useMemo(
    () => rankRoutesByPredictedSafety(routes, predictionsByRouteId),
    [routes, predictionsByRouteId]
  );

  const predictedCount = Object.keys(predictionsByRouteId).length;

  const toggleExplanation = (routeKey: string) => {
    setExpandedExplanationKeys((prev) => ({
      ...prev,
      [routeKey]: !prev[routeKey],
    }));
  };

  return (
    <div className="mt-6 border-t border-slate-200/80 pt-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700">
            <Brain className="h-3.5 w-3.5" aria-hidden="true" />
            <span>AI Route Safety Comparison &amp; Ranking</span>
          </p>
          <h4 className="mt-1 font-display text-lg font-bold text-navy-950">
            Routes Ranked by Predicted Safety Risk
          </h4>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            Each route is evaluated individually by the trained Random Forest model and ranked from
            lowest predicted risk to highest predicted risk.
          </p>
        </div>

        <button
          type="button"
          onClick={onRetryPredictions}
          disabled={isPredicting || routes.length === 0}
          className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-navy-900 whitespace-nowrap shrink-0 transition-colors duration-150 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 cursor-pointer"
        >
          {isPredicting ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" aria-hidden="true" />
          ) : (
            <Brain className="h-3.5 w-3.5 text-blue-700 shrink-0" aria-hidden="true" />
          )}
          <span>{isPredicting ? 'Analyzing Routes...' : 'Re-run Safety Comparison'}</span>
        </button>
      </div>

      {/* Synthetic-Data Transparency Notice */}
      <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-blue-200/80 bg-[#F4F8FF] px-4 py-3 text-xs leading-relaxed text-slate-700">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" aria-hidden="true" />
        <span>
          <strong className="font-semibold text-navy-950">Synthetic Model Notice:</strong> Route
          safety predictions are produced by a Random Forest model trained on synthetic training
          data (5,000 records) and are <strong>not guarantees of personal safety</strong>.
        </span>
      </div>

      {/* Loading Indicator */}
      {isPredicting && (
        <div
          role="status"
          className="mt-4 flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-4 text-sm text-navy-900"
        >
          <Loader2 className="h-5 w-5 animate-spin text-blue-700 shrink-0" aria-hidden="true" />
          <span>
            Generating ML safety predictions and explanations for all {routes.length}{' '}
            {routes.length === 1 ? 'route' : 'routes'}...
          </span>
        </div>
      )}

      {/* Unavailable ML Model Alert */}
      {!isPredicting && unavailableState && predictedCount === 0 && (
        <div
          role="status"
          className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/85 p-4 text-xs text-amber-950"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
          <div className="space-y-1">
            <p className="font-semibold">ML Safety Predictions Unavailable</p>
            <p className="leading-relaxed text-amber-900">{unavailableState.details}</p>
          </div>
        </div>
      )}

      {/* Error Alert */}
      {!isPredicting && predictionError && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-900"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
          <span>{predictionError}</span>
        </div>
      )}

      {/* Ranked Route Comparison Cards */}
      {!isPredicting && (
        <div className="mt-5 space-y-4">
          {rankedItems.map((item) => {
            const { option, routeKey, prediction, riskRank, isLowestPredictedRisk } = item;
            const isSelectedOnMap = option.index === selectedRouteIndex;
            const isExplanationExpanded = Boolean(expandedExplanationKeys[routeKey]);
            const visual = prediction ? RISK_VISUALS[prediction.riskCategory] : null;
            const RiskIcon = visual?.icon;

            const explanation = prediction?.explanationSummary;
            const observedFactors =
              explanation?.factors.filter((f) => f.availability === 'observed') ?? [];
            const unavailableFactors =
              explanation?.factors.filter((f) => f.availability === 'unavailable') ?? [];

            const increasingFactors = observedFactors.filter(
              (f) => f.direction === 'increases_risk'
            );
            const decreasingFactors = observedFactors.filter(
              (f) => f.direction === 'decreases_risk'
            );
            const neutralFactors = observedFactors.filter((f) => f.direction === 'neutral');

            return (
              <div
                key={routeKey}
                className={`rounded-2xl border transition-all duration-150 ${
                  isSelectedOnMap
                    ? 'border-blue-700 bg-white ring-2 ring-blue-700/15 shadow-xs'
                    : isLowestPredictedRisk
                      ? 'border-emerald-300 bg-emerald-50/15'
                      : 'border-slate-200 bg-white'
                }`}
              >
                <div className="p-4 sm:p-5">
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                    {/* Left: Rank, Route Name, Distance & Travel Time */}
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-2.5">
                        {riskRank !== null && (
                          <span
                            className={`text-xs font-bold tabular-nums ${
                              isLowestPredictedRisk ? 'text-emerald-700' : 'text-slate-600'
                            }`}
                          >
                            #{riskRank}
                            {isLowestPredictedRisk ? ' · Lowest Predicted Risk' : ' Ranked'}
                          </span>
                        )}

                        {isSelectedOnMap && (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700">
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Highlighted on Map</span>
                          </span>
                        )}
                      </div>

                      <div>
                        <h5 className="font-display text-base font-bold text-navy-950">
                          {option.title}
                          {option.description && (
                            <span className="ml-2 text-xs font-medium text-slate-500">
                              via {option.description}
                            </span>
                          )}
                        </h5>
                      </div>

                      <div className="flex flex-wrap items-center gap-4 text-xs text-slate-700">
                        <span className="inline-flex items-center gap-1.5 font-medium tabular-nums">
                          <RouteIcon className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                          <span>Distance: {option.distanceText}</span>
                        </span>
                        <span className="inline-flex items-center gap-1.5 font-medium tabular-nums">
                          <Clock className="h-3.5 w-3.5 text-blue-700" aria-hidden="true" />
                          <span>Est. Time: {option.durationText}</span>
                        </span>
                      </div>
                    </div>

                    {/* Right: Predicted Risk Category, Probability & Select Route Button */}
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center lg:justify-end">
                      {prediction && visual && RiskIcon ? (
                        <div
                          className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 ${visual.boxClass}`}
                        >
                          <RiskIcon
                            className={`h-5 w-5 shrink-0 ${visual.textClass}`}
                            aria-hidden="true"
                          />
                          <div>
                            <p className={`text-xs font-bold ${visual.textClass}`}>
                              {visual.label}
                            </p>
                            <p className="text-xs opacity-90 tabular-nums">
                              Probability:{' '}
                              <span className="font-semibold">
                                {(prediction.riskProbability * 100).toFixed(1)}%
                              </span>
                            </p>
                            {prediction.classProbabilities && (
                              <p className="mt-0.5 text-[11px] opacity-75 tabular-nums">
                                Low {((prediction.classProbabilities.Low ?? 0) * 100).toFixed(0)}%
                                &middot; Mod{' '}
                                {((prediction.classProbabilities.Moderate ?? 0) * 100).toFixed(0)}%
                                &middot; High{' '}
                                {((prediction.classProbabilities.High ?? 0) * 100).toFixed(0)}%
                              </p>
                            )}
                          </div>
                        </div>
                      ) : (
                        <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-500">
                          Prediction unavailable
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={() => onSelectRoute(option.index)}
                        aria-pressed={isSelectedOnMap}
                        className={`inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center rounded-xl px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 cursor-pointer ${
                          isSelectedOnMap
                            ? 'bg-blue-700 text-white'
                            : 'border border-slate-200 bg-white text-navy-950 hover:bg-slate-50'
                        }`}
                      >
                        {isSelectedOnMap ? 'Selected on Map' : 'Select Route'}
                      </button>
                    </div>
                  </div>

                  {/* Step 2: Expand/Collapse "Why this risk level?" */}
                  {prediction && explanation && (
                    <div className="mt-4 border-t border-slate-200/70 pt-3">
                      <button
                        type="button"
                        onClick={() => toggleExplanation(routeKey)}
                        aria-expanded={isExplanationExpanded}
                        className="inline-flex min-h-[44px] flex-wrap items-center gap-x-2 gap-y-0.5 text-left text-xs font-semibold text-navy-900 transition-colors hover:text-blue-700 focus-visible:outline-2 focus-visible:outline-blue-700 cursor-pointer"
                      >
                        {isExplanationExpanded ? (
                          <ChevronUp className="h-4 w-4 text-blue-700" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="h-4 w-4 text-blue-700" aria-hidden="true" />
                        )}
                        <span>Why this risk level?</span>
                        <span className="font-normal text-slate-500">
                          ({observedFactors.length} observed &middot; {unavailableFactors.length}{' '}
                          unavailable)
                        </span>
                      </button>

                      {isExplanationExpanded && (
                        <div className="mt-3 space-y-4 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 text-xs">
                          {/* How Random Forest Produces Predictions */}
                          <div className="rounded-lg border border-blue-200/70 bg-white p-3.5">
                            <p className="font-semibold text-navy-950">
                              How the Random Forest model produces this prediction
                            </p>
                            <p className="mt-1 leading-relaxed text-slate-600">
                              {explanation.howModelWorks}
                            </p>
                            <div className="mt-2 flex flex-wrap items-center gap-4 text-[11px] text-slate-500 tabular-nums">
                              <span>
                                Method: <strong className="text-slate-700">{explanation.method}</strong>
                              </span>
                              <span>
                                Baseline risk score:{' '}
                                <strong className="text-slate-700">
                                  {(explanation.baselineRiskScore * 100).toFixed(1)} pts
                                </strong>
                              </span>
                              <span>
                                Route predicted risk score:{' '}
                                <strong className="text-navy-950">
                                  {(explanation.predictedRiskScore * 100).toFixed(1)} pts
                                </strong>
                              </span>
                            </div>
                          </div>

                          {/* Observed Model Factors Increasing vs Decreasing Risk */}
                          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                            {/* Increasing Risk */}
                            <div className="rounded-lg border border-rose-200/70 bg-white p-3.5">
                              <p className="inline-flex items-center gap-1.5 font-semibold text-rose-800">
                                <TrendingUp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                <span>Factors Increasing Predicted Risk</span>
                              </p>
                              {increasingFactors.length === 0 ? (
                                <p className="mt-2 text-slate-500">
                                  No observed inputs significantly increased predicted risk relative
                                  to the model baseline.
                                </p>
                              ) : (
                                <ul className="mt-2.5 space-y-2.5">
                                  {increasingFactors.map((factor) => (
                                    <li
                                      key={factor.featureKey}
                                      className="border-t border-slate-100 pt-2 first:border-t-0 first:pt-0"
                                    >
                                      <div className="flex items-center justify-between gap-2">
                                        <span className="font-semibold text-navy-950">
                                          {factor.label}
                                          {factor.rawValue !== null ? `: ${factor.rawValue}` : ''}
                                        </span>
                                        <span className="font-semibold text-rose-700 tabular-nums shrink-0">
                                          +{(factor.contribution * 100).toFixed(1)} pts
                                        </span>
                                      </div>
                                      <p className="mt-0.5 text-[11px] leading-relaxed text-slate-600">
                                        {factor.explanation}
                                      </p>
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </div>

                            {/* Decreasing Risk */}
                            <div className="rounded-lg border border-emerald-200/70 bg-white p-3.5">
                              <p className="inline-flex items-center gap-1.5 font-semibold text-emerald-800">
                                <TrendingDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                <span>Factors Decreasing Predicted Risk</span>
                              </p>
                              {decreasingFactors.length === 0 ? (
                                <p className="mt-2 text-slate-500">
                                  No observed inputs significantly decreased predicted risk relative
                                  to the model baseline.
                                </p>
                              ) : (
                                <ul className="mt-2.5 space-y-2.5">
                                  {decreasingFactors.map((factor) => (
                                    <li
                                      key={factor.featureKey}
                                      className="border-t border-slate-100 pt-2 first:border-t-0 first:pt-0"
                                    >
                                      <div className="flex items-center justify-between gap-2">
                                        <span className="font-semibold text-navy-950">
                                          {factor.label}
                                          {factor.rawValue !== null ? `: ${factor.rawValue}` : ''}
                                        </span>
                                        <span className="font-semibold text-emerald-700 tabular-nums shrink-0">
                                          {(factor.contribution * 100).toFixed(1)} pts
                                        </span>
                                      </div>
                                      <p className="mt-0.5 text-[11px] leading-relaxed text-slate-600">
                                        {factor.explanation}
                                      </p>
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </div>
                          </div>

                          {/* Minimal / Neutral Observed Factors */}
                          {neutralFactors.length > 0 && (
                            <div className="rounded-lg border border-slate-200 bg-white p-3">
                              <p className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                                <Minus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                <span>Observed Factors with Minimal Shift</span>
                              </p>
                              <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1.5 text-[11px] text-slate-600">
                                {neutralFactors.map((factor) => (
                                  <span key={factor.featureKey} className="tabular-nums">
                                    <strong className="text-navy-950">{factor.label}:</strong>{' '}
                                    {factor.rawValue ?? 'Observed'} (
                                    {factor.contribution >= 0 ? '+' : ''}
                                    {(factor.contribution * 100).toFixed(1)} pts)
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* Unavailable Real-World Factors */}
                          {unavailableFactors.length > 0 && (
                            <div className="rounded-lg border border-slate-200 bg-white p-3.5">
                              <p className="font-semibold text-navy-950">
                                Unavailable Safety Inputs (Not Provided by Google Maps)
                              </p>
                              <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500">
                                Because real-world environmental data is not returned by Google Maps
                                routing, these factors are shown as Data unavailable and filled with
                                the training-pipeline baseline rather than invented values:
                              </p>
                              <dl className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                                {unavailableFactors.map((factor) => (
                                  <div
                                    key={factor.featureKey}
                                    className="flex items-center justify-between gap-2 rounded-md border border-slate-200/70 bg-slate-50/70 px-2.5 py-1.5"
                                  >
                                    <dt className="font-medium text-slate-700">{factor.label}</dt>
                                    <dd className="text-[11px] font-medium text-slate-400 shrink-0">
                                      Data unavailable
                                    </dd>
                                  </div>
                                ))}
                              </dl>
                            </div>
                          )}

                          <p className="text-[11px] text-slate-500 tabular-nums">
                            Model: {prediction.modelName} &middot; Predicted at{' '}
                            {new Date(prediction.predictionTimestamp).toLocaleString()}
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
