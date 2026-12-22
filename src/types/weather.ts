import {
  type StructuredRouteData,
  calculateDistanceMeters,
  isValidLatLng,
} from '@/src/types/route';

export type WeatherPointRole = 'start' | 'waypoint' | 'destination';

export interface RouteWeatherSamplePoint {
  id: string;
  label: string;
  role: WeatherPointRole;
  lat: number;
  lng: number;
}

export interface RoutePointWeather {
  id: string;
  label: string;
  role: WeatherPointRole;
  requestedCoordinates: google.maps.LatLngLiteral;
  gridCoordinates: google.maps.LatLngLiteral | null;
  observedAt: string | null;
  timezone: string | null;
  isDay: boolean | null;
  sunrise: string | null;
  sunset: string | null;
  available: boolean;
  temperatureC: number | null;
  temperatureUnit: string;
  weatherCode: number | null;
  weatherCondition: string;
  conditionKind: string;
  rainMm: number | null;
  precipitationMm: number | null;
  rainfallUnit: string;
  windSpeedKmh: number | null;
  windSpeedUnit: string;
  humidityPercent: number | null;
}

export interface RouteWeatherSuccessResponse {
  status: 'ok';
  routeId: string;
  provider: string;
  dataFreshness: 'live';
  fetchedAt: string;
  points: RoutePointWeather[];
}

export interface RouteWeatherUnavailableResponse {
  status: 'weather_unavailable' | 'invalid_request';
  code: string;
  error: string;
  details?: string;
  validationErrors?: string[];
  timestamp: string;
}

export type RouteWeatherApiResponse =
  | RouteWeatherSuccessResponse
  | RouteWeatherUnavailableResponse;

/**
 * Selects real coordinates along the active route:
 * - Starting point
 * - 1 or 2 intermediate points along the route polyline (when far enough from endpoints)
 * - Destination
 */
export function extractRouteWeatherPoints(
  routeData: StructuredRouteData
): RouteWeatherSamplePoint[] {
  const points: RouteWeatherSamplePoint[] = [];
  const startCoord = routeData.startingLocation.coordinates;
  const destCoord = routeData.destination.coordinates;

  if (isValidLatLng(startCoord)) {
    points.push({
      id: 'start',
      label: `Start · ${routeData.startingLocation.label}`,
      role: 'start',
      lat: startCoord.lat,
      lng: startCoord.lng,
    });
  }

  const polyline = routeData.polylineCoordinates.filter(isValidLatLng);
  if (polyline.length >= 3) {
    const distanceMeters = routeData.totalDistance.meters ?? 0;
    const candidateFractions = distanceMeters >= 15000 && polyline.length >= 12 ? [0.33, 0.67] : [0.5];

    candidateFractions.forEach((fraction, idx) => {
      const polyIdx = Math.min(
        polyline.length - 2,
        Math.max(1, Math.round((polyline.length - 1) * fraction))
      );
      const coord = polyline[polyIdx];
      if (!coord) return;

      const farFromStart =
        !isValidLatLng(startCoord) || calculateDistanceMeters(coord, startCoord) >= 200;
      const farFromDest =
        !isValidLatLng(destCoord) || calculateDistanceMeters(coord, destCoord) >= 200;
      const farFromExisting = points.every(
        (existing) => calculateDistanceMeters(coord, { lat: existing.lat, lng: existing.lng }) >= 200
      );

      if (farFromStart && farFromDest && farFromExisting) {
        const label =
          candidateFractions.length === 1
            ? 'Route Midpoint (50%)'
            : `Route Waypoint ${idx + 1} (${Math.round(fraction * 100)}%)`;

        points.push({
          id: `waypoint-${idx + 1}`,
          label,
          role: 'waypoint',
          lat: coord.lat,
          lng: coord.lng,
        });
      }
    });
  }

  if (isValidLatLng(destCoord)) {
    points.push({
      id: 'destination',
      label: `Destination · ${routeData.destination.label}`,
      role: 'destination',
      lat: destCoord.lat,
      lng: destCoord.lng,
    });
  }

  return points;
}
