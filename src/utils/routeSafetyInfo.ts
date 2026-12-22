import type { StructuredRouteData } from '@/src/types/route';
import {
  type SafetyPredictionSuccessResponse,
  mapOpenMeteoWeatherToModelInput,
  mapTrafficSummaryToModelInput,
} from '@/src/types/safetyPrediction';
import type { RouteWeatherSuccessResponse } from '@/src/types/weather';
import {
  analyzeLightingAndDayNight,
  analyzePedestrianInfrastructureFromRoute,
  analyzeRoadCategoriesFromRoute,
} from '@/src/utils/routeMapSignals';

export type SafetyFactorSourceType =
  | 'api_data'
  | 'map_derived'
  | 'local_time'
  | 'synthetic_ml'
  | 'unavailable';

export type SafetyFactorIconKey =
  | 'lighting'
  | 'weather'
  | 'traffic'
  | 'crowd'
  | 'road_type'
  | 'road_quality'
  | 'road_connectivity'
  | 'incidents'
  | 'pedestrian'
  | 'emergency';

export interface RouteSafetyFactorCardItem {
  id: string;
  label: string;
  description: string;
  displayValue: string;
  sourceType: SafetyFactorSourceType;
  sourceBadgeText: string;
  apiContextNote?: string;
  mlModelHandlingNote: string;
  iconKey: SafetyFactorIconKey;
}

function summarizeLiveWeather(weatherData: RouteWeatherSuccessResponse): {
  summaryText: string;
  detailNote: string;
} | null {
  const validPoints = weatherData.points.filter((pt) => pt.available);
  if (validPoints.length === 0) {
    return null;
  }

  const temps = validPoints
    .map((pt) => pt.temperatureC)
    .filter((t): t is number => t !== null);
  const conditions = Array.from(
    new Set(
      validPoints
        .map((pt) => pt.weatherCondition)
        .filter((cond) => cond && cond !== 'Unavailable')
    )
  );
  const maxRain = validPoints
    .map((pt) => pt.rainMm ?? pt.precipitationMm)
    .filter((r): r is number => r !== null)
    .reduce((max, val) => Math.max(max, val), 0);

  const conditionText = conditions.length > 0 ? conditions.slice(0, 2).join(' / ') : 'Live reading';
  const tempText =
    temps.length > 0
      ? Math.min(...temps) === Math.max(...temps)
        ? `${temps[0].toFixed(1)}°C`
        : `${Math.min(...temps).toFixed(1)}–${Math.max(...temps).toFixed(1)}°C`
      : null;
  const rainText = maxRain > 0 ? `${maxRain.toFixed(1)} mm rain` : '0.0 mm rain';

  const summaryParts = [conditionText, tempText, rainText].filter(Boolean);

  return {
    summaryText: summaryParts.join(' · '),
    detailNote: `Retrieved live from Open-Meteo across ${validPoints.length} sampled coordinate ${
      validPoints.length === 1 ? 'point' : 'points'
    } along ${weatherData.routeId}.`,
  };
}

function buildTrafficDurationContext(routeData: StructuredRouteData): string {
  const { trafficInfo, estimatedDuration } = routeData;
  if (trafficInfo.available) {
    return `${trafficInfo.trafficConditionsSummary} (Google Maps ${estimatedDuration.text} vs. ${estimatedDuration.staticText} baseline).`;
  }
  if (trafficInfo.unavailableReason) {
    return trafficInfo.unavailableReason;
  }
  return 'Google Maps provides route travel duration but does not return a verified road traffic density level for this view.';
}

export function buildRouteSafetyFactorCards(
  routeData: StructuredRouteData,
  weatherData: RouteWeatherSuccessResponse | null,
  prediction: SafetyPredictionSuccessResponse | null
): RouteSafetyFactorCardItem[] {
  const weatherSummary = weatherData ? summarizeLiveWeather(weatherData) : null;
  const weatherMlInput = mapOpenMeteoWeatherToModelInput(weatherData);

  const { trafficInfo } = routeData;
  const trafficMlInput = mapTrafficSummaryToModelInput({
    index: routeData.routeIndex,
    route: {} as google.maps.routes.Route,
    title: routeData.routeTitle,
    description: routeData.roadAndTravelInfo.corridorDescription,
    distanceText: routeData.totalDistance.text,
    durationText: routeData.estimatedDuration.text,
    distanceMeters: routeData.totalDistance.meters,
    durationMillis: routeData.estimatedDuration.millis,
    warnings: routeData.roadAndTravelInfo.warnings,
    structuredData: routeData,
  });

  const lightingAnalysis = analyzeLightingAndDayNight(weatherData);
  const roadAnalysis = analyzeRoadCategoriesFromRoute(routeData);
  const pedestrianAnalysis = analyzePedestrianInfrastructureFromRoute(routeData);

  const mlModelUsed = prediction?.modelName ?? 'Random Forest ML model';
  const mlImputationNote = prediction
    ? `${mlModelUsed} used synthetic training-dataset imputation because live input is unavailable.`
    : 'When ML prediction runs, missing values are handled via synthetic training-dataset imputation (never fabricated as live facts).';

  const routeLabels = routeData.roadAndTravelInfo.routeLabels;

  return [
    {
      id: 'weatherConditions',
      label: 'Weather conditions',
      description: 'Current temperature, sky state, rainfall, and wind affecting visibility and traction.',
      displayValue: weatherSummary ? weatherSummary.summaryText : 'Data unavailable',
      sourceType: weatherSummary ? 'api_data' : 'unavailable',
      sourceBadgeText: weatherSummary ? 'Actual API Data (Open-Meteo)' : 'Data unavailable',
      apiContextNote: weatherSummary
        ? weatherSummary.detailNote
        : 'Live Open-Meteo weather data is unavailable right now; no synthetic values are substituted.',
      mlModelHandlingNote:
        weatherMlInput.value !== null
          ? `${mlModelUsed} received live Open-Meteo weather category "${weatherMlInput.value}" as a real input.`
          : weatherSummary
            ? `Open-Meteo readings were shown above; current weather condition did not match one of the model's 5 trained categories, so training-set imputation was applied.`
            : mlImputationNote,
      iconKey: 'weather',
    },
    {
      id: 'trafficLevels',
      label: 'Traffic levels',
      description: 'Vehicle volume and congestion levels that influence visibility and pedestrian crossing risk.',
      displayValue: trafficInfo.available ? `${trafficInfo.congestionLevel} traffic` : 'Data unavailable',
      sourceType: trafficInfo.available ? 'api_data' : 'unavailable',
      sourceBadgeText: trafficInfo.available
        ? 'Actual API Data (Google Maps Routes)'
        : 'Data unavailable',
      apiContextNote: buildTrafficDurationContext(routeData),
      mlModelHandlingNote:
        trafficMlInput.value !== null
          ? `${mlModelUsed} received live Google Maps traffic level "${trafficMlInput.value}" as a real input.`
          : mlImputationNote,
      iconKey: 'traffic',
    },
    {
      id: 'lightingConditions',
      label: 'Lighting conditions',
      description:
        'Daytime, evening, or nighttime travel period using route local time, sunrise/sunset, and physical street-light availability.',
      displayValue: lightingAnalysis.displaySummary,
      sourceType: 'local_time',
      sourceBadgeText: `${lightingAnalysis.period} · Street-light data unavailable`,
      apiContextNote: lightingAnalysis.detailNote,
      mlModelHandlingNote: `${mlModelUsed} used real local time (${lightingAnalysis.period}, hour ${String(
        lightingAnalysis.hourOfDay
      ).padStart(2, '0')}:00) for time-of-travel inputs, while physical street-light condition remained unavailable (never assumed well-lit during daytime).`,
      iconKey: 'lighting',
    },
    {
      id: 'roadType',
      label: 'Road type',
      description: 'Roadway classification across Highway, Main road, Residential road, Local road, and Other / Unknown.',
      displayValue: roadAnalysis.displayLabel,
      sourceType: roadAnalysis.available ? 'map_derived' : 'unavailable',
      sourceBadgeText: roadAnalysis.available
        ? 'Actual Map Data (Google Maps Routes)'
        : 'Unavailable',
      apiContextNote: roadAnalysis.detailNote,
      mlModelHandlingNote: roadAnalysis.mlMappingNote,
      iconKey: 'road_type',
    },
    {
      id: 'historicalIncidentCount',
      label: 'Historical incident count',
      description: 'Verified past safety or crime incident counts reported near this corridor.',
      displayValue: 'Data unavailable',
      sourceType: 'unavailable',
      sourceBadgeText: 'Data unavailable',
      apiContextNote:
        'No reliable crime or safety-incident database is connected in this environment; SafeRoute AI never invents incident counts.',
      mlModelHandlingNote: mlImputationNote,
      iconKey: 'incidents',
    },
    {
      id: 'pedestrianInfrastructure',
      label: 'Pedestrian infrastructure',
      description: 'Presence of footpaths, sidewalks, marked crossings, and pedestrian advisories from map data.',
      displayValue: pedestrianAnalysis.displayLabel,
      sourceType: pedestrianAnalysis.available ? 'map_derived' : 'unavailable',
      sourceBadgeText: pedestrianAnalysis.available
        ? 'Derived from Map Data (Google Maps)'
        : 'Data unavailable',
      apiContextNote: pedestrianAnalysis.detailNote,
      mlModelHandlingNote: pedestrianAnalysis.mlModelCategory
        ? `${mlModelUsed} received map-derived pedestrian infrastructure signal "${pedestrianAnalysis.mlModelCategory}" as a real input.`
        : mlImputationNote,
      iconKey: 'pedestrian',
    },
    {
      id: 'crowdLevels',
      label: 'Crowd levels',
      description: 'Ambient pedestrian activity and natural foot-traffic presence along the corridor.',
      displayValue: 'Data unavailable',
      sourceType: 'unavailable',
      sourceBadgeText: 'Data unavailable',
      apiContextNote: 'No live pedestrian-density or foot-traffic telemetry API is connected.',
      mlModelHandlingNote: mlImputationNote,
      iconKey: 'crowd',
    },
    {
      id: 'roadQuality',
      label: 'Road quality',
      description: 'Pavement condition, surface maintenance, and physical hazards along the path.',
      displayValue: 'Data unavailable',
      sourceType: 'unavailable',
      sourceBadgeText: 'Data unavailable',
      apiContextNote:
        routeLabels.length > 0
          ? `Route labels returned (${routeLabels.join(', ').replace(/_/g, ' ').toLowerCase()}), but surface quality data is unavailable.`
          : 'Road surface maintenance and pavement condition feeds are not provided by Google Maps.',
      mlModelHandlingNote: mlImputationNote,
      iconKey: 'road_quality',
    },
    {
      id: 'roadConnectivity',
      label: 'Road connectivity',
      description: 'Intersection density and alternative exit paths available along the street network.',
      displayValue: 'Data unavailable',
      sourceType: 'unavailable',
      sourceBadgeText: 'Data unavailable',
      apiContextNote: `Google Maps returned ${routeData.navigationSteps.length} navigation steps, not a normalized street-network connectivity index.`,
      mlModelHandlingNote: mlImputationNote,
      iconKey: 'road_connectivity',
    },
    {
      id: 'emergencyAccessScore',
      label: 'Emergency access score',
      description: 'Estimated proximity and accessibility for emergency response services along the route.',
      displayValue: 'Data unavailable',
      sourceType: 'unavailable',
      sourceBadgeText: 'Data unavailable',
      apiContextNote: 'No emergency-dispatch or hospital-coverage scoring API is connected.',
      mlModelHandlingNote: mlImputationNote,
      iconKey: 'emergency',
    },
  ];
}
