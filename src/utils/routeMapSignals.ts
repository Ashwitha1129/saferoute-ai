import type { StructuredRouteData } from '@/src/types/route';
import type { RouteWeatherSuccessResponse } from '@/src/types/weather';

export type ModelRoadTypeCategory =
  | 'Highway'
  | 'Main Arterial'
  | 'Residential'
  | 'Rural'
  | 'Alleyway';

export type ModelPedestrianCategory =
  | 'Sidewalks & Crossings'
  | 'Partial Sidewalks'
  | 'None';

export type TravelLightingPeriod = 'Daytime' | 'Evening' | 'Nighttime';

export interface LightingAndDayNightAnalysis {
  period: TravelLightingPeriod;
  isNight: boolean;
  hourOfDay: number;
  isWeekend: boolean;
  localTimeIso: string;
  localTimeFormatted: string;
  timezoneLabel: string | null;
  sunriseFormatted: string | null;
  sunsetFormatted: string | null;
  sunriseAvailable: boolean;
  sunsetAvailable: boolean;
  dayNightSource: 'open_meteo_astronomy' | 'local_clock';
  sourceLabel: string;
  lastUpdatedIso: string;
  physicalLightingAvailable: false;
  physicalLightingDisplay: 'Street-light data unavailable';
  displaySummary: string;
  detailNote: string;
}

export type DetectedRoadCategory =
  | 'Highway'
  | 'Main road'
  | 'Residential road'
  | 'Local road'
  | 'Other / Unknown';

export const DETECTED_ROAD_CATEGORIES: readonly DetectedRoadCategory[] = [
  'Highway',
  'Main road',
  'Residential road',
  'Local road',
  'Other / Unknown',
];

export interface RoadCategoryBreakdownItem {
  category: DetectedRoadCategory;
  distanceMeters: number;
  stepCount: number;
  proportionPercent: number | null;
}

export interface RoadCategoriesAnalysis {
  available: boolean;
  sufficiencyStatus: 'sufficient' | 'partial_no_proportions' | 'unavailable';
  sufficiencyReason: string;
  proportionsAvailable: boolean;
  displayLabel: string;
  dominantCategory: DetectedRoadCategory | null;
  identifiedCategories: DetectedRoadCategory[];
  categories: RoadCategoryBreakdownItem[];
  matchedRoadStepCount: number;
  recognizedStepCount: number;
  totalStepCount: number;
  measuredDistanceMeters: number;
  classifiedRoadDistanceMeters: number;
  coveragePercent: number | null;
  corridorName: string | null;
  mlModelCategory: ModelRoadTypeCategory | null;
  mlMappingNote: string;
  sourceLabel: string;
  lastUpdatedIso: string;
  detailNote: string;
}

export interface PedestrianInfrastructureAnalysis {
  available: boolean;
  displayLabel: string;
  footpathCueCount: number;
  crossingCueCount: number;
  missingSidewalkWarningCount: number;
  cautionWarningCount: number;
  mlModelCategory: ModelPedestrianCategory | null;
  detailNote: string;
}

function parseIsoTimeParts(
  isoLocal: string | null | undefined
): { hour: number; minute: number; datePart: string | null } | null {
  if (!isoLocal || typeof isoLocal !== 'string') return null;
  const match = isoLocal.match(/^(\d{4}-\d{2}-\d{2})?T(\d{2}):(\d{2})/);
  if (!match) return null;
  const hour = Number(match[2]);
  const minute = Number(match[3]);
  if (!Number.isInteger(hour) || !Number.isInteger(minute) || hour < 0 || hour > 23) {
    return null;
  }
  return { hour, minute, datePart: match[1] ?? null };
}

function resolveLocalWeekendFlag(
  observedAt: string | null | undefined,
  referenceNow: Date
): boolean {
  const parts = parseIsoTimeParts(observedAt);
  if (parts?.datePart) {
    const parsed = new Date(`${parts.datePart}T12:00:00Z`);
    if (!Number.isNaN(parsed.getTime())) {
      const day = parsed.getUTCDay();
      return day === 0 || day === 6;
    }
  }
  const day = referenceNow.getDay();
  return day === 0 || day === 6;
}

function formatClockDisplay(hour: number, minute: number): string {
  const periodSuffix = hour >= 12 ? 'PM' : 'AM';
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${String(hour12).padStart(2, '0')}:${String(minute).padStart(2, '0')} ${periodSuffix}`;
}

function formatIsoClockTime(isoLocal: string | null | undefined): string | null {
  const parts = parseIsoTimeParts(isoLocal);
  if (!parts) return null;
  return formatClockDisplay(parts.hour, parts.minute);
}

function extractMinutesFromIsoLocal(isoLocal: string | null | undefined): number | null {
  const parts = parseIsoTimeParts(isoLocal);
  if (!parts) return null;
  return parts.hour * 60 + parts.minute;
}

function classifyPeriodFromMinutes(
  observedMinutes: number,
  sunriseMinutes: number | null,
  sunsetMinutes: number | null
): TravelLightingPeriod {
  if (sunriseMinutes !== null && sunsetMinutes !== null && sunsetMinutes > sunriseMinutes) {
    // Evening dusk transition spans from 60 minutes before local sunset until 45 minutes after sunset
    const eveningStartMinutes = Math.max(sunriseMinutes, sunsetMinutes - 60);
    const nightStartMinutes = sunsetMinutes + 45;

    if (observedMinutes < sunriseMinutes || observedMinutes >= nightStartMinutes) {
      return 'Nighttime';
    }
    if (observedMinutes >= eveningStartMinutes) {
      return 'Evening';
    }
    return 'Daytime';
  }

  // Fallback local-clock windows when astronomical sunrise/sunset are unavailable
  if (observedMinutes >= 20 * 60 || observedMinutes < 6 * 60) {
    return 'Nighttime';
  }
  if (observedMinutes >= 17 * 60) {
    return 'Evening';
  }
  return 'Daytime';
}

/**
 * Feature 3 & Factor 3: Lighting & Local Time Day/Evening/Night Detection.
 * Identifies Daytime, Evening, or Nighttime using the route's local time and Open-Meteo
 * sunrise/sunset times when available (falling back cleanly to device local time).
 * Physical street-light coverage is never fabricated or assumed from daytime and always
 * displays "Street-light data unavailable" unless a verified lighting telemetry API is added.
 */
export function analyzeLightingAndDayNight(
  weatherData: RouteWeatherSuccessResponse | null = null,
  referenceNow: Date = new Date()
): LightingAndDayNightAnalysis {
  const weatherPointWithAstron = weatherData?.points.find(
    (pt) => pt.available && (pt.isDay !== null || pt.sunrise !== null || pt.sunset !== null)
  );

  const lastUpdatedIso = weatherData?.fetchedAt ?? referenceNow.toISOString();

  if (weatherPointWithAstron) {
    const observedParts = parseIsoTimeParts(weatherPointWithAstron.observedAt);
    const localHour = observedParts ? observedParts.hour : referenceNow.getHours();
    const localMinute = observedParts ? observedParts.minute : referenceNow.getMinutes();
    const observedMinutes = localHour * 60 + localMinute;
    const isWeekend = resolveLocalWeekendFlag(weatherPointWithAstron.observedAt, referenceNow);

    const sunriseMinutes = extractMinutesFromIsoLocal(weatherPointWithAstron.sunrise);
    const sunsetMinutes = extractMinutesFromIsoLocal(weatherPointWithAstron.sunset);
    const sunriseFormatted = formatIsoClockTime(weatherPointWithAstron.sunrise);
    const sunsetFormatted = formatIsoClockTime(weatherPointWithAstron.sunset);

    const period: TravelLightingPeriod =
      sunriseMinutes !== null && sunsetMinutes !== null
        ? classifyPeriodFromMinutes(observedMinutes, sunriseMinutes, sunsetMinutes)
        : weatherPointWithAstron.isDay === false
          ? 'Nighttime'
          : classifyPeriodFromMinutes(observedMinutes, null, null);

    // Align ML is_night boolean cleanly with Nighttime or late evening hours (>= 19:00 / < 06:00)
    const isNight = period === 'Nighttime' || localHour >= 19 || localHour < 6;
    const timezoneLabel = weatherPointWithAstron.timezone;
    const clockString = formatClockDisplay(localHour, localMinute);
    const timeLabel = timezoneLabel ? `${clockString} (${timezoneLabel})` : clockString;

    const sunWindow =
      sunriseFormatted && sunsetFormatted
        ? `Sunrise ${sunriseFormatted}, Sunset ${sunsetFormatted}`
        : null;

    return {
      period,
      isNight,
      hourOfDay: localHour,
      isWeekend,
      localTimeIso: referenceNow.toISOString(),
      localTimeFormatted: clockString,
      timezoneLabel,
      sunriseFormatted,
      sunsetFormatted,
      sunriseAvailable: Boolean(sunriseFormatted),
      sunsetAvailable: Boolean(sunsetFormatted),
      dayNightSource: 'open_meteo_astronomy',
      sourceLabel: 'Open-Meteo Weather API (Route Local Time, Sunrise & Sunset)',
      lastUpdatedIso,
      physicalLightingAvailable: false,
      physicalLightingDisplay: 'Street-light data unavailable',
      displaySummary: `${period} (${timeLabel}) · Street-light data unavailable`,
      detailNote: `Travel period (${period}) identified from route local time (${timeLabel})${
        sunWindow ? ` and Open-Meteo solar cycle (${sunWindow})` : ''
      }. Street-light data unavailable — daytime never implies a road has working streetlights.`,
    };
  }

  const localHour = referenceNow.getHours();
  const localMinute = referenceNow.getMinutes();
  const observedMinutes = localHour * 60 + localMinute;
  const period = classifyPeriodFromMinutes(observedMinutes, null, null);
  const isNight = period === 'Nighttime' || localHour >= 19 || localHour < 6;
  const isWeekend = resolveLocalWeekendFlag(null, referenceNow);
  const clockString = formatClockDisplay(localHour, localMinute);

  return {
    period,
    isNight,
    hourOfDay: localHour,
    isWeekend,
    localTimeIso: referenceNow.toISOString(),
    localTimeFormatted: clockString,
    timezoneLabel: null,
    sunriseFormatted: null,
    sunsetFormatted: null,
    sunriseAvailable: false,
    sunsetAvailable: false,
    dayNightSource: 'local_clock',
    sourceLabel: 'Local Device Clock (Sunrise/Sunset Unavailable)',
    lastUpdatedIso,
    physicalLightingAvailable: false,
    physicalLightingDisplay: 'Street-light data unavailable',
    displaySummary: `${period} (Local time ${clockString}) · Street-light data unavailable`,
    detailNote: `Travel period (${period}) identified from local time (${clockString}). Sunrise/sunset times and physical streetlight telemetry are currently unavailable — daytime never implies streetlights are present.`,
  };
}

interface StepRoadClassification {
  category: DetectedRoadCategory;
  recognized: boolean;
  localSubtype: 'alley' | 'rural' | null;
}

const HIGHWAY_PATTERN =
  /\b(interstate|freeway|expressway|motorway|autobahn|turnpike|tollway|thruway|beltway|skyway|expwy|fwy|hwy|highway|i-\d+|us-\d+|sr-\d+|ca-\d+|nh-\d+|sh-\d+|e-\d+|m\d+|take exit|take the exit|take ramp|take the ramp|merge onto)\b/i;
const MAIN_ROAD_PATTERN =
  /\b(blvd|boulevard|ave|avenue|arterial|parkway|pkwy|bypass|ring road|broadway|main st|main street|main rd|main road|high st|high street|causeway|viaduct|concourse|esplanade|trunk road|trunk rd|state route|county route|cr-\d+|marg|sarani|salai)\b/i;
const RESIDENTIAL_ROAD_PATTERN =
  /\b(ln|lane|dr|drive|way|pl|place|ct|court|ter|terrace|cres|crescent|close|cir|circle|grove|mews|cul-de-sac|residential|colony|enclave|nagar|vihar)\b/i;
const ALLEY_SUBTYPE_PATTERN = /\b(alleyway|alley|service rd|service road|backlane|access road)\b/i;
const RURAL_SUBTYPE_PATTERN = /\b(rural|country road|country rd|county road|county rd|farm road|dirt road|unpaved)\b/i;
const LOCAL_ROAD_PATTERN =
  /\b(st|street|rd|road|alleyway|alley|service rd|service road|cross st|cross street|cross road|link rd|link road|backlane|bazaar)\b/i;
const SPECIALIZED_OTHER_PATTERN =
  /\b(footpath|walkway|promenade|boardwalk|pedestrian mall|pedestrian path|greenway|footbridge|trail|stairway|stairs|bike path|cycleway|ferry|subway|metro|rail|tram|train)\b/i;

function classifyStepOrCorridorText(
  text: string,
  hasTransitInfo: boolean,
  stepTravelMode?: string
): StepRoadClassification {
  const cleaned = text.trim();
  if (!cleaned) {
    if (hasTransitInfo || stepTravelMode === 'TRANSIT') {
      return { category: 'Other / Unknown', recognized: true, localSubtype: null };
    }
    return { category: 'Other / Unknown', recognized: false, localSubtype: null };
  }

  if (HIGHWAY_PATTERN.test(cleaned)) {
    return { category: 'Highway', recognized: true, localSubtype: null };
  }
  if (MAIN_ROAD_PATTERN.test(cleaned)) {
    return { category: 'Main road', recognized: true, localSubtype: null };
  }
  if (ALLEY_SUBTYPE_PATTERN.test(cleaned)) {
    return { category: 'Local road', recognized: true, localSubtype: 'alley' };
  }
  if (RURAL_SUBTYPE_PATTERN.test(cleaned)) {
    return { category: 'Local road', recognized: true, localSubtype: 'rural' };
  }
  if (RESIDENTIAL_ROAD_PATTERN.test(cleaned)) {
    return { category: 'Residential road', recognized: true, localSubtype: null };
  }
  if (LOCAL_ROAD_PATTERN.test(cleaned)) {
    return { category: 'Local road', recognized: true, localSubtype: null };
  }
  if (SPECIALIZED_OTHER_PATTERN.test(cleaned) || hasTransitInfo || stepTravelMode === 'TRANSIT') {
    return { category: 'Other / Unknown', recognized: true, localSubtype: null };
  }

  return { category: 'Other / Unknown', recognized: false, localSubtype: null };
}

function roundPercentagesToHundred(
  items: Array<{ category: DetectedRoadCategory; distanceMeters: number }>,
  totalDistanceMeters: number
): Record<DetectedRoadCategory, number> {
  const exact = items.map((item) => ({
    category: item.category,
    raw: totalDistanceMeters > 0 ? (item.distanceMeters / totalDistanceMeters) * 100 : 0,
  }));

  const floored = exact.map((entry) => {
    const tenths = Math.floor(entry.raw * 10);
    return {
      category: entry.category,
      tenths,
      remainder: entry.raw * 10 - tenths,
    };
  });

  const sumTenths = floored.reduce((acc, entry) => acc + entry.tenths, 0);
  let remainingTenths = Math.max(0, 1000 - sumTenths);

  const sortedByRemainder = [...floored].sort((a, b) => b.remainder - a.remainder);
  for (let i = 0; i < sortedByRemainder.length && remainingTenths > 0; i += 1) {
    if (exact[i] || sortedByRemainder[i]) {
      const target = floored.find((item) => item.category === sortedByRemainder[i].category);
      if (target && target.tenths + target.remainder > 0) {
        target.tenths += 1;
        remainingTenths -= 1;
      }
    }
  }

  const out = {} as Record<DetectedRoadCategory, number>;
  for (const entry of floored) {
    out[entry.category] = Number((entry.tenths / 10).toFixed(1));
  }
  return out;
}

/**
 * Feature 4: Real Road Type Detection from Available Google Maps Route Details.
 * Categorizes steps and corridor data strictly into:
 *   Highway, Main road, Residential road, Local road, Other / Unknown.
 * Percentages/proportions are computed ONLY when step distances & recognized road coverage
 * meet sufficiency thresholds; otherwise missing road information is labeled "Unavailable".
 * Connects to models/saferoute_model.joblib ONLY when matching its expected road_type schema.
 */
export function analyzeRoadCategoriesFromRoute(
  routeData: StructuredRouteData
): RoadCategoriesAnalysis {
  const sourceLabel = 'Google Maps Routes API (Navigation Steps & Corridor Details)';
  const lastUpdatedIso = routeData.extractedAtIso;
  const corridor = routeData.roadAndTravelInfo.corridorDescription;
  const totalStepCount = routeData.navigationSteps.length;

  const distanceByCategory: Record<DetectedRoadCategory, number> = {
    Highway: 0,
    'Main road': 0,
    'Residential road': 0,
    'Local road': 0,
    'Other / Unknown': 0,
  };
  const stepCountByCategory: Record<DetectedRoadCategory, number> = {
    Highway: 0,
    'Main road': 0,
    'Residential road': 0,
    'Local road': 0,
    'Other / Unknown': 0,
  };

  let matchedRoadStepCount = 0;
  let recognizedStepCount = 0;
  let recognizedDistanceMeters = 0;
  let recognizedOtherDistanceMeters = 0;
  let unknownDistanceMeters = 0;
  let measuredDistanceMeters = 0;
  let alleySubtypeMeters = 0;
  let ruralSubtypeMeters = 0;

  for (const step of routeData.navigationSteps) {
    const classification = classifyStepOrCorridorText(
      step.instruction,
      Boolean(step.transitInfo),
      step.travelMode
    );
    const hasDistance =
      typeof step.distanceMeters === 'number' &&
      Number.isFinite(step.distanceMeters) &&
      step.distanceMeters > 0;
    const stepDist = hasDistance ? (step.distanceMeters as number) : 0;

    stepCountByCategory[classification.category] += 1;
    if (hasDistance) {
      measuredDistanceMeters += stepDist;
      distanceByCategory[classification.category] += stepDist;
    }

    if (classification.recognized) {
      recognizedStepCount += 1;
      if (classification.category !== 'Other / Unknown') {
        matchedRoadStepCount += 1;
      } else if (hasDistance) {
        recognizedOtherDistanceMeters += stepDist;
      }
      if (hasDistance) {
        recognizedDistanceMeters += stepDist;
        if (classification.localSubtype === 'alley') {
          alleySubtypeMeters += stepDist;
        } else if (classification.localSubtype === 'rural') {
          ruralSubtypeMeters += stepDist;
        }
      }
    } else if (hasDistance) {
      unknownDistanceMeters += stepDist;
    }
  }

  const classifiedRoadDistanceMeters =
    distanceByCategory.Highway +
    distanceByCategory['Main road'] +
    distanceByCategory['Residential road'] +
    distanceByCategory['Local road'];

  const corridorClass = corridor
    ? classifyStepOrCorridorText(corridor, false, routeData.travelMode)
    : null;
  const corridorRecognizedCategory =
    corridorClass && corridorClass.recognized ? corridorClass.category : null;

  const hasTollHighwaySignal = routeData.roadAndTravelInfo.hasTolls === true;

  // Determine qualitatively detected categories from actual step labels, corridor, or toll flag
  const stepRankedRoadCategories = (
    ['Highway', 'Main road', 'Residential road', 'Local road'] as const
  )
    .filter((cat) => stepCountByCategory[cat] > 0)
    .sort((a, b) => {
      const distDiff = distanceByCategory[b] - distanceByCategory[a];
      if (distDiff !== 0) return distDiff;
      return stepCountByCategory[b] - stepCountByCategory[a];
    });

  const identifiedSet = new Set<DetectedRoadCategory>(stepRankedRoadCategories);
  if (corridorRecognizedCategory && corridorRecognizedCategory !== 'Other / Unknown') {
    identifiedSet.add(corridorRecognizedCategory);
  }
  if (hasTollHighwaySignal) {
    identifiedSet.add('Highway');
  }
  if (
    stepCountByCategory['Other / Unknown'] > 0 &&
    (recognizedOtherDistanceMeters > 0 || unknownDistanceMeters > 0 || matchedRoadStepCount > 0)
  ) {
    identifiedSet.add('Other / Unknown');
  }

  const totalRouteMeters = routeData.totalDistance.meters ?? measuredDistanceMeters;
  const recognizedStepRatio =
    measuredDistanceMeters > 0 ? recognizedDistanceMeters / measuredDistanceMeters : 0;
  const routeDistanceCoverageRatio =
    totalRouteMeters > 0 ? measuredDistanceMeters / totalRouteMeters : 0;

  const hasSufficientStepData =
    totalStepCount > 0 &&
    measuredDistanceMeters > 0 &&
    recognizedStepCount > 0 &&
    (classifiedRoadDistanceMeters > 0 || recognizedOtherDistanceMeters > 0) &&
    recognizedStepRatio >= 0.4 &&
    routeDistanceCoverageRatio >= 0.5;

  const hasAnyRoadSignal = identifiedSet.size > 0;

  if (!hasAnyRoadSignal) {
    return {
      available: false,
      sufficiencyStatus: 'unavailable',
      sufficiencyReason:
        totalStepCount === 0
          ? 'Google Maps did not return navigation step details for this route.'
          : 'Google Maps step instructions and corridor metadata did not contain recognizable road categories.',
      proportionsAvailable: false,
      displayLabel: 'Unavailable',
      dominantCategory: null,
      identifiedCategories: [],
      categories: DETECTED_ROAD_CATEGORIES.map((category) => ({
        category,
        distanceMeters: 0,
        stepCount: category === 'Other / Unknown' ? stepCountByCategory['Other / Unknown'] : 0,
        proportionPercent: null,
      })),
      matchedRoadStepCount: 0,
      recognizedStepCount: 0,
      totalStepCount,
      measuredDistanceMeters,
      classifiedRoadDistanceMeters: 0,
      coveragePercent: null,
      corridorName: corridor,
      mlModelCategory: null,
      mlMappingNote:
        'Road type is unavailable from map data; the ML model used its trained dataset baseline imputer.',
      sourceLabel,
      lastUpdatedIso,
      detailNote:
        'Road type information is unavailable because Google Maps did not return recognizable roadway names in this route response.',
    };
  }

  const roundedProportions = hasSufficientStepData
    ? roundPercentagesToHundred(
        DETECTED_ROAD_CATEGORIES.map((category) => ({
          category,
          distanceMeters: distanceByCategory[category],
        })),
        measuredDistanceMeters
      )
    : null;

  const categories: RoadCategoryBreakdownItem[] = DETECTED_ROAD_CATEGORIES.map((category) => ({
    category,
    distanceMeters: Math.round(distanceByCategory[category]),
    stepCount: stepCountByCategory[category],
    proportionPercent: roundedProportions ? roundedProportions[category] : null,
  }));

  const identifiedCategories = Array.from(identifiedSet).sort((a, b) => {
    const distDiff = distanceByCategory[b] - distanceByCategory[a];
    if (distDiff !== 0) return distDiff;
    return stepCountByCategory[b] - stepCountByCategory[a];
  });

  // Dominant roadway category (prefer specific roadway class over generic Other / Unknown if road steps exist)
  const dominantCategory: DetectedRoadCategory =
    stepRankedRoadCategories[0] ??
    (corridorRecognizedCategory && corridorRecognizedCategory !== 'Other / Unknown'
      ? corridorRecognizedCategory
      : hasTollHighwaySignal
        ? 'Highway'
        : 'Other / Unknown');

  // Strict ML input mapping: only connect when detected category validly matches trained Random Forest classes
  let mlModelCategory: ModelRoadTypeCategory | null = null;
  let mlMappingNote = '';

  if (dominantCategory === 'Highway') {
    mlModelCategory = 'Highway';
    mlMappingNote =
      'Connected "Highway" directly to the Random Forest model input (road_type = "Highway").';
  } else if (dominantCategory === 'Main road') {
    mlModelCategory = 'Main Arterial';
    mlMappingNote =
      'Mapped "Main road" to the model’s matching arterial class (road_type = "Main Arterial").';
  } else if (dominantCategory === 'Residential road') {
    mlModelCategory = 'Residential';
    mlMappingNote =
      'Mapped "Residential road" to the model’s matching class (road_type = "Residential").';
  } else if (dominantCategory === 'Local road') {
    const localMeters = distanceByCategory['Local road'];
    if (localMeters > 0 && alleySubtypeMeters / localMeters >= 0.5) {
      mlModelCategory = 'Alleyway';
      mlMappingNote =
        'Local service/alleyway segments dominated the route, mapping to model class (road_type = "Alleyway").';
    } else if (localMeters > 0 && ruralSubtypeMeters / localMeters >= 0.5) {
      mlModelCategory = 'Rural';
      mlMappingNote =
        'Rural road segments dominated the route, mapping to model class (road_type = "Rural").';
    } else {
      mlModelCategory = null;
      mlMappingNote =
        'General "Local road" segments do not map unambiguously to the model’s 5 trained classes (Highway, Main Arterial, Residential, Rural, Alleyway), so road_type stayed unavailable for ML imputation.';
    }
  } else {
    mlModelCategory = null;
    mlMappingNote =
      'Dominant category "Other / Unknown" does not match the trained model’s 5 roadway classes, so road_type remained unavailable for ML imputation.';
  }

  const coveragePercent =
    measuredDistanceMeters > 0
      ? Number(Math.min(100, recognizedStepRatio * 100).toFixed(1))
      : null;

  if (hasSufficientStepData && roundedProportions) {
    const topSummaries = identifiedCategories
      .filter((cat) => roundedProportions[cat] > 0)
      .slice(0, 2)
      .map((cat) => `${cat} (${roundedProportions[cat].toFixed(1)}%)`);

    return {
      available: true,
      sufficiencyStatus: 'sufficient',
      sufficiencyReason: `Sufficient Google Maps step data: ${coveragePercent?.toFixed(
        1
      )}% of measured route distance (${recognizedStepCount}/${totalStepCount} steps) classified into road categories.`,
      proportionsAvailable: true,
      displayLabel:
        topSummaries.length > 0 ? topSummaries.join(' · ') : dominantCategory,
      dominantCategory,
      identifiedCategories,
      categories,
      matchedRoadStepCount,
      recognizedStepCount,
      totalStepCount,
      measuredDistanceMeters: Math.round(measuredDistanceMeters),
      classifiedRoadDistanceMeters: Math.round(classifiedRoadDistanceMeters),
      coveragePercent,
      corridorName: corridor,
      mlModelCategory,
      mlMappingNote,
      sourceLabel,
      lastUpdatedIso,
      detailNote: `Detected across ${recognizedStepCount} of ${totalStepCount} Google Maps navigation steps (${coveragePercent?.toFixed(
        1
      )}% distance coverage)${corridor ? ` · Corridor: ${corridor}` : ''}.`,
    };
  }

  return {
    available: true,
    sufficiencyStatus: 'partial_no_proportions',
    sufficiencyReason:
      measuredDistanceMeters === 0
        ? 'Roadway names were found, but step-level distances were missing so percentages cannot be calculated reliably.'
        : `Only ${coveragePercent?.toFixed(
            1
          )}% of measured step distance had recognizable road names (minimum 40% required to show proportions).`,
    proportionsAvailable: false,
    displayLabel: identifiedCategories.slice(0, 2).join(' & '),
    dominantCategory,
    identifiedCategories,
    categories,
    matchedRoadStepCount,
    recognizedStepCount,
    totalStepCount,
    measuredDistanceMeters: Math.round(measuredDistanceMeters),
    classifiedRoadDistanceMeters: Math.round(classifiedRoadDistanceMeters),
    coveragePercent,
    corridorName: corridor,
    mlModelCategory,
    mlMappingNote,
    sourceLabel,
    lastUpdatedIso,
    detailNote: `Identified ${identifiedCategories.join(
      ', '
    )} from available Google Maps corridor/step metadata, without inventing proportions for missing step distances.`,
  };
}

const FOOTPATH_CUE_PATTERN =
  /\b(sidewalk|footpath|walkway|pedestrian path|promenade|boardwalk|footbridge|trail)\b/i;
const CROSSING_CUE_PATTERN =
  /\b(crosswalk|pedestrian crossing|cross the street|cross at|crossroad|underpass|overpass|zebra crossing|signalized crossing)\b/i;
const MISSING_SIDEWALK_WARNING_PATTERN =
  /\b(lack sidewalks|missing sidewalks|no sidewalks|no pedestrian path|no sidewalk)\b/i;
const CAUTION_WARNING_PATTERN =
  /\b(use caution|may lack sidewalks|walking directions are in beta)\b/i;

/**
 * Factor 6: Pedestrian Infrastructure Identification from Available Map Data.
 * Inspects Google Maps step instructions, maneuvers, and route warnings for explicit
 * footpath, sidewalk, and pedestrian crossing cues without inventing street-audit data.
 */
export function analyzePedestrianInfrastructureFromRoute(
  routeData: StructuredRouteData
): PedestrianInfrastructureAnalysis {
  let footpathCueCount = 0;
  let crossingCueCount = 0;

  for (const step of routeData.navigationSteps) {
    const text = `${step.instruction} ${step.maneuver ?? ''}`;
    if (FOOTPATH_CUE_PATTERN.test(text)) {
      footpathCueCount += 1;
    }
    if (CROSSING_CUE_PATTERN.test(text)) {
      crossingCueCount += 1;
    }
  }

  let missingSidewalkWarningCount = 0;
  let cautionWarningCount = 0;

  for (const warning of routeData.roadAndTravelInfo.warnings) {
    if (MISSING_SIDEWALK_WARNING_PATTERN.test(warning)) {
      missingSidewalkWarningCount += 1;
    }
    if (CAUTION_WARNING_PATTERN.test(warning)) {
      cautionWarningCount += 1;
    }
  }

  if (missingSidewalkWarningCount > 0) {
    return {
      available: true,
      displayLabel: 'Missing / Limited Sidewalks Noted (Map Warning)',
      footpathCueCount,
      crossingCueCount,
      missingSidewalkWarningCount,
      cautionWarningCount,
      mlModelCategory: 'None',
      detailNote:
        'Google Maps route warnings indicate missing or unavailable sidewalks along part of this route.',
    };
  }

  if (footpathCueCount > 0 && crossingCueCount > 0) {
    return {
      available: true,
      displayLabel: 'Footpaths & Crossings Identified',
      footpathCueCount,
      crossingCueCount,
      missingSidewalkWarningCount,
      cautionWarningCount,
      mlModelCategory: 'Sidewalks & Crossings',
      detailNote: `Google Maps steps reference ${footpathCueCount} footpath/walkway ${
        footpathCueCount === 1 ? 'segment' : 'segments'
      } and ${crossingCueCount} pedestrian ${crossingCueCount === 1 ? 'crossing' : 'crossings'}.`,
    };
  }

  if (footpathCueCount > 0 || crossingCueCount > 0) {
    const partialSummary =
      footpathCueCount > 0
        ? `${footpathCueCount} footpath/walkway ${footpathCueCount === 1 ? 'reference' : 'references'} identified (crossings not explicitly specified)`
        : `${crossingCueCount} pedestrian ${crossingCueCount === 1 ? 'crossing' : 'crossings'} identified (sidewalk coverage not explicitly specified)`;

    return {
      available: true,
      displayLabel:
        footpathCueCount > 0
          ? 'Footpaths Identified (Partial Coverage)'
          : 'Pedestrian Crossings Identified',
      footpathCueCount,
      crossingCueCount,
      missingSidewalkWarningCount,
      cautionWarningCount,
      mlModelCategory: 'Partial Sidewalks',
      detailNote: `Extracted from Google Maps navigation steps: ${partialSummary}.`,
    };
  }

  if (cautionWarningCount > 0) {
    return {
      available: true,
      displayLabel: 'Caution: Unverified Pedestrian Facilities',
      footpathCueCount,
      crossingCueCount,
      missingSidewalkWarningCount,
      cautionWarningCount,
      mlModelCategory: 'Partial Sidewalks',
      detailNote:
        'Google Maps included a pedestrian caution advisory (sidewalks may be intermittent or unverified).',
    };
  }

  return {
    available: false,
    displayLabel: 'Data unavailable',
    footpathCueCount: 0,
    crossingCueCount: 0,
    missingSidewalkWarningCount: 0,
    cautionWarningCount: 0,
    mlModelCategory: null,
    detailNote:
      routeData.travelMode === 'WALKING'
        ? 'Google Maps provided walking directions, without explicit footpath or crosswalk infrastructure tags in the step instructions.'
        : 'Google Maps does not return footpath or crosswalk audits for this route.',
  };
}
