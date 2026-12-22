import { Router } from 'express';
import {
  type ModelStatusInfo,
  inspectTrainedModelAvailability,
  runTrainedModelPrediction,
} from '../modelLoader.ts';
import {
  buildFeatureAudit,
  prepareModelFeatureVector,
  validateSafetyPredictionRequest,
} from '../validation.ts';

export const predictSafetyRouter = Router();

predictSafetyRouter.get('/status', (_req, res) => {
  const status = inspectTrainedModelAvailability();
  res.status(200).json({
    status: status.modelAvailable ? 'ready' : 'model_unavailable',
    modelAvailable: status.modelAvailable,
    modelName: status.modelName,
    modelFormat: status.modelFormat,
    missingArtifacts: status.missingArtifacts,
    details: status.details,
    timestamp: new Date().toISOString(),
  });
});

predictSafetyRouter.post('/', async (req, res) => {
  const validation = validateSafetyPredictionRequest(req.body);
  if (!validation.ok) {
    res.status(400).json({
      status: 'invalid_request',
      code: 'VALIDATION_ERROR',
      error: 'Invalid route safety prediction request payload.',
      validationErrors: validation.errors,
      timestamp: new Date().toISOString(),
    });
    return;
  }

  const payload = validation.data;
  const featureAudit = buildFeatureAudit(payload.features);
  const featureVector = prepareModelFeatureVector(payload);

  try {
    const prediction = await runTrainedModelPrediction(featureVector);

    res.status(200).json({
      status: 'predicted',
      routeId: payload.routeId,
      riskCategory: prediction.riskCategory,
      riskProbability: prediction.riskProbability,
      expectedRiskScore: prediction.expectedRiskScore,
      classProbabilities: prediction.classProbabilities,
      modelName: prediction.modelName,
      syntheticModel: prediction.syntheticModel,
      dataNotice: prediction.syntheticModel
        ? 'Trained on a synthetic 5,000-record dataset for ML pipeline verification; predictions do not prove real-world safety.'
        : undefined,
      predictionTimestamp: prediction.predictionTimestamp,
      explanationSummary: prediction.explanationSummary,
      featureAudit,
      preparedFeatureVector: featureVector,
    });
  } catch (err) {
    const typedErr = err as Error & { code?: string; statusInfo?: ModelStatusInfo };

    if (typedErr.code === 'TRAINED_MODEL_MISSING') {
      const statusInfo = typedErr.statusInfo ?? inspectTrainedModelAvailability();
      res.status(503).json({
        status: 'model_unavailable',
        code: 'TRAINED_MODEL_MISSING',
        error:
          'No trained ML safety prediction model is available yet. Cannot generate safety predictions without a trained model.',
        details: statusInfo.details,
        missingArtifacts: statusInfo.missingArtifacts,
        checkedPaths: statusInfo.checkedPaths,
        featureAudit,
        preparedFeatureVector: featureVector,
        timestamp: new Date().toISOString(),
      });
      return;
    }

    console.error('ML inference execution failed:', typedErr.message);
    res.status(502).json({
      status: 'prediction_failed',
      code: 'MODEL_INFERENCE_ERROR',
      error: 'The trained ML model could not complete safety prediction right now.',
      featureAudit,
      timestamp: new Date().toISOString(),
    });
  }
});
