import type {
  ModelStatusResponse,
  PredictSafetyRequestPayload,
  SafetyPredictionApiResponse,
} from '@/src/types/safetyPrediction';

export async function fetchSafetyModelStatus(
  signal?: AbortSignal
): Promise<ModelStatusResponse> {
  const response = await fetch('/api/predict-safety/status', {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal,
  });

  if (!response.ok) {
    throw new Error(`Unable to check ML model status (HTTP ${response.status}).`);
  }

  return (await response.json()) as ModelStatusResponse;
}

export async function predictRouteSafety(
  payload: PredictSafetyRequestPayload,
  signal?: AbortSignal
): Promise<SafetyPredictionApiResponse> {
  const response = await fetch('/api/predict-safety', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(payload),
    signal,
  });

  let parsed: unknown = null;
  try {
    parsed = await response.json();
  } catch {
    throw new Error(`Unexpected response format from /api/predict-safety (HTTP ${response.status}).`);
  }

  if (
    typeof parsed === 'object' &&
    parsed !== null &&
    'status' in parsed &&
    typeof (parsed as { status: unknown }).status === 'string'
  ) {
    return parsed as SafetyPredictionApiResponse;
  }

  throw new Error(`Invalid prediction API response (HTTP ${response.status}).`);
}
