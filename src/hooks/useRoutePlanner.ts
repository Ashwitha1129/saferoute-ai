import { useCallback, useMemo, useRef, useState } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import { isQuotaError } from '@/src/hooks/useAutocompleteSuggestions';
import type { SelectedLocation } from '@/src/types/location';
import {
  type ComputedRouteOption,
  DEFAULT_TRAVEL_MODE,
  type StructuredRouteData,
  type SupportedTravelMode,
  extractStructuredRouteData,
  getTravelModeLabel,
  isValidLatLng,
} from '@/src/types/route';

function extractRouteErrorMessage(err: unknown, travelMode: SupportedTravelMode): string {
  const modeLabel = getTravelModeLabel(travelMode);
  const raw =
    err instanceof Error
      ? err.message
      : typeof err === 'object' && err !== null
        ? JSON.stringify(err)
        : String(err);

  const normalized = raw.toUpperCase();

  if (
    normalized.includes('PERMISSION_DENIED') ||
    normalized.includes('API_KEY_SERVICE_BLOCKED') ||
    normalized.includes('ROUTES_API') ||
    normalized.includes('NOT ENABLED')
  ) {
    return 'Unable to calculate routes because the Google Maps Routes API is not enabled or authorized for this API key.';
  }

  if (
    normalized.includes('ZERO_RESULTS') ||
    normalized.includes('NOT_FOUND') ||
    normalized.includes('ROUTE_NOT_FOUND')
  ) {
    return `${modeLabel} routes are not available between these two locations. Try selecting another travel mode.`;
  }

  if (normalized.includes('INVALID_ARGUMENT') || normalized.includes('UNSUPPORTED')) {
    return `${modeLabel} routing is not supported for the chosen locations or distance. Try switching to another travel mode.`;
  }

  return `Unable to generate ${modeLabel.toLowerCase()} routes right now. Please check your connection or try another travel mode.`;
}

export function useRoutePlanner() {
  const routesLib = useMapsLibrary('routes');
  const latestRequestIdRef = useRef(0);

  const [routes, setRoutes] = useState<ComputedRouteOption[]>([]);
  const [selectedRouteIndex, setSelectedRouteIndex] = useState(0);
  const [activeTravelMode, setActiveTravelMode] = useState<SupportedTravelMode>(DEFAULT_TRAVEL_MODE);
  const [isComputing, setIsComputing] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);

  const clearRoutes = useCallback(() => {
    latestRequestIdRef.current += 1;
    setRoutes([]);
    setSelectedRouteIndex(0);
    setIsComputing(false);
    setRouteError(null);
  }, []);

  const computeRoutes = useCallback(
    async (
      start: SelectedLocation,
      destination: SelectedLocation,
      travelMode: SupportedTravelMode = DEFAULT_TRAVEL_MODE
    ): Promise<ComputedRouteOption[] | null> => {
      if (!isValidLatLng(start.position) || !isValidLatLng(destination.position)) {
        setRouteError('Cannot calculate a route because one or both coordinates are invalid.');
        setRoutes([]);
        return null;
      }

      if (!routesLib) {
        setRouteError('Google Maps Routes service is still loading. Please try again in a moment.');
        return null;
      }

      const requestId = latestRequestIdRef.current + 1;
      latestRequestIdRef.current = requestId;

      setActiveTravelMode(travelMode);
      setIsComputing(true);
      setRouteError(null);
      setRoutes([]);
      setSelectedRouteIndex(0);

      try {
        const isDriving = travelMode === 'DRIVING';
        let routingPreferenceUsed: 'TRAFFIC_AWARE' | 'TRAFFIC_UNAWARE' = isDriving
          ? 'TRAFFIC_AWARE'
          : 'TRAFFIC_UNAWARE';

        const baseFields = [
          'path',
          'legs',
          'distanceMeters',
          'durationMillis',
          'staticDurationMillis',
          'localizedValues',
          'viewport',
          'description',
          'routeLabels',
          'warnings',
          'travelAdvisory',
        ];

        const baseRequest: google.maps.routes.ComputeRoutesRequest = {
          origin: start.position,
          destination: destination.position,
          travelMode: travelMode as google.maps.TravelModeString,
          computeAlternativeRoutes: true,
          ...(isDriving
            ? {
                routingPreference: 'TRAFFIC_AWARE' as google.maps.routes.RoutingPreferenceString,
                extraComputations: [
                  'TRAFFIC_ON_POLYLINE' as google.maps.routes.ComputeRoutesExtraComputationString,
                ],
                fields: [...baseFields, 'speedPaths'],
              }
            : {
                fields: baseFields,
              }),
          internalUsageAttributionIds: ['gmp_mcp_codeassist_v1_aistudio'],
        };

        let apiResponse: { routes: google.maps.routes.Route[] | undefined };
        try {
          apiResponse = await routesLib.Route.computeRoutes(baseRequest);
        } catch (firstErr) {
          const msg =
            firstErr instanceof Error ? firstErr.message.toUpperCase() : String(firstErr).toUpperCase();
          if (isDriving && (msg.includes('INVALID_ARGUMENT') || msg.includes('PERMISSION_DENIED'))) {
            routingPreferenceUsed = 'TRAFFIC_UNAWARE';
            apiResponse = await routesLib.Route.computeRoutes({
              origin: start.position,
              destination: destination.position,
              travelMode: travelMode as google.maps.TravelModeString,
              computeAlternativeRoutes: true,
              fields: baseFields,
              internalUsageAttributionIds: ['gmp_mcp_codeassist_v1_aistudio'],
            });
          } else if (travelMode !== 'DRIVING' && msg.includes('INVALID_ARGUMENT')) {
            apiResponse = await routesLib.Route.computeRoutes({
              ...baseRequest,
              computeAlternativeRoutes: false,
            });
          } else {
            throw firstErr;
          }
        }

        const { routes: apiRoutes } = apiResponse;

        if (latestRequestIdRef.current !== requestId) {
          return null;
        }

        const modeLabel = getTravelModeLabel(travelMode);

        if (!apiRoutes || apiRoutes.length === 0) {
          setRoutes([]);
          setRouteError(
            `${modeLabel} routes are not available between these two locations. Try another travel mode.`
          );
          return null;
        }

        const formattedRoutes: ComputedRouteOption[] = apiRoutes.map((route, index) => {
          const structuredData = extractStructuredRouteData({
            route,
            index,
            travelMode,
            routingPreferenceUsed,
            startLocation: start,
            destinationLocation: destination,
          });

          return {
            index,
            route,
            title: structuredData.routeTitle,
            description: structuredData.roadAndTravelInfo.corridorDescription,
            distanceText: structuredData.totalDistance.text,
            durationText: structuredData.estimatedDuration.text,
            distanceMeters: structuredData.totalDistance.meters,
            durationMillis: structuredData.estimatedDuration.millis,
            warnings: structuredData.roadAndTravelInfo.warnings,
            structuredData,
          };
        });

        setRoutes(formattedRoutes);
        setSelectedRouteIndex(0);
        return formattedRoutes;
      } catch (err) {
        if (latestRequestIdRef.current !== requestId) {
          return null;
        }

        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
          setRouteError('Route calculation quota reached. Please try again later.');
        } else {
          setRouteError(extractRouteErrorMessage(err, travelMode));
        }
        setRoutes([]);
        return null;
      } finally {
        if (latestRequestIdRef.current === requestId) {
          setIsComputing(false);
        }
      }
    },
    [routesLib]
  );

  const allStructuredRoutes: StructuredRouteData[] = useMemo(
    () => routes.map((option) => option.structuredData),
    [routes]
  );

  const selectedRouteData: StructuredRouteData | null = useMemo(
    () => routes[selectedRouteIndex]?.structuredData ?? routes[0]?.structuredData ?? null,
    [routes, selectedRouteIndex]
  );

  return {
    routes,
    allStructuredRoutes,
    selectedRouteData,
    selectedRouteIndex,
    setSelectedRouteIndex,
    activeTravelMode,
    isComputing,
    routeError,
    computeRoutes,
    clearRoutes,
    isRoutesReady: Boolean(routesLib),
  };
}
