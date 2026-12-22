import type { ComputedRouteOption } from '@/src/types/route';
import {
  type SafetyPredictionSuccessResponse,
  type SafetyRiskCategory,
  getRoutePredictionKey,
} from '@/src/types/safetyPrediction';

const RISK_CATEGORY_RANK: Record<SafetyRiskCategory, number> = {
  Low: 0,
  Moderate: 1,
  High: 2,
};

export interface RouteRecommendationResult {
  recommendedRoute: ComputedRouteOption;
  prediction: SafetyPredictionSuccessResponse;
  reasons: string[];
  comparedCount: number;
  hasMissingPredictions: boolean;
}

function getComparableRiskProbability(prediction: SafetyPredictionSuccessResponse): number {
  // When Low Risk has multi-class probabilities, compute elevated risk = P(Moderate) + P(High)
  // so higher Low-Risk confidence ranks lower-risk than lower Low-Risk confidence.
  if (prediction.riskCategory === 'Low' && prediction.classProbabilities) {
    const lowProb = prediction.classProbabilities.Low;
    if (typeof lowProb === 'number' && Number.isFinite(lowProb)) {
      return Number(Math.max(0, 1 - lowProb).toFixed(4));
    }
  }
  return prediction.riskProbability;
}

function getSortableDuration(route: ComputedRouteOption): number {
  return typeof route.durationMillis === 'number' && Number.isFinite(route.durationMillis)
    ? route.durationMillis
    : Number.POSITIVE_INFINITY;
}

export function computeRouteRecommendation(
  routes: ComputedRouteOption[],
  predictionsByRouteId: Record<string, SafetyPredictionSuccessResponse>
): RouteRecommendationResult | null {
  if (routes.length === 0) {
    return null;
  }

  const pairs = routes.map((route) => ({
    route,
    prediction: predictionsByRouteId[getRoutePredictionKey(route)] ?? null,
  }));

  const missingAny = pairs.some((item) => item.prediction === null);
  if (missingAny) {
    return null;
  }

  const validPairs = pairs as Array<{
    route: ComputedRouteOption;
    prediction: SafetyPredictionSuccessResponse;
  }>;

  const sorted = [...validPairs].sort((a, b) => {
    const rankDiff =
      RISK_CATEGORY_RANK[a.prediction.riskCategory] -
      RISK_CATEGORY_RANK[b.prediction.riskCategory];
    if (rankDiff !== 0) {
      return rankDiff;
    }

    const probA = getComparableRiskProbability(a.prediction);
    const probB = getComparableRiskProbability(b.prediction);
    if (Math.abs(probA - probB) > 1e-4) {
      return probA - probB;
    }

    const durationDiff = getSortableDuration(a.route) - getSortableDuration(b.route);
    if (durationDiff !== 0) {
      return durationDiff;
    }

    return a.route.index - b.route.index;
  });

  const winner = sorted[0];
  if (!winner) return null;

  const reasons: string[] = [];
  const others = sorted.slice(1);

  if (others.length === 0) {
    reasons.push(
      `Only one ${winner.route.structuredData.travelModeLabel.toLowerCase()} route was returned and analyzed with an estimated ${winner.prediction.riskCategory} Risk (${(winner.prediction.riskProbability * 100).toFixed(1)}% probability).`
    );
  } else {
    const winnerRank = RISK_CATEGORY_RANK[winner.prediction.riskCategory];
    const hasStrictlyHigherRiskOther = others.some(
      (item) => RISK_CATEGORY_RANK[item.prediction.riskCategory] > winnerRank
    );
    const sameCategoryOthers = others.filter(
      (item) => RISK_CATEGORY_RANK[item.prediction.riskCategory] === winnerRank
    );

    if (hasStrictlyHigherRiskOther) {
      reasons.push(
        `Received the lowest predicted risk category (${winner.prediction.riskCategory} Risk) across ${validPairs.length} analyzed routes.`
      );
    } else {
      reasons.push(
        `All ${validPairs.length} routes share the same ${winner.prediction.riskCategory} Risk category.`
      );
    }

    if (sameCategoryOthers.length > 0) {
      const winnerComparableProb = getComparableRiskProbability(winner.prediction);
      const allSameProb = sameCategoryOthers.every(
        (item) => Math.abs(getComparableRiskProbability(item.prediction) - winnerComparableProb) <= 1e-4
      );

      if (!allSameProb) {
        if (winner.prediction.riskCategory === 'Low' && winner.prediction.classProbabilities) {
          reasons.push(
            `Achieved the lowest combined Moderate/High risk probability (${(winnerComparableProb * 100).toFixed(1)}%) among ${winner.prediction.riskCategory} Risk options.`
          );
        } else {
          reasons.push(
            `Had the lowest predicted risk probability (${(winner.prediction.riskProbability * 100).toFixed(1)}%) among ${winner.prediction.riskCategory} Risk options.`
          );
        }
      } else {
        reasons.push(
          `Risk category and risk probabilities are equal; selected for shorter estimated travel time (${winner.route.durationText}).`
        );
      }
    }
  }

  reasons.push(
    `Estimated travel metrics: ${winner.route.distanceText} in ${winner.route.durationText}.`
  );

  return {
    recommendedRoute: winner.route,
    prediction: winner.prediction,
    reasons,
    comparedCount: validPairs.length,
    hasMissingPredictions: false,
  };
}
