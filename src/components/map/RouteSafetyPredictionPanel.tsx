import {
  AlertCircle,
  AlertTriangle,
  Brain,
  CheckCircle2,
  Database,
  Loader2,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { useMemo } from 'react';
import type { SelectedLocation } from '@/src/types/location';
import type { ComputedRouteOption } from '@/src/types/route';
import {
  type SafetyPredictionSuccessResponse,
  type SafetyPredictionUnavailableResponse,
  type SafetyRiskCategory,
  buildSafetyPredictionPayload,
  getFeatureProvenanceRows,
} from '@/src/types/safetyPrediction';
import type { RouteWeatherSuccessResponse } from '@/src/types/weather';

interface RouteSafetyPredictionPanelProps {
  activeRoute: ComputedRouteOption;
  startLocation: SelectedLocation;
  destinationLocation: SelectedLocation;
  weatherData?: RouteWeatherSuccessResponse | null;
  isPredicting: boolean;
  prediction: SafetyPredictionSuccessResponse | null;
  unavailableState: SafetyPredictionUnavailableResponse | null;
  predictionError: string | null;
  onRequestPrediction: () => void;
}

const RISK_STYLES: Record<
  SafetyRiskCategory,
  {
    container: string;
    heading: string;
    icon: typeof ShieldCheck;
  }
> = {
  Low: {
    container: 'border-green-200 bg-green-50/75 text-green-950',
    heading: 'text-green-800',
    icon: ShieldCheck,
  },
  Moderate: {
    container: 'border-orange-200 bg-orange-50/75 text-orange-950',
    heading: 'text-orange-800',
    icon: AlertTriangle,
  },
  High: {
    container: 'border-red-200 bg-red-50/75 text-red-950',
    heading: 'text-red-800',
    icon: ShieldAlert,
  },
};

export function RouteSafetyPredictionPanel({
  activeRoute,
  startLocation,
  destinationLocation,
  weatherData = null,
  isPredicting,
  prediction,
  unavailableState,
  predictionError,
  onRequestPrediction,
}: RouteSafetyPredictionPanelProps) {
  const preparedPayload = useMemo(
    () =>
      buildSafetyPredictionPayload(activeRoute, startLocation, destinationLocation, weatherData),
    [activeRoute, startLocation, destinationLocation, weatherData]
  );

  const featureRows = useMemo(
    () => getFeatureProvenanceRows(preparedPayload, weatherData),
    [preparedPayload, weatherData]
  );

  const realCount = featureRows.filter((row) => row.source === 'real').length;
  const unavailableCount = featureRows.filter((row) => row.source === 'unavailable').length;

  return (
    <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50/60 p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700">
            <Brain className="h-3.5 w-3.5" aria-hidden="true" />
            <span>ML Safety Prediction Backend</span>
          </p>
          <h4 className="mt-1 font-display text-base font-bold text-navy-950">
            Structured Route Features for {activeRoute.title}
          </h4>
          <p className="mt-0.5 text-xs text-slate-600">
            <span className="font-medium text-navy-900">{realCount} real inputs</span> from
            Open-Meteo, Google Maps &amp; local time &middot;{' '}
            <span className="font-medium text-slate-700">{unavailableCount} unavailable</span>{' '}
            (never invented)
          </p>
        </div>

        <button
          type="button"
          onClick={onRequestPrediction}
          disabled={isPredicting}
          className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-navy-900 px-4 py-2.5 text-xs font-semibold text-white whitespace-nowrap shrink-0 shadow-xs transition-colors duration-150 hover:bg-navy-800 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-900 cursor-pointer"
        >
          {isPredicting ? (
            <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />
          ) : (
            <Brain className="h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          <span>{isPredicting ? 'Checking Trained Model...' : 'Predict Route Safety'}</span>
        </button>
      </div>

      {/* Feature Provenance Matrix */}
      <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
        {featureRows.map((row) => {
          const isReal = row.source === 'real';

          return (
            <div
              key={row.key}
              className={`rounded-lg border px-3 py-2.5 text-xs ${
                isReal
                  ? 'border-blue-200/80 bg-white'
                  : 'border-slate-200/80 bg-white/60 text-slate-500'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-navy-950">{row.label}</span>
                <span
                  className={`text-[11px] font-medium ${
                    isReal ? 'text-blue-700' : 'text-slate-400'
                  }`}
                >
                  {isReal ? 'Real' : row.source === 'synthetic' ? 'Synthetic' : 'Unavailable'}
                </span>
              </div>
              <p
                className={`mt-1 truncate tabular-nums ${
                  isReal ? 'font-medium text-slate-800' : 'text-slate-400'
                }`}
                title={row.displayValue}
              >
                {row.displayValue}
              </p>
            </div>
          );
        })}
      </div>

      <p className="mt-3 inline-flex items-start gap-1.5 text-[11px] leading-relaxed text-slate-500">
        <Database className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
        <span>
          Open-Meteo live weather, Google Maps driving traffic, road/pedestrian map cues, and
          local day/night time are connected when valid. Physical street lighting, crowd density,
          and historical crime incidents remain marked unavailable until connected to verified
          datasets.
        </span>
      </p>

      {/* Valid Prediction Result (ONLY rendered when a real trained ML model responds) */}
      {prediction && (() => {
        const style = RISK_STYLES[prediction.riskCategory];
        const RiskIcon = style.icon;
        const probabilityPercent = `${(prediction.riskProbability * 100).toFixed(1)}%`;
        const formattedTimestamp = new Date(prediction.predictionTimestamp).toLocaleString();

        return (
          <div className={`mt-4 rounded-xl border p-4 ${style.container}`} role="status">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2.5">
                <RiskIcon className={`h-5 w-5 shrink-0 ${style.heading}`} aria-hidden="true" />
                <div>
                  <p className={`text-sm font-bold ${style.heading}`}>
                    Predicted Risk: {prediction.riskCategory} Risk
                  </p>
                  <p className="text-xs opacity-90">
                    Risk Probability:{' '}
                    <span className="font-semibold tabular-nums">{probabilityPercent}</span>
                  </p>
                </div>
              </div>

              <div className="text-xs opacity-85 sm:text-right">
                <p>
                  Model: <span className="font-semibold">{prediction.modelName}</span>
                </p>
                <p className="tabular-nums">Predicted at {formattedTimestamp}</p>
              </div>
            </div>

            {prediction.dataNotice && (
              <p className="mt-3 border-t border-current/15 pt-2.5 text-[11px] leading-relaxed opacity-85">
                {prediction.dataNotice}
              </p>
            )}
          </div>
        );
      })()}

      {/* Honest Model Unavailable Response */}
      {unavailableState && !prediction && (
        <div
          role="status"
          className="mt-4 rounded-xl border border-amber-200 bg-amber-50/85 p-4 text-xs text-amber-950"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
            <div className="space-y-1.5">
              <p className="font-semibold text-amber-950">
                ML Safety Prediction Unavailable (No Trained Model Loaded)
              </p>
              <p className="leading-relaxed text-amber-900">{unavailableState.details}</p>
              {unavailableState.missingArtifacts.length > 0 && (
                <p className="text-amber-900">
                  <span className="font-semibold">Missing artifacts:</span>{' '}
                  {unavailableState.missingArtifacts.join(', ')}
                </p>
              )}
              <p className="inline-flex items-center gap-1 text-emerald-800 font-medium">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  Backend API validated {unavailableState.featureAudit.realFeatures.length} real
                  route features and rejected invented scores.
                </span>
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Request Validation / Network Error */}
      {predictionError && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-900"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
          <span>{predictionError}</span>
        </div>
      )}
    </div>
  );
}
