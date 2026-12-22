import type { SelectedLocation } from '@/src/types/location';
import type { ComputedRouteOption, SupportedTravelMode } from '@/src/types/route';
import type { RouteWeatherSuccessResponse } from '@/src/types/weather';
import {
  analyzeLightingAndDayNight,
  analyzePedestrianInfrastructureFromRoute,
  analyzeRoadCategoriesFromRoute,
} from '@/src/utils/routeMapSignals';

export type FeatureDataSource = 'real' | 'synthetic' | 'unavailable';

export type SafetyRiskCategory = 'Low' | 'Moderate' | 'High';

export interface NumericFeatureInput {
  value: number | null;
  source: FeatureDataSource;
}

export interface CategoricalFeatureInput {
  value: string | null;
  source: FeatureDataSource;
}

export interface TimeOfTravelInput {
  value: string | null;
  hourOfDay: number | null;
  isNight: boolean | null;
  isWeekend: boolean | null;
  source: FeatureDataSource;
}

export interface RouteSafetyFeaturesPayload {
  travelTimeMinutes: NumericFeatureInput;
  distanceKm: NumericFeatureInput;
  roadType: CategoricalFeatureInput;
  roadConnectivity: NumericFeatureInput;
  roadDensity: NumericFeatureInput;
  roadQuality: CategoricalFeatureInput;
  lightingConditions: CategoricalFeatureInput;
  weatherConditions: CategoricalFeatureInput;
  trafficLevel: CategoricalFeatureInput;
  crowdLevel: CategoricalFeatureInput;
  historicalIncidentInfo: NumericFeatureInput;
  pedestrianInfrastructure: CategoricalFeatureInput;
  emergencyAccessScore: NumericFeatureInput;
  timeOfTravel: TimeOfTravelInput;
}

export interface PredictSafetyRequestPayload {
  routeId: string;
  origin: {
    label: string;
    lat: number;
    lng: number;
  };
  destination: {
    label: string;
    lat: number;
    lng: number;
  };
  travelMode: SupportedTravelMode;
  features: RouteSafetyFeaturesPayload;
}

export interface FeatureAuditSummary {
  realFeatures: string[];
  syntheticFeatures: string[];
  missingFeatures: string[];
}

export interface ModelExplanationFactor {
  featureKey: string;
  label: string;
  description: string;
  rawValue: string | number | null;
  availability: 'observed' | 'unavailable';
  contribution: number;
  direction: 'increases_risk' | 'decreases_risk' | 'neutral' | 'unavailable';
  explanation: string;
}

export interface ModelExplanationSummary {
  method: string;
  treeCount: number;
  baselineRiskScore: number;
  predictedRiskScore: number;
  howModelWorks: string;
  factors: ModelExplanationFactor[];
}

export interface SafetyPredictionSuccessResponse {
  status: 'predicted';
  routeId: string;
  riskCategory: SafetyRiskCategory;
  riskProbability: number;
  expectedRiskScore?: number;
  classProbabilities?: Record<string, number>;
  modelName: string;
  syntheticModel?: boolean;
  dataNotice?: string;
  predictionTimestamp: string;
  explanationSummary?: ModelExplanationSummary;
  featureAudit: FeatureAuditSummary;
}

export interface SafetyPredictionUnavailableResponse {
  status: 'model_unavailable';
  code: string;
  error: string;
  details: string;
  missingArtifacts: string[];
  checkedPaths?: string[];
  featureAudit: FeatureAuditSummary;
  timestamp: string;
}

export interface SafetyPredictionErrorResponse {
  status: 'invalid_request' | 'prediction_failed';
  code: string;
  error: string;
  validationErrors?: string[];
  timestamp: string;
}

export type SafetyPredictionApiResponse =
  | SafetyPredictionSuccessResponse
  | SafetyPredictionUnavailableResponse
  | SafetyPredictionErrorResponse;

export interface ModelStatusResponse {
  status: 'ready' | 'model_unavailable';
  modelAvailable: boolean;
  modelName: string | null;
  modelFormat: string | null;
  missingArtifacts: string[];
  details: string;
  timestamp: string;
}

export interface FeatureDisplayRow {
  key: string;
  label: string;
  displayValue: string;
  source: FeatureDataSource;
  note?: string;
}

export interface RiskVisualStyle {
  label: string;
  strokeHex: string;
  cardBorderClass: string;
  cardActiveClass: string;
  badgeClass: string;
  dotClass: string;
  textClass: string;
}

export const RISK_VISUAL_STYLES: Record<SafetyRiskCategory, RiskVisualStyle> = {
  Low: {
    label: 'Low Risk',
    strokeHex: '#16A34A',
    cardBorderClass: 'border-green-300 hover:border-green-400',
    cardActiveClass: 'border-green-600 bg-green-50/75 ring-2 ring-green-600/20 shadow-xs',
    badgeClass: 'border-green-200 bg-green-100 text-green-900',
    dotClass: 'bg-green-600',
    textClass: 'text-green-800',
  },
  Moderate: {
    label: 'Moderate Risk',
    strokeHex: '#EA580C',
    cardBorderClass: 'border-orange-300 hover:border-orange-400',
    cardActiveClass: 'border-orange-600 bg-orange-50/75 ring-2 ring-orange-600/20 shadow-xs',
    badgeClass: 'border-orange-200 bg-orange-100 text-orange-900',
    dotClass: 'bg-orange-600',
    textClass: 'text-orange-800',
  },
  High: {
    label: 'High Risk',
    strokeHex: '#DC2626',
    cardBorderClass: 'border-red-300 hover:border-red-400',
    cardActiveClass: 'border-red-600 bg-red-50/75 ring-2 ring-red-600/20 shadow-xs',
    badgeClass: 'border-red-200 bg-red-100 text-red-900',
    dotClass: 'bg-red-600',
    textClass: 'text-red-800',
  },
};

export function getRoutePredictionKey(routeOption: ComputedRouteOption): string {
  return routeOption.structuredData.routeId;
}

export interface RankedRouteComparisonItem {
  option: ComputedRouteOption;
  routeKey: string;
  prediction: SafetyPredictionSuccessResponse | null;
  riskRank: number | null;
  isLowestPredictedRisk: boolean;
}

const RANK_BY_CATEGORY: Record<SafetyRiskCategory, number> = {
  Low: 0,
  Moderate: 1,
  High: 2,
};

function getComparableRiskValue(prediction: SafetyPredictionSuccessResponse): number {
  if (prediction.riskCategory === 'Low' && prediction.classProbabilities) {
    const lowProb = prediction.classProbabilities.Low;
    if (typeof lowProb === 'number' && Number.isFinite(lowProb)) {
      return Number(Math.max(0, 1 - lowProb).toFixed(4));
    }
  }
  return prediction.riskProbability;
}

export function rankRoutesByPredictedSafety(
  routes: ComputedRouteOption[],
  predictionsByRouteId: Record<string, SafetyPredictionSuccessResponse>
): RankedRouteComparisonItem[] {
  const items = routes.map((option) => {
    const routeKey = getRoutePredictionKey(option);
    const prediction = predictionsByRouteId[routeKey] ?? null;
    return { option, routeKey, prediction };
  });

  const predicted = items.filter(
    (item): item is { option: ComputedRouteOption; routeKey: string; prediction: SafetyPredictionSuccessResponse } =>
      item.prediction !== null
  );
  const unpredicted = items.filter((item) => item.prediction === null);

  predicted.sort((a, b) => {
    const catDiff =
      RANK_BY_CATEGORY[a.prediction.riskCategory] - RANK_BY_CATEGORY[b.prediction.riskCategory];
    if (catDiff !== 0) return catDiff;

    const probDiff = getComparableRiskValue(a.prediction) - getComparableRiskValue(b.prediction);
    if (Math.abs(probDiff) > 1e-4) return probDiff;

    const durA =
      typeof a.option.durationMillis === 'number' && Number.isFinite(a.option.durationMillis)
        ? a.option.durationMillis
        : Number.POSITIVE_INFINITY;
    const durB =
      typeof b.option.durationMillis === 'number' && Number.isFinite(b.option.durationMillis)
        ? b.option.durationMillis
        : Number.POSITIVE_INFINITY;
    if (durA !== durB) return durA - durB;

    return a.option.index - b.option.index;
  });

  return [
    ...predicted.map((item, idx) => ({
      ...item,
      riskRank: idx + 1,
      isLowestPredictedRisk: idx === 0,
    })),
    ...unpredicted.map((item) => ({
      ...item,
      riskRank: null,
      isLowestPredictedRisk: false,
    })),
  ];
}

const WEATHER_CONDITION_TO_MODEL: Record<string, string> = {
  storm: 'Storm',
  fog: 'Fog',
  rain: 'Rain',
  cloudy: 'Cloudy',
  clear: 'Clear',
};

const WEATHER_SEVERITY_RANK: Record<string, number> = {
  Storm: 5,
  Fog: 4,
  Rain: 3,
  Cloudy: 2,
  Clear: 1,
};

/**
 * Maps live Open-Meteo conditionKind values strictly to the 5 weather classes supported by
 * models/saferoute_model.joblib (Clear, Cloudy, Rain, Fog, Storm). Unmapped conditions
 * (e.g. Snow) or missing API readings remain unavailable so nothing is fabricated.
 */
export function mapOpenMeteoWeatherToModelInput(
  weatherData: RouteWeatherSuccessResponse | null | undefined
): CategoricalFeatureInput {
  if (!weatherData || weatherData.status !== 'ok') {
    return { value: null, source: 'unavailable' };
  }

  let bestCategory: string | null = null;
  let bestRank = 0;

  for (const point of weatherData.points) {
    if (!point.available) continue;
    const mapped = WEATHER_CONDITION_TO_MODEL[point.conditionKind];
    if (!mapped) continue;

    const rank = WEATHER_SEVERITY_RANK[mapped] ?? 0;
    if (rank > bestRank) {
      bestRank = rank;
      bestCategory = mapped;
    }
  }

  if (!bestCategory) {
    return { value: null, source: 'unavailable' };
  }

  return { value: bestCategory, source: 'real' };
}

/**
 * Maps live Google Maps Routes API TRAFFIC_AWARE congestion summaries strictly to the
 * 4 traffic classes supported by models/saferoute_model.joblib (Low, Moderate, High, Congested).
 */
export function mapTrafficSummaryToModelInput(
  routeOption: ComputedRouteOption
): CategoricalFeatureInput {
  const { trafficInfo } = routeOption.structuredData;
  if (!trafficInfo.available) {
    return { value: null, source: 'unavailable' };
  }

  switch (trafficInfo.congestionLevel) {
    case 'Low':
      return { value: 'Low', source: 'real' };
    case 'Moderate':
      return { value: 'Moderate', source: 'real' };
    case 'Heavy': {
      const hasTrafficJam = trafficInfo.speedSegmentCounts.trafficJam > 0;
      const severeDelay =
        typeof trafficInfo.delayMinutes === 'number' && trafficInfo.delayMinutes >= 10;
      return {
        value: hasTrafficJam || severeDelay ? 'Congested' : 'High',
        source: 'real',
      };
    }
    default:
      return { value: null, source: 'unavailable' };
  }
}

export function buildSafetyPredictionPayload(
  routeOption: ComputedRouteOption,
  startLocation: SelectedLocation,
  destinationLocation: SelectedLocation,
  weatherData: RouteWeatherSuccessResponse | null = null
): PredictSafetyRequestPayload {
  const now = new Date();
  const lightingAnalysis = analyzeLightingAndDayNight(weatherData, now);
  const roadCategoryAnalysis = analyzeRoadCategoriesFromRoute(routeOption.structuredData);
  const pedestrianAnalysis = analyzePedestrianInfrastructureFromRoute(routeOption.structuredData);

  const weatherInput = mapOpenMeteoWeatherToModelInput(weatherData);
  const trafficInput = mapTrafficSummaryToModelInput(routeOption);

  const travelTimeMinutes =
    typeof routeOption.durationMillis === 'number' &&
    Number.isFinite(routeOption.durationMillis) &&
    routeOption.durationMillis > 0
      ? Number((routeOption.durationMillis / 60000).toFixed(2))
      : null;

  const distanceKm =
    typeof routeOption.distanceMeters === 'number' &&
    Number.isFinite(routeOption.distanceMeters) &&
    routeOption.distanceMeters >= 0
      ? Number((routeOption.distanceMeters / 1000).toFixed(2))
      : null;

  return {
    routeId: getRoutePredictionKey(routeOption),
    origin: {
      label: startLocation.label,
      lat: startLocation.position.lat,
      lng: startLocation.position.lng,
    },
    destination: {
      label: destinationLocation.label,
      lat: destinationLocation.position.lat,
      lng: destinationLocation.position.lng,
    },
    travelMode: routeOption.structuredData.travelMode,
    features: {
      travelTimeMinutes: {
        value: travelTimeMinutes,
        source: travelTimeMinutes !== null ? 'real' : 'unavailable',
      },
      distanceKm: {
        value: distanceKm,
        source: distanceKm !== null ? 'real' : 'unavailable',
      },
      timeOfTravel: {
        value: lightingAnalysis.localTimeIso,
        hourOfDay: lightingAnalysis.hourOfDay,
        isNight: lightingAnalysis.isNight,
        isWeekend: lightingAnalysis.isWeekend,
        source: 'real',
      },
      // Physical streetlight sensors remain unavailable unless connected to a real streetlight telemetry source.
      lightingConditions: { value: null, source: 'unavailable' },
      weatherConditions: weatherInput,
      trafficLevel: trafficInput,
      roadType: roadCategoryAnalysis.mlModelCategory
        ? { value: roadCategoryAnalysis.mlModelCategory, source: 'real' }
        : { value: null, source: 'unavailable' },
      pedestrianInfrastructure: pedestrianAnalysis.mlModelCategory
        ? { value: pedestrianAnalysis.mlModelCategory, source: 'real' }
        : { value: null, source: 'unavailable' },
      // External road-network density/connectivity/surface/crowd/incident feeds remain unavailable until connected.
      roadConnectivity: { value: null, source: 'unavailable' },
      roadDensity: { value: null, source: 'unavailable' },
      roadQuality: { value: null, source: 'unavailable' },
      crowdLevel: { value: null, source: 'unavailable' },
      historicalIncidentInfo: { value: null, source: 'unavailable' },
      emergencyAccessScore: { value: null, source: 'unavailable' },
    },
  };
}

export function getFeatureProvenanceRows(
  payload: PredictSafetyRequestPayload,
  weatherData: RouteWeatherSuccessResponse | null = null
): FeatureDisplayRow[] {
  const { features } = payload;

  const lightingAnalysis = analyzeLightingAndDayNight(
    weatherData,
    new Date(payload.features.timeOfTravel.value ?? Date.now())
  );

  const formattedTime =
    features.timeOfTravel.value !== null && features.timeOfTravel.hourOfDay !== null
      ? `${lightingAnalysis.localTimeFormatted} (${lightingAnalysis.period}${
          features.timeOfTravel.isWeekend ? ', Weekend' : ''
        })`
      : 'Unavailable';

  return [
    {
      key: 'travelTimeMinutes',
      label: 'Travel Time',
      displayValue:
        features.travelTimeMinutes.value !== null
          ? `${features.travelTimeMinutes.value} min`
          : 'Unavailable',
      source: features.travelTimeMinutes.source,
    },
    {
      key: 'distanceKm',
      label: 'Route Distance',
      displayValue:
        features.distanceKm.value !== null ? `${features.distanceKm.value} km` : 'Unavailable',
      source: features.distanceKm.source,
    },
    {
      key: 'timeOfTravel',
      label: 'Time of Travel',
      displayValue: formattedTime,
      source: features.timeOfTravel.source,
    },
    {
      key: 'lightingConditions',
      label: 'Lighting',
      displayValue: features.lightingConditions.value ?? 'Street-light data unavailable',
      source: features.lightingConditions.source,
    },
    {
      key: 'weatherConditions',
      label: 'Weather',
      displayValue: features.weatherConditions.value ?? 'Unavailable',
      source: features.weatherConditions.source,
    },
    {
      key: 'trafficLevel',
      label: 'Traffic Level',
      displayValue: features.trafficLevel.value ?? 'Unavailable',
      source: features.trafficLevel.source,
    },
    {
      key: 'crowdLevel',
      label: 'Crowd Level',
      displayValue: features.crowdLevel.value ?? 'Unavailable',
      source: features.crowdLevel.source,
    },
    {
      key: 'roadType',
      label: 'Road Type',
      displayValue: features.roadType.value ?? 'Unavailable',
      source: features.roadType.source,
    },
    {
      key: 'roadConnectivity',
      label: 'Road Connectivity',
      displayValue:
        features.roadConnectivity.value !== null
          ? String(features.roadConnectivity.value)
          : 'Unavailable',
      source: features.roadConnectivity.source,
    },
    {
      key: 'roadDensity',
      label: 'Road Density',
      displayValue:
        features.roadDensity.value !== null ? String(features.roadDensity.value) : 'Unavailable',
      source: features.roadDensity.source,
    },
    {
      key: 'roadQuality',
      label: 'Road Quality',
      displayValue: features.roadQuality.value ?? 'Unavailable',
      source: features.roadQuality.source,
    },
    {
      key: 'historicalIncidentInfo',
      label: 'Incident History',
      displayValue:
        features.historicalIncidentInfo.value !== null
          ? String(features.historicalIncidentInfo.value)
          : 'Unavailable',
      source: features.historicalIncidentInfo.source,
    },
    {
      key: 'pedestrianInfrastructure',
      label: 'Sidewalks & Crossings',
      displayValue: features.pedestrianInfrastructure.value ?? 'Unavailable',
      source: features.pedestrianInfrastructure.source,
    },
    {
      key: 'emergencyAccessScore',
      label: 'Emergency Access',
      displayValue:
        features.emergencyAccessScore.value !== null
          ? String(features.emergencyAccessScore.value)
          : 'Unavailable',
      source: features.emergencyAccessScore.source,
    },
  ];
}
