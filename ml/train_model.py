"""Reproducible training script for SafeRoute AI Random Forest safety classifier."""

import json
from datetime import datetime, timezone
from pathlib import Path

import joblib
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import RandomForestClassifier
from sklearn.impute import SimpleImputer
from sklearn.metrics import (
    accuracy_score,
    classification_report,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
)
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

from generate_dataset import FEATURE_COLUMNS, TARGET_COLUMN, generate_synthetic_dataset

RANDOM_SEED = 42
MODEL_NAME = "SafeRoute RandomForest Classifier v1 (Synthetic)"

NUMERIC_FEATURES = [
    "travel_time_minutes",
    "distance_km",
    "hour_of_day",
    "is_night",
    "is_weekend",
    "road_connectivity",
    "road_density",
    "incident_history_count",
    "emergency_access_score",
]

CATEGORICAL_FEATURES = [
    "lighting_condition",
    "weather_condition",
    "traffic_level",
    "crowd_level",
    "road_type",
    "road_quality",
    "pedestrian_infrastructure",
]

CLASS_ORDER = ["Low Risk", "Moderate Risk", "High Risk"]


def build_training_pipeline() -> Pipeline:
    numeric_transformer = Pipeline(
        steps=[
            ("imputer", SimpleImputer(strategy="median")),
            ("scaler", StandardScaler()),
        ]
    )

    categorical_transformer = Pipeline(
        steps=[
            ("imputer", SimpleImputer(strategy="constant", fill_value="Unavailable")),
            ("encoder", OneHotEncoder(handle_unknown="ignore")),
        ]
    )

    preprocessor = ColumnTransformer(
        transformers=[
            ("num", numeric_transformer, NUMERIC_FEATURES),
            ("cat", categorical_transformer, CATEGORICAL_FEATURES),
        ]
    )

    classifier = RandomForestClassifier(
        n_estimators=220,
        max_depth=16,
        min_samples_leaf=2,
        random_state=RANDOM_SEED,
        n_jobs=-1,
    )

    return Pipeline(
        steps=[
            ("preprocessor", preprocessor),
            ("classifier", classifier),
        ]
    )


def main() -> None:
    repo_root = Path(__file__).resolve().parent.parent
    dataset_path = repo_root / "ml" / "data" / "saferoute_synthetic_dataset.csv"
    model_path = repo_root / "models" / "saferoute_model.joblib"
    metrics_path = repo_root / "models" / "training_metrics.json"

    dataset_path.parent.mkdir(parents=True, exist_ok=True)
    model_path.parent.mkdir(parents=True, exist_ok=True)

    # Always ensure reproducible dataset exists on disk
    df = generate_synthetic_dataset()
    df.to_csv(dataset_path, index=False)

    X = df[FEATURE_COLUMNS]
    y = df[TARGET_COLUMN]

    X_train, X_test, y_train, y_test = train_test_split(
        X,
        y,
        test_size=0.20,
        random_state=RANDOM_SEED,
        stratify=y,
    )

    pipeline = build_training_pipeline()
    pipeline.fit(X_train, y_train)

    y_pred = pipeline.predict(X_test)

    accuracy = float(accuracy_score(y_test, y_pred))
    precision_weighted = float(precision_score(y_test, y_pred, average="weighted", zero_division=0))
    recall_weighted = float(recall_score(y_test, y_pred, average="weighted", zero_division=0))
    f1_weighted = float(f1_score(y_test, y_pred, average="weighted", zero_division=0))
    cm = confusion_matrix(y_test, y_pred, labels=CLASS_ORDER)
    report_dict = classification_report(
        y_test, y_pred, labels=CLASS_ORDER, output_dict=True, zero_division=0
    )

    evaluation_metrics = {
        "trainSamples": int(len(X_train)),
        "testSamples": int(len(X_test)),
        "accuracy": round(accuracy, 4),
        "precisionWeighted": round(precision_weighted, 4),
        "recallWeighted": round(recall_weighted, 4),
        "f1Weighted": round(f1_weighted, 4),
        "confusionMatrixLabels": CLASS_ORDER,
        "confusionMatrix": cm.tolist(),
        "perClassMetrics": {
            cls: {
                "precision": round(float(report_dict[cls]["precision"]), 4),
                "recall": round(float(report_dict[cls]["recall"]), 4),
                "f1Score": round(float(report_dict[cls]["f1-score"]), 4),
                "support": int(report_dict[cls]["support"]),
            }
            for cls in CLASS_ORDER
        },
    }

    trained_at = datetime.now(timezone.utc).isoformat()

    model_bundle = {
        "pipeline": pipeline,
        "modelName": MODEL_NAME,
        "featureColumns": FEATURE_COLUMNS,
        "numericFeatures": NUMERIC_FEATURES,
        "categoricalFeatures": CATEGORICAL_FEATURES,
        "classes": list(pipeline.classes_),
        "datasetInfo": {
            "path": str(dataset_path.relative_to(repo_root)),
            "records": int(len(df)),
            "features": int(len(FEATURE_COLUMNS)),
            "synthetic": True,
            "notice": "Trained on synthetic data only; not a real-world safety guarantee.",
        },
        "evaluationMetrics": evaluation_metrics,
        "trainedAt": trained_at,
    }

    joblib.dump(model_bundle, model_path)

    with open(metrics_path, "w", encoding="utf-8") as f:
        json.dump(
            {
                "modelName": MODEL_NAME,
                "modelPath": str(model_path.relative_to(repo_root)),
                "datasetInfo": model_bundle["datasetInfo"],
                "evaluationMetrics": evaluation_metrics,
                "trainedAt": trained_at,
            },
            f,
            indent=2,
        )

    print("=== Training Complete ===")
    print(f"Saved model bundle: {model_path.relative_to(repo_root)}")
    print(f"Saved metrics JSON: {metrics_path.relative_to(repo_root)}")
    print(f"Train samples: {len(X_train)} | Test samples: {len(X_test)}")
    print(f"Accuracy:  {accuracy:.4f}")
    print(f"Precision (weighted): {precision_weighted:.4f}")
    print(f"Recall (weighted):    {recall_weighted:.4f}")
    print(f"F1-score (weighted):  {f1_weighted:.4f}")
    print("Confusion Matrix (rows=true, cols=pred; order=Low Risk, Moderate Risk, High Risk):")
    print(cm)


if __name__ == "__main__":
    main()
