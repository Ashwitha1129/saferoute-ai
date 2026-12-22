import { useCallback, useRef, useState } from 'react';
import { predictRouteSafety } from '@/src/services/safetyPredictionApi';
import { fetchRouteWeather } from '@/src/services/weatherApi';
import type { SelectedLocation } from '@/src/types/location';
import type { ComputedRouteOption } from '@/src/types/route';
import {
  type PredictSafetyRequestPayload,
  type SafetyPredictionSuccessResponse,
  type SafetyPredictionUnavailableResponse,
  buildSafetyPredictionPayload,
} from '@/src/types/safetyPrediction';
import type { RouteWeatherSuccessResponse } from '@/src/types/weather';

async function resolveRouteWeatherForPrediction(
  option: ComputedRouteOption,
  cachedWeatherByRouteId: Record<string, RouteWeatherSuccessResponse> | undefined,
  signal: AbortSignal
): Promise<RouteWeatherSuccessResponse | null> {
  const existing = cachedWeatherByRouteId?.[option.structuredData.routeId];
  if (existing && existing.status === 'ok') {
    return existing;
  }

  try {
    const res = await fetchRouteWeather(option.structuredData, signal);
    return res.status === 'ok' ? res : null;
  } catch {
    return null;
  }
}

export function useSafetyPrediction() {
  const abortControllerRef = useRef<AbortController | null>(null);

  const [isPredicting, setIsPredicting] = useState(false);
  const [predictionsByRouteId, setPredictionsByRouteId] = useState<
    Record<string, SafetyPredictionSuccessResponse>
  >({});
  const [unavailableState, setUnavailableState] =
    useState<SafetyPredictionUnavailableResponse | null>(null);
  const [predictionError, setPredictionError] = useState<string | null>(null);
  const [lastPayload, setLastPayload] = useState<PredictSafetyRequestPayload | null>(null);

  const clearPredictions = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setIsPredicting(false);
    setPredictionsByRouteId({});
    setUnavailableState(null);
    setPredictionError(null);
    setLastPayload(null);
  }, []);

  const requestPrediction = useCallback(
    async (
      routeOption: ComputedRouteOption,
      startLocation: SelectedLocation,
      destinationLocation: SelectedLocation,
      weatherData: RouteWeatherSuccessResponse | null = null
    ) => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      const controller = new AbortController();
      abortControllerRef.current = controller;

      setIsPredicting(true);
      setPredictionError(null);
      setUnavailableState(null);

      try {
        const resolvedWeather =
          weatherData ??
          (await resolveRouteWeatherForPrediction(routeOption, undefined, controller.signal));

        if (controller.signal.aborted) return;

        const payload = buildSafetyPredictionPayload(
          routeOption,
          startLocation,
          destinationLocation,
          resolvedWeather
        );
        setLastPayload(payload);

        const result = await predictRouteSafety(payload, controller.signal);

        if (controller.signal.aborted) return;

        if (result.status === 'predicted') {
          setPredictionsByRouteId((prev) => ({
            ...prev,
            [result.routeId]: result,
          }));
          return;
        }

        if (result.status === 'model_unavailable') {
          setUnavailableState(result);
          return;
        }

        const validationDetail =
          result.validationErrors && result.validationErrors.length > 0
            ? ` ${result.validationErrors[0]}`
            : '';
        setPredictionError(`${result.error}${validationDetail}`);
      } catch (err) {
        if (controller.signal.aborted) return;
        setPredictionError(
          err instanceof Error
            ? err.message
            : 'Unable to reach the ML safety prediction backend.'
        );
      } finally {
        if (abortControllerRef.current === controller) {
          setIsPredicting(false);
        }
      }
    },
    []
  );

  const predictAllRoutes = useCallback(
    async (
      routeOptions: ComputedRouteOption[],
      startLocation: SelectedLocation,
      destinationLocation: SelectedLocation,
      cachedWeatherByRouteId?: Record<string, RouteWeatherSuccessResponse>
    ) => {
      if (routeOptions.length === 0) return;

      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      const controller = new AbortController();
      abortControllerRef.current = controller;

      setIsPredicting(true);
      setPredictionError(null);
      setUnavailableState(null);
      setPredictionsByRouteId({});

      try {
        // Fetch live Open-Meteo weather in parallel for routes so ML receives real weather inputs cleanly
        const weatherResults = await Promise.all(
          routeOptions.map((option) =>
            resolveRouteWeatherForPrediction(option, cachedWeatherByRouteId, controller.signal)
          )
        );

        if (controller.signal.aborted) return;

        const payloads = routeOptions.map((option, idx) =>
          buildSafetyPredictionPayload(
            option,
            startLocation,
            destinationLocation,
            weatherResults[idx] ?? null
          )
        );

        setLastPayload(payloads[0] ?? null);

        const settled = await Promise.allSettled(
          payloads.map((payload) => predictRouteSafety(payload, controller.signal))
        );

        if (controller.signal.aborted) return;

        const nextPredictions: Record<string, SafetyPredictionSuccessResponse> = {};
        let firstUnavailable: SafetyPredictionUnavailableResponse | null = null;
        let firstError: string | null = null;

        for (const entry of settled) {
          if (entry.status === 'rejected') {
            if (!firstError) {
              firstError =
                entry.reason instanceof Error
                  ? entry.reason.message
                  : 'Unable to reach the ML safety prediction backend.';
            }
            continue;
          }

          const res = entry.value;
          if (res.status === 'predicted') {
            nextPredictions[res.routeId] = res;
          } else if (res.status === 'model_unavailable') {
            if (!firstUnavailable) firstUnavailable = res;
          } else if (!firstError) {
            const detail =
              res.validationErrors && res.validationErrors.length > 0
                ? ` ${res.validationErrors[0]}`
                : '';
            firstError = `${res.error}${detail}`;
          }
        }

        setPredictionsByRouteId(nextPredictions);
        setUnavailableState(firstUnavailable);
        setPredictionError(firstError);
      } finally {
        if (abortControllerRef.current === controller) {
          setIsPredicting(false);
        }
      }
    },
    []
  );

  return {
    isPredicting,
    predictionsByRouteId,
    unavailableState,
    predictionError,
    lastPayload,
    requestPrediction,
    predictAllRoutes,
    clearPredictions,
  };
}
