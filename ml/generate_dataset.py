"""Reproducible synthetic dataset generator for SafeRoute AI (5,000 rows, 16 features).

Produces synthetic training data strictly for ML pipeline verification.
Synthetic labels do NOT represent real-world safety measurements.
"""

from pathlib import Path
import numpy as np
import pandas as pd

RANDOM_SEED = 42
NUM_RECORDS = 5000

FEATURE_COLUMNS = [
    "travel_time_minutes",
    "distance_km",
    "hour_of_day",
    "is_night",
    "is_weekend",
    "lighting_condition",
    "weather_condition",
    "traffic_level",
    "crowd_level",
    "road_type",
    "road_connectivity",
    "road_density",
    "road_quality",
    "incident_history_count",
    "pedestrian_infrastructure",
    "emergency_access_score",
]

TARGET_COLUMN = "risk_level"


def generate_synthetic_dataset(
    num_records: int = NUM_RECORDS,
    seed: int = RANDOM_SEED,
) -> pd.DataFrame:
    rng = np.random.default_rng(seed)

    # 1. Spatial & temporal travel features
    distance_km = np.round(rng.uniform(0.8, 65.0, size=num_records), 2)
    avg_speed_kmh = rng.uniform(18.0, 68.0, size=num_records)
    travel_time_minutes = np.round(
        np.clip((distance_km / avg_speed_kmh) * 60.0 + rng.normal(3.0, 2.5, size=num_records), 4.0, 120.0),
        2,
    )
    hour_of_day = rng.integers(0, 24, size=num_records)
    is_night = np.where((hour_of_day >= 19) | (hour_of_day < 6), 1, 0)
    is_weekend = rng.choice([0, 1], size=num_records, p=[0.71, 0.29])

    # 2. Road network & physical environment features
    road_type = rng.choice(
        ["Highway", "Main Arterial", "Residential", "Rural", "Alleyway"],
        size=num_records,
        p=[0.18, 0.34, 0.28, 0.12, 0.08],
    )
    road_connectivity = np.round(rng.beta(2.5, 2.0, size=num_records) * 0.9 + 0.1, 3)
    road_density = np.round(rng.beta(2.2, 2.2, size=num_records) * 0.9 + 0.1, 3)
    road_quality = rng.choice(["Good", "Fair", "Poor"], size=num_records, p=[0.46, 0.37, 0.17])
    pedestrian_infrastructure = rng.choice(
        ["Sidewalks & Crossings", "Partial Sidewalks", "None"],
        size=num_records,
        p=[0.45, 0.35, 0.20],
    )
    emergency_access_score = np.round(rng.beta(2.6, 2.1, size=num_records) * 0.9 + 0.1, 3)

    # 3. Dynamic environmental & contextual risk factors
    lighting_probs_day = [0.65, 0.25, 0.08, 0.02]
    lighting_probs_night = [0.24, 0.32, 0.28, 0.16]
    lighting_choices = ["Well-lit", "Moderate", "Poor", "Unlit"]
    lighting_condition = np.array([
        rng.choice(lighting_choices, p=lighting_probs_night if night == 1 else lighting_probs_day)
        for night in is_night
    ])

    weather_condition = rng.choice(
        ["Clear", "Cloudy", "Rain", "Fog", "Storm"],
        size=num_records,
        p=[0.44, 0.24, 0.18, 0.08, 0.06],
    )
    traffic_level = rng.choice(
        ["Low", "Moderate", "High", "Congested"],
        size=num_records,
        p=[0.28, 0.38, 0.22, 0.12],
    )
    crowd_level = np.array([
        rng.choice(
            ["Busy", "Moderate", "Sparse", "Isolated"],
            p=[0.12, 0.28, 0.36, 0.24] if night == 1 else [0.34, 0.38, 0.20, 0.08],
        )
        for night in is_night
    ])

    # Incident history correlates mildly with alleyway/rural isolation and poor lighting
    incident_base = rng.poisson(1.8, size=num_records).astype(float)
    incident_base += np.where(road_type == "Alleyway", 2.8, 0.0)
    incident_base += np.where(lighting_condition == "Unlit", 1.9, 0.0)
    incident_base += np.where(lighting_condition == "Poor", 1.1, 0.0)
    incident_history_count = np.clip(np.round(incident_base).astype(int), 0, 15)

    # 4. Transparent weighted synthetic risk scoring formula
    lighting_weights = {"Well-lit": 0.0, "Moderate": 0.9, "Poor": 2.2, "Unlit": 3.4}
    weather_weights = {"Clear": 0.0, "Cloudy": 0.3, "Rain": 1.1, "Fog": 1.7, "Storm": 2.5}
    traffic_weights = {"Low": 0.2, "Moderate": 0.5, "High": 1.0, "Congested": 1.5}
    crowd_weights = {"Busy": 0.2, "Moderate": 0.4, "Sparse": 1.2, "Isolated": 2.3}
    road_type_weights = {
        "Main Arterial": 0.3,
        "Residential": 0.5,
        "Highway": 0.7,
        "Rural": 1.6,
        "Alleyway": 2.4,
    }
    road_quality_weights = {"Good": 0.0, "Fair": 0.8, "Poor": 1.8}
    pedestrian_weights = {"Sidewalks & Crossings": 0.0, "Partial Sidewalks": 0.6, "None": 1.4}

    risk_score = (
        np.vectorize(lighting_weights.get)(lighting_condition)
        + np.vectorize(weather_weights.get)(weather_condition)
        + np.vectorize(traffic_weights.get)(traffic_level)
        + np.vectorize(crowd_weights.get)(crowd_level)
        + np.vectorize(road_type_weights.get)(road_type)
        + np.vectorize(road_quality_weights.get)(road_quality)
        + np.vectorize(pedestrian_weights.get)(pedestrian_infrastructure)
        + incident_history_count * 0.48
        + is_night * 1.35
        + is_weekend * 0.20
        + (1.0 - road_connectivity) * 1.45
        + (1.0 - road_density) * 0.95
        + (1.0 - emergency_access_score) * 1.65
        + (travel_time_minutes / 60.0) * 0.75
        + (distance_km / 50.0) * 0.35
        + rng.normal(0.0, 0.45, size=num_records)
    )

    low_cutoff, high_cutoff = np.quantile(risk_score, [0.35, 0.75])
    risk_level = np.where(
        risk_score <= low_cutoff,
        "Low Risk",
        np.where(risk_score <= high_cutoff, "Moderate Risk", "High Risk"),
    )

    df = pd.DataFrame({
        "travel_time_minutes": travel_time_minutes,
        "distance_km": distance_km,
        "hour_of_day": hour_of_day,
        "is_night": is_night,
        "is_weekend": is_weekend,
        "lighting_condition": lighting_condition,
        "weather_condition": weather_condition,
        "traffic_level": traffic_level,
        "crowd_level": crowd_level,
        "road_type": road_type,
        "road_connectivity": road_connectivity,
        "road_density": road_density,
        "road_quality": road_quality,
        "incident_history_count": incident_history_count,
        "pedestrian_infrastructure": pedestrian_infrastructure,
        "emergency_access_score": emergency_access_score,
        TARGET_COLUMN: risk_level,
    })

    # Inject small missingness (3%) in non-core environmental features so imputation is trained
    nullable_cols = [
        "lighting_condition",
        "weather_condition",
        "traffic_level",
        "crowd_level",
        "road_type",
        "road_connectivity",
        "road_density",
        "road_quality",
        "incident_history_count",
        "pedestrian_infrastructure",
        "emergency_access_score",
    ]
    for col in nullable_cols:
        mask = rng.random(num_records) < 0.03
        df.loc[mask, col] = np.nan

    return df


def main() -> None:
    repo_root = Path(__file__).resolve().parent.parent
    output_path = repo_root / "ml" / "data" / "saferoute_synthetic_dataset.csv"
    output_path.parent.mkdir(parents=True, exist_ok=True)

    df = generate_synthetic_dataset()
    df.to_csv(output_path, index=False)

    print(f"Generated synthetic dataset: {output_path.relative_to(repo_root)}")
    print(f"Shape: {df.shape[0]} rows x {len(FEATURE_COLUMNS)} features (+1 target)")
    print("Class distribution:")
    print(df[TARGET_COLUMN].value_counts().to_string())


if __name__ == "__main__":
    main()
