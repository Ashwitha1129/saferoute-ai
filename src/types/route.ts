import type { SelectedLocation } from '@/src/types/location';

export type SupportedTravelMode = 'WALKING' | 'DRIVING' | 'BICYCLING' | 'TRANSIT';

export const DEFAULT_TRAVEL_MODE: SupportedTravelMode = 'WALKING';

export interface TravelModeOption {
  id: SupportedTravelMode;
  label: string;
  shortDescription: string;
}

export const TRAVEL_MODE_OPTIONS: TravelModeOption[] = [
  {
    id: 'WALKING',
    label: 'Walking',
    shortDescription: 'Pedestrian paths and sidewalks',
  },
  {
    id: 'DRIVING',
    label: 'Driving',
    shortDescription: 'Car and road network',
  },
  {
    id: 'BICYCLING',
    label: 'Cycling',
    shortDescription: 'Bike lanes and cycle-friendly roads',
  },
  {
    id: 'TRANSIT',
    label: 'Public Transport',
    shortDescription: 'Bus, rail, and metro connections',
  },
];

export function getTravelModeLabel(mode: SupportedTravelMode): string {
  return TRAVEL_MODE_OPTIONS.find((item) => item.id === mode)?.label ?? mode;
}

export interface RouteNavigationStep {
  stepNumber: number;
  legIndex: number;
  instruction: string;
  maneuver: string | null;
  distanceMeters: number | null;
  distanceText: string;
  durationMillis: number | null;
  durationText: string;
  travelMode: string;
  startCoordinates: google.maps.LatLngLiteral | null;
  endCoordinates: google.maps.LatLngLiteral | null;
  transitInfo: {
    lineName: string | null;
    lineShortName: string | null;
    headsign: string | null;
    departureStop: string | null;
    arrivalStop: string | null;
    stopCount: number | null;
  } | null;
}

export interface RouteEndpointData {
  label: string;
  address: string | null;
  coordinates: google.maps.LatLngLiteral;
  placeId: string | null;
}

export type TrafficSpeedReading = 'NORMAL' | 'SLOW' | 'TRAFFIC_JAM';
export type TrafficCongestionLevel = 'Low' | 'Moderate' | 'Heavy' | 'Unavailable';

export interface RouteTrafficSummary {
  available: boolean;
  source: string;
  routingPreferenceUsed: 'TRAFFIC_AWARE' | 'TRAFFIC_UNAWARE';
  travelModeSupported: boolean;
  congestionLevel: TrafficCongestionLevel;
  trafficConditionsSummary: string;
  delayMinutes: number | null;
  speedSegmentCounts: {
    normal: number;
    slow: number;
    trafficJam: number;
    totalIntervals: number;
  };
  unavailableReason: string | null;
}

export interface StructuredRouteData {
  routeId: string;
  routeIndex: number;
  routeTitle: string;
  startingLocation: RouteEndpointData;
  destination: RouteEndpointData;
  travelMode: SupportedTravelMode;
  travelModeLabel: string;
  totalDistance: {
    meters: number | null;
    text: string;
  };
  estimatedDuration: {
    millis: number | null;
    staticMillis: number | null;
    text: string;
    staticText: string;
  };
  polylineCoordinates: google.maps.LatLngLiteral[];
  polylinePointCount: number;
  legCount: number;
  navigationSteps: RouteNavigationStep[];
  roadAndTravelInfo: {
    corridorDescription: string | null;
    routeLabels: string[];
    warnings: string[];
    hasTolls: boolean | null;
    restrictionsPartiallyIgnored: boolean | null;
    transitFareText: string | null;
  };
  trafficInfo: RouteTrafficSummary;
  unavailableSafetyFactors: {
    streetLighting: 'unavailable';
    crimeIncidents: 'unavailable';
    sidewalkAndRoadSurfaceCondition: 'unavailable';
    crowdDensity: 'unavailable';
  };
  extractedAtIso: string;
}

export interface ComputedRouteOption {
  index: number;
  route: google.maps.routes.Route;
  title: string;
  description: string | null;
  distanceText: string;
  durationText: string;
  distanceMeters: number | null;
  durationMillis: number | null;
  warnings: string[];
  structuredData: StructuredRouteData;
}

export function isValidLatLng(position: google.maps.LatLngLiteral | null | undefined): boolean {
  if (!position) return false;
  const { lat, lng } = position;
  if (typeof lat !== 'number' || typeof lng !== 'number') return false;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return false;
  return true;
}

/**
 * Computes approximate great-circle distance in meters using the Haversine formula.
 */
export function calculateDistanceMeters(
  a: google.maps.LatLngLiteral,
  b: google.maps.LatLngLiteral
): number {
  const earthRadiusMeters = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);

  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h = sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;
  return 2 * earthRadiusMeters * Math.asin(Math.sqrt(h));
}

export function areSameLocations(
  start: SelectedLocation,
  destination: SelectedLocation
): boolean {
  if (start.placeId && destination.placeId && start.placeId === destination.placeId) {
    return true;
  }

  if (isValidLatLng(start.position) && isValidLatLng(destination.position)) {
    const distance = calculateDistanceMeters(start.position, destination.position);
    if (distance <= 25) {
      return true;
    }
  }

  return false;
}

export function formatDistanceText(
  distanceMeters: number | undefined,
  localizedDistance?: string | null
): string {
  if (localizedDistance && localizedDistance.trim().length > 0) {
    return localizedDistance;
  }
  if (typeof distanceMeters !== 'number' || !Number.isFinite(distanceMeters)) {
    return 'Distance unavailable';
  }
  if (distanceMeters < 1000) {
    return `${Math.round(distanceMeters)} m`;
  }
  return `${(distanceMeters / 1000).toFixed(1)} km`;
}

export function formatDurationText(
  durationMillis: number | null | undefined,
  localizedDuration?: string | null
): string {
  if (localizedDuration && localizedDuration.trim().length > 0) {
    return localizedDuration;
  }
  if (typeof durationMillis !== 'number' || !Number.isFinite(durationMillis) || durationMillis <= 0) {
    return 'Duration unavailable';
  }

  const totalMinutes = Math.max(1, Math.round(durationMillis / 60000));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  if (hours === 0) {
    return `${minutes} min`;
  }
  if (minutes === 0) {
    return `${hours} hr`;
  }
  return `${hours} hr ${minutes} min`;
}

export function extractRouteTrafficSummary(params: {
  route: google.maps.routes.Route;
  travelMode: SupportedTravelMode;
  routingPreferenceUsed: 'TRAFFIC_AWARE' | 'TRAFFIC_UNAWARE';
  durationMillis: number | null;
  staticDurationMillis: number | null;
}): RouteTrafficSummary {
  const { route, travelMode, routingPreferenceUsed, durationMillis, staticDurationMillis } = params;

  if (travelMode !== 'DRIVING') {
    return {
      available: false,
      source: `Google Maps Routes API (${getTravelModeLabel(travelMode)} mode)`,
      routingPreferenceUsed: 'TRAFFIC_UNAWARE',
      travelModeSupported: false,
      congestionLevel: 'Unavailable',
      trafficConditionsSummary: 'Data unavailable',
      delayMinutes: null,
      speedSegmentCounts: { normal: 0, slow: 0, trafficJam: 0, totalIntervals: 0 },
      unavailableReason: `Google Maps Routes API provides live traffic congestion readings only for Driving routes, not ${getTravelModeLabel(
        travelMode
      ).toLowerCase()} routes.`,
    };
  }

  if (routingPreferenceUsed !== 'TRAFFIC_AWARE') {
    return {
      available: false,
      source: 'Google Maps Routes API (Traffic-Unaware Fallback)',
      routingPreferenceUsed,
      travelModeSupported: true,
      congestionLevel: 'Unavailable',
      trafficConditionsSummary: 'Data unavailable',
      delayMinutes: null,
      speedSegmentCounts: { normal: 0, slow: 0, trafficJam: 0, totalIntervals: 0 },
      unavailableReason:
        'Live traffic-aware routing was unavailable for this route query, so traffic congestion could not be retrieved.',
    };
  }

  // Collect genuine speed reading intervals returned by Google Maps Routes API
  const intervals =
    route.travelAdvisory?.speedReadingIntervals && route.travelAdvisory.speedReadingIntervals.length > 0
      ? route.travelAdvisory.speedReadingIntervals
      : (route.legs ?? []).flatMap((leg) => leg.travelAdvisory?.speedReadingIntervals ?? []);

  const speedPaths =
    route.speedPaths && route.speedPaths.length > 0
      ? route.speedPaths
      : (route.legs ?? []).flatMap((leg) => leg.speedPaths ?? []);

  let normal = 0;
  let slow = 0;
  let trafficJam = 0;

  if (intervals.length > 0) {
    for (const interval of intervals) {
      if (interval.speed === 'TRAFFIC_JAM') trafficJam += 1;
      else if (interval.speed === 'SLOW') slow += 1;
      else if (interval.speed === 'NORMAL') normal += 1;
    }
  } else if (speedPaths.length > 0) {
    for (const seg of speedPaths) {
      if (seg.speed === 'TRAFFIC_JAM') trafficJam += 1;
      else if (seg.speed === 'SLOW') slow += 1;
      else if (seg.speed === 'NORMAL') normal += 1;
    }
  }

  const totalIntervals = normal + slow + trafficJam;
  const hasDurationComparison =
    typeof durationMillis === 'number' &&
    Number.isFinite(durationMillis) &&
    durationMillis > 0 &&
    typeof staticDurationMillis === 'number' &&
    Number.isFinite(staticDurationMillis) &&
    staticDurationMillis > 0;

  if (totalIntervals === 0 && !hasDurationComparison) {
    return {
      available: false,
      source: 'Google Maps Routes API (TRAFFIC_AWARE)',
      routingPreferenceUsed: 'TRAFFIC_AWARE',
      travelModeSupported: true,
      congestionLevel: 'Unavailable',
      trafficConditionsSummary: 'Data unavailable',
      delayMinutes: null,
      speedSegmentCounts: { normal: 0, slow: 0, trafficJam: 0, totalIntervals: 0 },
      unavailableReason:
        'Google Maps Routes API did not return speed intervals or traffic duration comparison for this route.',
    };
  }

  const delayMinutes = hasDurationComparison
    ? Math.max(0, Math.round((durationMillis - staticDurationMillis) / 60000))
    : null;
  const delayRatio = hasDurationComparison
    ? (durationMillis - staticDurationMillis) / staticDurationMillis
    : 0;

  let congestionLevel: TrafficCongestionLevel = 'Low';
  if (trafficJam > 0 || (delayMinutes !== null && delayMinutes >= 5 && delayRatio >= 0.25)) {
    congestionLevel = 'Heavy';
  } else if (slow > 0 || (delayMinutes !== null && delayMinutes >= 2 && delayRatio >= 0.1)) {
    congestionLevel = 'Moderate';
  }

  const summaryParts: string[] = [];
  if (totalIntervals > 0) {
    const segs: string[] = [];
    if (normal > 0) segs.push(`${normal} normal`);
    if (slow > 0) segs.push(`${slow} slow`);
    if (trafficJam > 0) segs.push(`${trafficJam} traffic jam`);
    summaryParts.push(`Speed segments: ${segs.join(', ')}`);
  }
  if (delayMinutes !== null) {
    summaryParts.push(
      delayMinutes > 0
        ? `+${delayMinutes} min estimated delay vs. non-traffic duration`
        : 'No delay vs. non-traffic duration'
    );
  }

  return {
    available: true,
    source: 'Google Maps Routes API (TRAFFIC_AWARE)',
    routingPreferenceUsed: 'TRAFFIC_AWARE',
    travelModeSupported: true,
    congestionLevel,
    trafficConditionsSummary: summaryParts.join(' · '),
    delayMinutes,
    speedSegmentCounts: { normal, slow, trafficJam, totalIntervals },
    unavailableReason: null,
  };
}

export function extractStructuredRouteData(params: {
  route: google.maps.routes.Route;
  index: number;
  travelMode: SupportedTravelMode;
  routingPreferenceUsed?: 'TRAFFIC_AWARE' | 'TRAFFIC_UNAWARE';
  startLocation: SelectedLocation;
  destinationLocation: SelectedLocation;
}): StructuredRouteData {
  const {
    route,
    index,
    travelMode,
    routingPreferenceUsed = 'TRAFFIC_UNAWARE',
    startLocation,
    destinationLocation,
  } = params;

  const title = index === 0 ? 'Primary Route' : `Alternative Route ${index + 1}`;
  const distanceMeters =
    typeof route.distanceMeters === 'number' && Number.isFinite(route.distanceMeters)
      ? route.distanceMeters
      : null;
  const durationMillis =
    typeof route.durationMillis === 'number' && Number.isFinite(route.durationMillis)
      ? route.durationMillis
      : null;
  const staticDurationMillis =
    typeof route.staticDurationMillis === 'number' && Number.isFinite(route.staticDurationMillis)
      ? route.staticDurationMillis
      : null;

  const polylineCoordinates: google.maps.LatLngLiteral[] = (route.path ?? [])
    .filter((pt) => Number.isFinite(pt.lat) && Number.isFinite(pt.lng))
    .map((pt) => ({ lat: pt.lat, lng: pt.lng }));

  const legs = route.legs ?? [];
  const navigationSteps: RouteNavigationStep[] = [];
  let runningStepNumber = 1;

  legs.forEach((leg, legIndex) => {
    const legSteps = leg.steps ?? [];
    legSteps.forEach((step) => {
      const stepDistanceMeters =
        typeof step.distanceMeters === 'number' && Number.isFinite(step.distanceMeters)
          ? step.distanceMeters
          : null;
      const stepDurationMillis =
        typeof step.staticDurationMillis === 'number' && Number.isFinite(step.staticDurationMillis)
          ? step.staticDurationMillis
          : null;

      const startCoords =
        step.startLocation &&
        Number.isFinite(step.startLocation.lat) &&
        Number.isFinite(step.startLocation.lng)
          ? { lat: step.startLocation.lat, lng: step.startLocation.lng }
          : null;

      const endCoords =
        step.endLocation &&
        Number.isFinite(step.endLocation.lat) &&
        Number.isFinite(step.endLocation.lng)
          ? { lat: step.endLocation.lat, lng: step.endLocation.lng }
          : null;

      const transit = step.transitDetails;
      const transitInfo = transit
        ? {
            lineName: transit.transitLine?.name ?? null,
            lineShortName: transit.transitLine?.shortName ?? null,
            headsign: transit.headsign ?? null,
            departureStop: transit.departureStop?.name ?? null,
            arrivalStop: transit.arrivalStop?.name ?? null,
            stopCount: typeof transit.stopCount === 'number' ? transit.stopCount : null,
          }
        : null;

      const fallbackInstruction = transitInfo
        ? `Take ${transitInfo.lineShortName || transitInfo.lineName || 'transit'}${
            transitInfo.arrivalStop ? ` toward ${transitInfo.arrivalStop}` : ''
          }`
        : 'Continue along route';

      navigationSteps.push({
        stepNumber: runningStepNumber,
        legIndex,
        instruction: step.instructions?.trim() || fallbackInstruction,
        maneuver: step.maneuver ?? null,
        distanceMeters: stepDistanceMeters,
        distanceText: formatDistanceText(
          stepDistanceMeters ?? undefined,
          step.localizedValues?.distance
        ),
        durationMillis: stepDurationMillis,
        durationText: formatDurationText(stepDurationMillis, step.localizedValues?.staticDuration),
        travelMode: step.travelMode ?? travelMode,
        startCoordinates: startCoords,
        endCoordinates: endCoords,
        transitInfo,
      });

      runningStepNumber += 1;
    });
  });

  const advisoryTollInfo =
    route.travelAdvisory?.tollInfo ??
    legs.find((leg) => leg.travelAdvisory?.tollInfo)?.travelAdvisory?.tollInfo ??
    null;

  return {
    routeId: `route-${travelMode.toLowerCase()}-${index + 1}`,
    routeIndex: index,
    routeTitle: title,
    startingLocation: {
      label: startLocation.label,
      address: startLocation.address ?? null,
      coordinates: { ...startLocation.position },
      placeId: startLocation.placeId ?? null,
    },
    destination: {
      label: destinationLocation.label,
      address: destinationLocation.address ?? null,
      coordinates: { ...destinationLocation.position },
      placeId: destinationLocation.placeId ?? null,
    },
    travelMode,
    travelModeLabel: getTravelModeLabel(travelMode),
    totalDistance: {
      meters: distanceMeters,
      text: formatDistanceText(distanceMeters ?? undefined, route.localizedValues?.distance),
    },
    estimatedDuration: {
      millis: durationMillis,
      staticMillis: staticDurationMillis,
      text: formatDurationText(durationMillis, route.localizedValues?.duration),
      staticText: formatDurationText(staticDurationMillis, route.localizedValues?.staticDuration),
    },
    polylineCoordinates,
    polylinePointCount: polylineCoordinates.length,
    legCount: legs.length,
    navigationSteps,
    roadAndTravelInfo: {
      corridorDescription: route.description?.trim() || null,
      routeLabels: [...(route.routeLabels ?? [])],
      warnings: [...(route.warnings ?? [])],
      hasTolls: route.travelAdvisory ? Boolean(advisoryTollInfo) : null,
      restrictionsPartiallyIgnored: route.travelAdvisory?.routeRestrictionsPartiallyIgnored ?? null,
      transitFareText: route.localizedValues?.transitFare ?? null,
    },
    trafficInfo: extractRouteTrafficSummary({
      route,
      travelMode,
      routingPreferenceUsed,
      durationMillis,
      staticDurationMillis,
    }),
    unavailableSafetyFactors: {
      streetLighting: 'unavailable',
      crimeIncidents: 'unavailable',
      sidewalkAndRoadSurfaceCondition: 'unavailable',
      crowdDensity: 'unavailable',
    },
    extractedAtIso: new Date().toISOString(),
  };
}
