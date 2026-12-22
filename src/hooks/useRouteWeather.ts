import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchRouteWeather } from '@/src/services/weatherApi';
import type { StructuredRouteData } from '@/src/types/route';
import type { RouteWeatherSuccessResponse } from '@/src/types/weather';

export function useRouteWeather(selectedRouteData: StructuredRouteData | null) {
  const abortControllerRef = useRef<AbortController | null>(null);

  const [weatherData, setWeatherData] = useState<RouteWeatherSuccessResponse | null>(null);
  const [isLoadingWeather, setIsLoadingWeather] = useState(false);
  const [weatherError, setWeatherError] = useState<string | null>(null);

  const loadWeather = useCallback(
    async (routeData: StructuredRouteData | null): Promise<RouteWeatherSuccessResponse | null> => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
        abortControllerRef.current = null;
      }

      if (!routeData) {
        setWeatherData(null);
        setIsLoadingWeather(false);
        setWeatherError(null);
        return null;
      }

      const controller = new AbortController();
      abortControllerRef.current = controller;

      setIsLoadingWeather(true);
      setWeatherError(null);

      try {
        const response = await fetchRouteWeather(routeData, controller.signal);

        if (controller.signal.aborted) return null;

        if (response.status === 'ok') {
          setWeatherData(response);
          setWeatherError(null);
          return response;
        }

        setWeatherData(null);
        setWeatherError(response.error || 'Weather information is currently unavailable.');
        return null;
      } catch (err) {
        if (controller.signal.aborted) return null;
        setWeatherData(null);
        setWeatherError(
          err instanceof Error
            ? err.message
            : 'Unable to retrieve live weather information right now.'
        );
        return null;
      } finally {
        if (abortControllerRef.current === controller) {
          setIsLoadingWeather(false);
        }
      }
    },
    []
  );

  useEffect(() => {
    void loadWeather(selectedRouteData);

    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, [selectedRouteData, loadWeather]);

  const refreshWeather = useCallback(async (): Promise<RouteWeatherSuccessResponse | null> => {
    if (!selectedRouteData) {
      return null;
    }
    return loadWeather(selectedRouteData);
  }, [selectedRouteData, loadWeather]);

  return {
    weatherData,
    isLoadingWeather,
    weatherError,
    refreshWeather,
  };
}
