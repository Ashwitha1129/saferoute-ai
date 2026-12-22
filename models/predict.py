"""Inference & exact tree-path explanation runner for SafeRoute AI Random Forest pipeline."""

import json
import sys
from datetime import datetime, timezone
from pathlib import Path

import joblib
import numpy as np
import pandas as pd

CATEGORY_MAP = {
    "Low Risk": "Low",
    "Moderate Risk": "Moderate",
    "High Risk": "High",
    "Low": "Low",
    "Moderate": "Moderate",
    "High": "High",
}

RISK_SEVERITY_WEIGHTS = {
    "Low Risk": 0.0,
    "Moderate Risk": 0.5,
    "High Risk": 1.0,
    "Low": 0.0,
    "Moderate": 0.5,
    "High": 1.0,
}

FEATURE_META = {
    "lighting_condition": ("Lighting Conditions", "Street lighting condition along the corridor"),
    "weather_condition": ("Weather Conditions", "Weather visibility and surface conditions"),
    "traffic_level": ("Traffic Level", "Estimated traffic congestion level"),
    "crowd_level": ("Crowd Level", "Pedestrian and street activity level"),
    "road_type": ("Road Type", "Road classification (arterial, residential, highway, alleyway)"),
    "road_quality": ("Road Quality", "Pavement and road surface condition"),
    "road_connectivity": ("Road Connectivity", "Street network intersection connectivity"),
    "road_density": ("Road Density", "Surrounding road network density"),
    "incident_history_count": ("Historical Incident Count", "Past safety incident count on record"),
    "travel_time_minutes": ("Travel Time", "Estimated trip duration in minutes"),
    "distance_km": ("Route Distance", "Total route distance in kilometers"),
    "hour_of_day": ("Departure Hour", "Time of day for the planned trip"),
    "is_night": ("Nighttime Travel", "Whether the journey takes place at night"),
    "is_weekend": ("Weekend Travel", "Whether the journey takes place on a weekend"),
    "pedestrian_infrastructure": ("Pedestrian Infrastructure", "Sidewalks and crossing availability"),
    "emergency_access_score": ("Emergency Access Score", "Access to nearby emergency response routes"),
}

DISPLAY_PRIORITY_ORDER = [
    "lighting_condition",
    "weather_condition",
    "traffic_level",
    "crowd_level",
    "road_type",
    "road_quality",
    "road_connectivity",
    "incident_history_count",
    "travel_time_minutes",
    "emergency_access_score",
    "distance_km",
    "is_night",
    "hour_of_day",
    "road_density",
    "pedestrian_infrastructure",
    "is_weekend",
]


def map_transformed_columns_to_original(preprocessor, numeric_features, categorical_features):
    """Map each transformed column index in ColumnTransformer back to its original feature name."""
    col_map = []
    for num_col in numeric_features:
        col_map.append(num_col)

    cat_pipeline = preprocessor.named_transformers_["cat"]
    encoder = cat_pipeline.named_steps["encoder"]
    for cat_col, categories in zip(categorical_features, encoder.categories_):
        for _ in categories:
            col_map.append(cat_col)

    return col_map


def compute_exact_tree_path_contributions(pipeline, input_df, numeric_features, categorical_features):
    """Compute exact per-prediction additive contributions (Saabas tree-path decomposition).

    For each decision tree in the RandomForestClassifier, we traverse from root to leaf
    for the single transformed input sample X_vec and accumulate:
        delta = risk_score(child_node) - risk_score(parent_node)
    where risk_score(node) = 0.0*P(Low) + 0.5*P(Moderate) + 1.0*P(High).

    Averaged across all trees, baseline_risk_score + sum(contributions) equals the exact
    predicted risk score of the RandomForest model for this individual route.
    """
    preprocessor = pipeline.named_steps["preprocessor"]
    classifier = pipeline.named_steps["classifier"]

    transformed = preprocessor.transform(input_df)
    if hasattr(transformed, "toarray"):
        x_vec = transformed.toarray()[0]
    else:
        x_vec = np.asarray(transformed)[0]

    col_to_orig = map_transformed_columns_to_original(
        preprocessor, numeric_features, categorical_features
    )
    if len(col_to_orig) != len(x_vec):
        raise ValueError(
            f"Transformed feature width mismatch: expected {len(col_to_orig)}, got {len(x_vec)}"
        )

    classes = [str(c) for c in classifier.classes_]
    weights_arr = np.array([RISK_SEVERITY_WEIGHTS[c] for c in classes], dtype=float)

    n_trees = len(classifier.estimators_)
    transformed_contribs = np.zeros(len(x_vec), dtype=float)
    baseline_sum = 0.0

    for estimator in classifier.estimators_:
        tree = estimator.tree_
        node = 0

        root_counts = tree.value[0][0]
        root_probs = root_counts / root_counts.sum()
        current_risk = float(np.dot(root_probs, weights_arr))
        baseline_sum += current_risk

        while tree.children_left[node] != tree.children_right[node]:
            feat_idx = int(tree.feature[node])
            threshold = float(tree.threshold[node])

            if x_vec[feat_idx] <= threshold:
                next_node = int(tree.children_left[node])
            else:
                next_node = int(tree.children_right[node])

            next_counts = tree.value[next_node][0]
            next_probs = next_counts / next_counts.sum()
            next_risk = float(np.dot(next_probs, weights_arr))

            transformed_contribs[feat_idx] += next_risk - current_risk
            current_risk = next_risk
            node = next_node

    baseline_risk = baseline_sum / n_trees
    avg_contribs = transformed_contribs / n_trees

    orig_contribs = {}
    for idx, orig_name in enumerate(col_to_orig):
        orig_contribs[orig_name] = orig_contribs.get(orig_name, 0.0) + float(avg_contribs[idx])

    return baseline_risk, orig_contribs, weights_arr


def format_raw_value(feature_key, raw_value):
    if raw_value is None:
        return None
    if feature_key == "is_night":
        return "Nighttime" if int(raw_value) == 1 else "Daytime"
    if feature_key == "is_weekend":
        return "Weekend" if int(raw_value) == 1 else "Weekday"
    if feature_key == "hour_of_day":
        return f"{int(raw_value):02d}:00"
    if feature_key == "travel_time_minutes":
        return f"{round(float(raw_value), 1)} min"
    if feature_key == "distance_km":
        return f"{round(float(raw_value), 2)} km"
    return raw_value


def main() -> None:
    if len(sys.argv) < 3:
        raise ValueError("Usage: predict.py <model_path> <features_json>")

    model_path = Path(sys.argv[1])
    raw_features = json.loads(sys.argv[2])

    if not model_path.is_file():
        raise FileNotFoundError(f"Trained model file not found: {model_path}")

    bundle = joblib.load(model_path)
    pipeline = bundle["pipeline"]
    feature_columns = bundle["featureColumns"]
    numeric_features = bundle["numericFeatures"]
    categorical_features = bundle["categoricalFeatures"]
    model_name = bundle.get("modelName", "SafeRoute RandomForest Classifier")

    row = {}
    for col in feature_columns:
        val = raw_features.get(col, None)
        row[col] = np.nan if val is None else val

    input_df = pd.DataFrame([row], columns=feature_columns)

    predicted_label = str(pipeline.predict(input_df)[0])
    probabilities = pipeline.predict_proba(input_df)[0]
    classes = [str(c) for c in pipeline.classes_]

    class_probs = {}
    predicted_prob = 0.0
    for cls_name, prob in zip(classes, probabilities):
        mapped = CATEGORY_MAP.get(cls_name, cls_name)
        class_probs[mapped] = round(float(prob), 4)
        if cls_name == predicted_label:
            predicted_prob = float(prob)

    risk_category = CATEGORY_MAP.get(predicted_label)
    if risk_category not in ("Low", "Moderate", "High"):
        raise ValueError(f"Unexpected predicted class from model: {predicted_label}")

    baseline_risk, orig_contribs, weights_arr = compute_exact_tree_path_contributions(
        pipeline, input_df, numeric_features, categorical_features
    )
    predicted_risk_score = float(np.dot(probabilities, weights_arr))

    feature_explanations = []
    for key in DISPLAY_PRIORITY_ORDER:
        if key not in orig_contribs:
            continue
        label, desc = FEATURE_META.get(key, (key, ""))
        raw_val = raw_features.get(key, None)
        is_available = raw_val is not None
        contrib = float(orig_contribs[key])

        if not is_available:
            direction = "unavailable"
            explanation = (
                "Data unavailable from current APIs; preprocessing applied the training-set baseline."
            )
        elif contrib >= 0.003:
            direction = "increases_risk"
            explanation = (
                f"Observed value ({format_raw_value(key, raw_val)}) shifted the Random Forest path "
                f"toward higher risk (+{contrib * 100:.1f} risk pts vs. baseline)."
            )
        elif contrib <= -0.003:
            direction = "decreases_risk"
            explanation = (
                f"Observed value ({format_raw_value(key, raw_val)}) shifted the Random Forest path "
                f"toward lower risk ({contrib * 100:.1f} risk pts vs. baseline)."
            )
        else:
            direction = "neutral"
            explanation = (
                f"Observed value ({format_raw_value(key, raw_val)}) had minimal net shift on this prediction."
            )

        feature_explanations.append(
            {
                "featureKey": key,
                "label": label,
                "description": desc,
                "rawValue": format_raw_value(key, raw_val) if is_available else None,
                "availability": "observed" if is_available else "unavailable",
                "contribution": round(contrib, 4),
                "direction": direction,
                "explanation": explanation,
            }
        )

    # Sort observed features by absolute contribution magnitude first, followed by unavailable factors
    observed_factors = sorted(
        [f for f in feature_explanations if f["availability"] == "observed"],
        key=lambda item: abs(item["contribution"]),
        reverse=True,
    )
    unavailable_factors = [f for f in feature_explanations if f["availability"] == "unavailable"]
    ordered_explanations = observed_factors + unavailable_factors

    output = {
        "riskCategory": risk_category,
        "riskProbability": round(predicted_prob, 4),
        "expectedRiskScore": round(predicted_risk_score, 4),
        "classProbabilities": class_probs,
        "modelName": model_name,
        "syntheticModel": bool(bundle.get("datasetInfo", {}).get("synthetic", True)),
        "predictionTimestamp": datetime.now(timezone.utc).isoformat(),
        "explanationSummary": {
            "method": "Exact Random Forest Tree-Path Decomposition (Saabas Additive Contributions)",
            "treeCount": len(pipeline.named_steps["classifier"].estimators_),
            "baselineRiskScore": round(baseline_risk, 4),
            "predictedRiskScore": round(predicted_risk_score, 4),
            "howModelWorks": (
                "The Random Forest averages predictions across 220 decision trees trained on 16 route and "
                "environmental features. Each tree-path split compares your route's inputs against learned "
                "thresholds; summing each feature's risk shift across every tree yields its exact individual "
                "contribution relative to the training baseline. Model explanations reflect statistical patterns "
                "in synthetic training data and do not prove real-world causation."
            ),
            "factors": ordered_explanations,
        },
    }

    print(json.dumps(output))


if __name__ == "__main__":
    main()
