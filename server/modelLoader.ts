import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import type {
  ModelExplanationSummary,
  ModelPredictionResult,
  PreparedModelFeatureVector,
  SafetyRiskCategory,
} from './safetyTypes.ts';

const execFileAsync = promisify(execFile);

const APP_ROOT = path.resolve(process.cwd());
const MODELS_DIR = path.resolve(APP_ROOT, 'models');
const DEFAULT_MODEL_CANDIDATES = [
  'models/saferoute_model.joblib',
  'models/saferoute_model.pkl',
  'models/saferoute_model.json',
];
const PREDICT_SCRIPT_RELATIVE = 'models/predict.py';

const VALID_RISK_CATEGORIES: ReadonlySet<string> = new Set(['Low', 'Moderate', 'High']);

export interface ModelStatusInfo {
  modelAvailable: boolean;
  modelName: string | null;
  modelFormat: 'python-joblib' | 'python-pickle' | 'json-artifact' | 'external-service' | null;
  checkedPaths: string[];
  missingArtifacts: string[];
  details: string;
}

function resolveInsideAppRoot(targetPath: string): string | null {
  const resolved = path.resolve(APP_ROOT, targetPath);
  if (resolved === APP_ROOT || !resolved.startsWith(APP_ROOT + path.sep)) {
    return null;
  }
  return resolved;
}

function validateExternalServiceUrl(rawUrl: string): URL | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    const host = parsed.hostname.toLowerCase();
    // Block cloud metadata endpoint even if operator sets env var
    if (host === '169.254.169.254' || host === 'metadata.google.internal') {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function inspectTrainedModelAvailability(): ModelStatusInfo {
  const configuredService = process.env.ML_SERVICE_URL?.trim() ?? '';
  if (configuredService) {
    const validUrl = validateExternalServiceUrl(configuredService);
    if (validUrl) {
      return {
        modelAvailable: true,
        modelName: 'External ML Safety Service',
        modelFormat: 'external-service',
        checkedPaths: [validUrl.origin],
        missingArtifacts: [],
        details: 'Configured external ML prediction service URL.',
      };
    }
  }

  const configuredModel = process.env.ML_MODEL_PATH?.trim() ?? '';
  const candidateRelPaths = configuredModel ? [configuredModel] : [...DEFAULT_MODEL_CANDIDATES];

  const checkedPaths: string[] = [];

  for (const relPath of candidateRelPaths) {
    const safePath = resolveInsideAppRoot(relPath);
    if (!safePath) continue;

    const relativeDisplay = path.relative(APP_ROOT, safePath);
    checkedPaths.push(relativeDisplay);

    if (fs.existsSync(safePath) && fs.statSync(safePath).isFile()) {
      const ext = path.extname(safePath).toLowerCase();
      if (ext === '.joblib' || ext === '.pkl') {
        const scriptPath = resolveInsideAppRoot(PREDICT_SCRIPT_RELATIVE);
        const hasScript = Boolean(
          scriptPath && fs.existsSync(scriptPath) && fs.statSync(scriptPath).isFile()
        );

        if (!hasScript) {
          return {
            modelAvailable: false,
            modelName: null,
            modelFormat: null,
            checkedPaths,
            missingArtifacts: [PREDICT_SCRIPT_RELATIVE],
            details: `Found trained model file "${relativeDisplay}", but "${PREDICT_SCRIPT_RELATIVE}" is missing to load and run scikit-learn/joblib inference.`,
          };
        }

        return {
          modelAvailable: true,
          modelName: path.basename(safePath),
          modelFormat: ext === '.joblib' ? 'python-joblib' : 'python-pickle',
          checkedPaths,
          missingArtifacts: [],
          details: `Loaded trained Python model "${relativeDisplay}".`,
        };
      }

      if (ext === '.json') {
        try {
          const parsed = JSON.parse(fs.readFileSync(safePath, 'utf-8')) as Record<string, unknown>;
          if (parsed && parsed.trained === true && typeof parsed.modelName === 'string') {
            return {
              modelAvailable: true,
              modelName: parsed.modelName,
              modelFormat: 'json-artifact',
              checkedPaths,
              missingArtifacts: [],
              details: `Loaded trained JSON model artifact "${relativeDisplay}".`,
            };
          }
        } catch {
          return {
            modelAvailable: false,
            modelName: null,
            modelFormat: null,
            checkedPaths,
            missingArtifacts: [relativeDisplay],
            details: `Found "${relativeDisplay}", but it is not a valid trained model artifact.`,
          };
        }
      }
    }
  }

  const missingArtifacts = [
    !fs.existsSync(MODELS_DIR) ? 'models/ directory' : null,
    'models/saferoute_model.joblib (or .pkl trained scikit-learn/ML model)',
    'models/predict.py (Python inference script matching training feature preprocessing)',
  ].filter((item): item is string => Boolean(item));

  return {
    modelAvailable: false,
    modelName: null,
    modelFormat: null,
    checkedPaths,
    missingArtifacts,
    details:
      'No trained ML safety model file or inference service is available in the workspace. Safety predictions remain disabled until a trained model is provided.',
  };
}

function normalizeModelOutput(raw: unknown, fallbackModelName: string): ModelPredictionResult {
  if (typeof raw !== 'object' || raw === null) {
    throw new Error('Model returned an invalid non-object prediction response.');
  }

  const record = raw as Record<string, unknown>;
  const category = record.riskCategory;
  const probability = record.riskProbability;
  const modelName =
    typeof record.modelName === 'string' && record.modelName.trim().length > 0
      ? record.modelName.trim()
      : fallbackModelName;
  const timestamp =
    typeof record.predictionTimestamp === 'string' && record.predictionTimestamp.trim().length > 0
      ? record.predictionTimestamp.trim()
      : new Date().toISOString();

  if (typeof category !== 'string' || !VALID_RISK_CATEGORIES.has(category)) {
    throw new Error("Model output missing valid riskCategory ('Low' | 'Moderate' | 'High').");
  }

  if (
    typeof probability !== 'number' ||
    !Number.isFinite(probability) ||
    probability < 0 ||
    probability > 1
  ) {
    throw new Error('Model output missing valid riskProbability between 0 and 1.');
  }

  const classProbabilities =
    typeof record.classProbabilities === 'object' &&
    record.classProbabilities !== null &&
    !Array.isArray(record.classProbabilities)
      ? (record.classProbabilities as Record<string, number>)
      : undefined;

  const expectedRiskScore =
    typeof record.expectedRiskScore === 'number' && Number.isFinite(record.expectedRiskScore)
      ? Number(record.expectedRiskScore.toFixed(4))
      : undefined;

  const explanationSummary =
    typeof record.explanationSummary === 'object' &&
    record.explanationSummary !== null &&
    !Array.isArray(record.explanationSummary)
      ? (record.explanationSummary as ModelExplanationSummary)
      : undefined;

  return {
    riskCategory: category as SafetyRiskCategory,
    riskProbability: Number(probability.toFixed(4)),
    expectedRiskScore,
    classProbabilities,
    modelName,
    syntheticModel: Boolean(record.syntheticModel),
    predictionTimestamp: timestamp,
    explanationSummary,
  };
}

export async function runTrainedModelPrediction(
  featureVector: PreparedModelFeatureVector
): Promise<ModelPredictionResult> {
  const status = inspectTrainedModelAvailability();

  if (!status.modelAvailable || !status.modelFormat) {
    const err = new Error(status.details);
    (err as Error & { code?: string; statusInfo?: ModelStatusInfo }).code = 'TRAINED_MODEL_MISSING';
    (err as Error & { code?: string; statusInfo?: ModelStatusInfo }).statusInfo = status;
    throw err;
  }

  if (status.modelFormat === 'external-service') {
    const rawUrl = process.env.ML_SERVICE_URL?.trim() ?? '';
    const serviceUrl = validateExternalServiceUrl(rawUrl);
    if (!serviceUrl) {
      throw new Error('Configured ML_SERVICE_URL is invalid.');
    }

    const response = await fetch(serviceUrl.toString(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ features: featureVector }),
    });

    if (!response.ok) {
      throw new Error(`External ML service failed with HTTP ${response.status}.`);
    }

    const json: unknown = await response.json();
    return normalizeModelOutput(json, status.modelName ?? 'External ML Safety Service');
  }

  if (status.modelFormat === 'python-joblib' || status.modelFormat === 'python-pickle') {
    const modelRel = status.checkedPaths[status.checkedPaths.length - 1];
    const modelAbs = resolveInsideAppRoot(modelRel);
    const scriptAbs = resolveInsideAppRoot(PREDICT_SCRIPT_RELATIVE);

    if (!modelAbs || !scriptAbs) {
      throw new Error('Model path failed workspace confinement verification.');
    }

    const { stdout } = await execFileAsync(
      'python3',
      [scriptAbs, modelAbs, JSON.stringify(featureVector)],
      {
        timeout: 15000,
        maxBuffer: 256 * 1024,
      }
    );

    const parsed: unknown = JSON.parse(stdout.trim());
    return normalizeModelOutput(parsed, status.modelName ?? 'SafeRoute Trained ML Model');
  }

  throw new Error(
    'Trained model artifact format requires a compatible inference runner before predictions can be generated.'
  );
}
