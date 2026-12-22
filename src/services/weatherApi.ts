import type { StructuredRouteData } from '@/src/types/route';
import {
  type RouteWeatherApiResponse,
  extractRouteWeatherPoints,
} from '@/src/types/weather';

export async function fetchRouteWeather(
  routeData: StructuredRouteData,
  signal?: AbortSignal
): Promise<RouteWeatherApiResponse> {
  const points = extractRouteWeatherPoints(routeData);

  if (points.length === 0) {
    return {
      status: 'invalid_request',
      code: 'NO_VALID_COORDINATES',
      error: 'Selected route has no valid coordinates for weather lookup.',
      timestamp: new Date().toISOString(),
    };
  }

  const response = await fetch('/api/weather/route', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      routeId: routeData.routeId,
      points,
    }),
    signal,
  });

  const data = (await response.json()) as RouteWeatherApiResponse;
  return data;
}
