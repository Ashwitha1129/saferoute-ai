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
  isWeekend?: boolean | null;
  source: FeatureDataSource;
}

export interface RouteSafetyFeaturesInput {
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
  trafficAndCrowdLevels?: CategoricalFeatureInput;
  historicalIncidentInfo: NumericFeatureInput;
  pedestrianInfrastructure: CategoricalFeatureInput;
  emergencyAccessScore: NumericFeatureInput;
  timeOfTravel: TimeOfTravelInput;
}

export interface RouteEndpointInput {
  label: string;
  lat: number;
  lng: number;
}

export type SupportedTravelMode = 'DRIVING' | 'WALKING' | 'BICYCLING' | 'TRANSIT';

export interface PredictSafetyRequestPayload {
  routeId: string;
  origin: RouteEndpointInput;
  destination: RouteEndpointInput;
  travelMode: SupportedTravelMode;
  features: RouteSafetyFeaturesInput;
}

export interface FeatureAuditSummary {
  realFeatures: string[];
  syntheticFeatures: string[];
  missingFeatures: string[];
}

export interface PreparedModelFeatureVector {
  travel_time_minutes: number | null;
  distance_km: number | null;
  hour_of_day: number | null;
  is_night: number | null;
  is_weekend: number | null;
  lighting_condition: string | null;
  weather_condition: string | null;
  traffic_level: string | null;
  crowd_level: string | null;
  road_type: string | null;
  road_connectivity: number | null;
  road_density: number | null;
  road_quality: string | null;
  incident_history_count: number | null;
  pedestrian_infrastructure: string | null;
  emergency_access_score: number | null;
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

export interface ModelPredictionResult {
  riskCategory: SafetyRiskCategory;
  riskProbability: number;
  expectedRiskScore?: number;
  classProbabilities?: Record<string, number>;
  modelName: string;
  syntheticModel: boolean;
  predictionTimestamp: string;
  explanationSummary?: ModelExplanationSummary;
}
