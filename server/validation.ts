import type {
  CategoricalFeatureInput,
  FeatureAuditSummary,
  FeatureDataSource,
  NumericFeatureInput,
  PredictSafetyRequestPayload,
  PreparedModelFeatureVector,
  RouteEndpointInput,
  RouteSafetyFeaturesInput,
  TimeOfTravelInput,
} from './safetyTypes.ts';

const VALID_SOURCES: ReadonlySet<string> = new Set(['real', 'synthetic', 'unavailable']);

const FEATURE_LABELS: Record<Exclude<keyof RouteSafetyFeaturesInput, 'trafficAndCrowdLevels'>, string> = {
  travelTimeMinutes: 'Travel Time',
  distanceKm: 'Route Distance',
  timeOfTravel: 'Time of Travel',
  lightingConditions: 'Lighting Conditions',
  weatherConditions: 'Weather Conditions',
  trafficLevel: 'Traffic Level',
  crowdLevel: 'Crowd Level',
  roadType: 'Road Type',
  roadConnectivity: 'Road Connectivity',
  roadDensity: 'Road Density',
  roadQuality: 'Road Quality',
  historicalIncidentInfo: 'Incident History',
  pedestrianInfrastructure: 'Pedestrian Infrastructure',
  emergencyAccessScore: 'Emergency Access Score',
};

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isValidLatLng(lat: unknown, lng: unknown): lat is number {
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

function validateEndpoint(
  raw: unknown,
  fieldName: string,
  errors: string[]
): RouteEndpointInput | null {
  if (!isPlainObject(raw)) {
    errors.push(`${fieldName} must be an object with label, lat, and lng.`);
    return null;
  }

  const label = typeof raw.label === 'string' ? raw.label.trim() : '';
  if (!label || label.length > 300) {
    errors.push(`${fieldName}.label must be a non-empty string (max 300 characters).`);
  }

  if (!isValidLatLng(raw.lat, raw.lng)) {
    errors.push(`${fieldName} must include valid finite lat (-90..90) and lng (-180..180).`);
  }

  if (errors.length > 0) {
    return null;
  }

  return {
    label,
    lat: raw.lat as number,
    lng: raw.lng as number,
  };
}

function validateNumericFeature(
  raw: unknown,
  fieldName: string,
  minValue: number,
  errors: string[]
): NumericFeatureInput {
  if (raw === undefined || raw === null) {
    return { value: null, source: 'unavailable' };
  }

  if (!isPlainObject(raw)) {
    errors.push(`features.${fieldName} must be an object with value and source.`);
    return { value: null, source: 'unavailable' };
  }

  const source = raw.source;
  if (typeof source !== 'string' || !VALID_SOURCES.has(source)) {
    errors.push(`features.${fieldName}.source must be 'real', 'synthetic', or 'unavailable'.`);
    return { value: null, source: 'unavailable' };
  }

  if (raw.value === null || raw.value === undefined) {
    return { value: null, source: source as FeatureDataSource };
  }

  if (typeof raw.value !== 'number' || !Number.isFinite(raw.value) || raw.value < minValue) {
    errors.push(
      `features.${fieldName}.value must be null or a finite number >= ${minValue}.`
    );
    return { value: null, source: 'unavailable' };
  }

  if (source === 'unavailable') {
    errors.push(
      `features.${fieldName} cannot provide a numeric value while marked as 'unavailable'.`
    );
    return { value: null, source: 'unavailable' };
  }

  return {
    value: raw.value,
    source: source as FeatureDataSource,
  };
}

function validateCategoricalFeature(
  raw: unknown,
  fieldName: string,
  errors: string[]
): CategoricalFeatureInput {
  if (raw === undefined || raw === null) {
    return { value: null, source: 'unavailable' };
  }

  if (!isPlainObject(raw)) {
    errors.push(`features.${fieldName} must be an object with value and source.`);
    return { value: null, source: 'unavailable' };
  }

  const source = raw.source;
  if (typeof source !== 'string' || !VALID_SOURCES.has(source)) {
    errors.push(`features.${fieldName}.source must be 'real', 'synthetic', or 'unavailable'.`);
    return { value: null, source: 'unavailable' };
  }

  if (raw.value === null || raw.value === undefined) {
    return { value: null, source: source as FeatureDataSource };
  }

  if (typeof raw.value !== 'string' || raw.value.trim().length === 0 || raw.value.length > 100) {
    errors.push(`features.${fieldName}.value must be null or a non-empty string (max 100 chars).`);
    return { value: null, source: 'unavailable' };
  }

  if (source === 'unavailable') {
    errors.push(
      `features.${fieldName} cannot provide a value while marked as 'unavailable'.`
    );
    return { value: null, source: 'unavailable' };
  }

  return {
    value: raw.value.trim(),
    source: source as FeatureDataSource,
  };
}

function validateTimeOfTravel(raw: unknown, errors: string[]): TimeOfTravelInput {
  if (raw === undefined || raw === null) {
    return { value: null, hourOfDay: null, isNight: null, isWeekend: null, source: 'unavailable' };
  }

  if (!isPlainObject(raw)) {
    errors.push('features.timeOfTravel must be an object.');
    return { value: null, hourOfDay: null, isNight: null, isWeekend: null, source: 'unavailable' };
  }

  const source = raw.source;
  if (typeof source !== 'string' || !VALID_SOURCES.has(source)) {
    errors.push("features.timeOfTravel.source must be 'real', 'synthetic', or 'unavailable'.");
    return { value: null, hourOfDay: null, isNight: null, isWeekend: null, source: 'unavailable' };
  }

  const value =
    raw.value === null || raw.value === undefined
      ? null
      : typeof raw.value === 'string' && raw.value.trim().length > 0 && raw.value.length <= 64
        ? raw.value.trim()
        : null;

  if (raw.value !== null && raw.value !== undefined && value === null) {
    errors.push('features.timeOfTravel.value must be null or a valid ISO timestamp string.');
  }

  let hourOfDay: number | null = null;
  if (raw.hourOfDay !== null && raw.hourOfDay !== undefined) {
    if (
      typeof raw.hourOfDay !== 'number' ||
      !Number.isInteger(raw.hourOfDay) ||
      raw.hourOfDay < 0 ||
      raw.hourOfDay > 23
    ) {
      errors.push('features.timeOfTravel.hourOfDay must be null or an integer between 0 and 23.');
    } else {
      hourOfDay = raw.hourOfDay;
    }
  }

  let isNight: boolean | null = null;
  if (raw.isNight !== null && raw.isNight !== undefined) {
    if (typeof raw.isNight !== 'boolean') {
      errors.push('features.timeOfTravel.isNight must be null or a boolean.');
    } else {
      isNight = raw.isNight;
    }
  }

  let isWeekend: boolean | null = null;
  if (raw.isWeekend !== null && raw.isWeekend !== undefined) {
    if (typeof raw.isWeekend !== 'boolean') {
      errors.push('features.timeOfTravel.isWeekend must be null or a boolean.');
    } else {
      isWeekend = raw.isWeekend;
    }
  } else if (value) {
    const parsedDate = new Date(value);
    if (!Number.isNaN(parsedDate.getTime())) {
      const day = parsedDate.getDay();
      isWeekend = day === 0 || day === 6;
    }
  }

  return {
    value,
    hourOfDay,
    isNight,
    isWeekend,
    source: source as FeatureDataSource,
  };
}

export type ValidationResult =
  | { ok: true; data: PredictSafetyRequestPayload }
  | { ok: false; errors: string[] };

const VALID_TRAVEL_MODES: ReadonlySet<string> = new Set([
  'DRIVING',
  'WALKING',
  'BICYCLING',
  'TRANSIT',
]);

export function validateSafetyPredictionRequest(body: unknown): ValidationResult {
  if (!isPlainObject(body)) {
    return { ok: false, errors: ['Request body must be a JSON object.'] };
  }

  const errors: string[] = [];

  const routeId = typeof body.routeId === 'string' ? body.routeId.trim() : '';
  if (!routeId || routeId.length > 64) {
    errors.push('routeId must be a non-empty string (max 64 characters).');
  }

  if (typeof body.travelMode !== 'string' || !VALID_TRAVEL_MODES.has(body.travelMode)) {
    errors.push("travelMode must be 'DRIVING', 'WALKING', 'BICYCLING', or 'TRANSIT'.");
  }

  const originErrors: string[] = [];
  const origin = validateEndpoint(body.origin, 'origin', originErrors);
  errors.push(...originErrors);

  const destErrors: string[] = [];
  const destination = validateEndpoint(body.destination, 'destination', destErrors);
  errors.push(...destErrors);

  if (
    origin &&
    destination &&
    Math.abs(origin.lat - destination.lat) < 1e-6 &&
    Math.abs(origin.lng - destination.lng) < 1e-6
  ) {
    errors.push('origin and destination coordinates cannot be identical.');
  }

  if (!isPlainObject(body.features)) {
    errors.push('features must be an object containing route safety inputs.');
    return { ok: false, errors };
  }

  const rawFeatures = body.features;
  const legacyTrafficCrowd = validateCategoricalFeature(
    rawFeatures.trafficAndCrowdLevels,
    'trafficAndCrowdLevels',
    errors
  );

  const trafficLevel =
    rawFeatures.trafficLevel !== undefined
      ? validateCategoricalFeature(rawFeatures.trafficLevel, 'trafficLevel', errors)
      : legacyTrafficCrowd;

  const crowdLevel =
    rawFeatures.crowdLevel !== undefined
      ? validateCategoricalFeature(rawFeatures.crowdLevel, 'crowdLevel', errors)
      : legacyTrafficCrowd;

  const features: RouteSafetyFeaturesInput = {
    travelTimeMinutes: validateNumericFeature(
      rawFeatures.travelTimeMinutes,
      'travelTimeMinutes',
      0,
      errors
    ),
    distanceKm: validateNumericFeature(rawFeatures.distanceKm, 'distanceKm', 0, errors),
    roadType: validateCategoricalFeature(rawFeatures.roadType, 'roadType', errors),
    roadConnectivity: validateNumericFeature(
      rawFeatures.roadConnectivity,
      'roadConnectivity',
      0,
      errors
    ),
    roadDensity: validateNumericFeature(rawFeatures.roadDensity, 'roadDensity', 0, errors),
    roadQuality: validateCategoricalFeature(rawFeatures.roadQuality, 'roadQuality', errors),
    lightingConditions: validateCategoricalFeature(
      rawFeatures.lightingConditions,
      'lightingConditions',
      errors
    ),
    weatherConditions: validateCategoricalFeature(
      rawFeatures.weatherConditions,
      'weatherConditions',
      errors
    ),
    trafficLevel,
    crowdLevel,
    trafficAndCrowdLevels: legacyTrafficCrowd,
    historicalIncidentInfo: validateNumericFeature(
      rawFeatures.historicalIncidentInfo,
      'historicalIncidentInfo',
      0,
      errors
    ),
    pedestrianInfrastructure: validateCategoricalFeature(
      rawFeatures.pedestrianInfrastructure,
      'pedestrianInfrastructure',
      errors
    ),
    emergencyAccessScore: validateNumericFeature(
      rawFeatures.emergencyAccessScore,
      'emergencyAccessScore',
      0,
      errors
    ),
    timeOfTravel: validateTimeOfTravel(rawFeatures.timeOfTravel, errors),
  };

  if (errors.length > 0 || !origin || !destination) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    data: {
      routeId,
      origin,
      destination,
      travelMode: body.travelMode as PredictSafetyRequestPayload['travelMode'],
      features,
    },
  };
}

export function buildFeatureAudit(features: RouteSafetyFeaturesInput): FeatureAuditSummary {
  const realFeatures: string[] = [];
  const syntheticFeatures: string[] = [];
  const missingFeatures: string[] = [];

  (Object.keys(FEATURE_LABELS) as Array<keyof typeof FEATURE_LABELS>).forEach((key) => {
    const item = features[key];
    const label = FEATURE_LABELS[key];
    const hasValue =
      key === 'timeOfTravel'
        ? (item as TimeOfTravelInput).value !== null ||
          (item as TimeOfTravelInput).hourOfDay !== null
        : (item as NumericFeatureInput | CategoricalFeatureInput).value !== null;

    if (item.source === 'real' && hasValue) {
      realFeatures.push(label);
    } else if (item.source === 'synthetic' && hasValue) {
      syntheticFeatures.push(label);
    } else {
      missingFeatures.push(label);
    }
  });

  return {
    realFeatures,
    syntheticFeatures,
    missingFeatures,
  };
}

/**
 * Prepares the exact 16-feature vector expected by models/saferoute_model.joblib.
 * Missing/unavailable real-world inputs remain explicitly `null` so the model's
 * saved SimpleImputer handles them consistently with training.
 */
export function prepareModelFeatureVector(
  payload: PredictSafetyRequestPayload
): PreparedModelFeatureVector {
  const f = payload.features;
  return {
    travel_time_minutes: f.travelTimeMinutes.value,
    distance_km: f.distanceKm.value,
    hour_of_day: f.timeOfTravel.hourOfDay,
    is_night: f.timeOfTravel.isNight === null ? null : f.timeOfTravel.isNight ? 1 : 0,
    is_weekend:
      f.timeOfTravel.isWeekend === null || f.timeOfTravel.isWeekend === undefined
        ? null
        : f.timeOfTravel.isWeekend
          ? 1
          : 0,
    lighting_condition: f.lightingConditions.value,
    weather_condition: f.weatherConditions.value,
    traffic_level: f.trafficLevel.value,
    crowd_level: f.crowdLevel.value,
    road_type: f.roadType.value,
    road_connectivity: f.roadConnectivity.value,
    road_density: f.roadDensity.value,
    road_quality: f.roadQuality.value,
    incident_history_count: f.historicalIncidentInfo.value,
    pedestrian_infrastructure: f.pedestrianInfrastructure.value,
    emergency_access_score: f.emergencyAccessScore.value,
  };
}
