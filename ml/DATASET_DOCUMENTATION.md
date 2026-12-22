# SafeRoute AI Synthetic Dataset Documentation

**Important Notice:** This dataset (`ml/data/saferoute_synthetic_dataset.csv`) is **100% synthetically generated** for software pipeline development and ML model integration testing. Model accuracy on synthetic data **does not** represent or guarantee real-world personal safety.

## Overview
- **Rows:** 5,000 reproducible records (`RANDOM_SEED = 42`)
- **Features:** 16 input features + 1 target column (`risk_level`)
- **Target Classes:** `Low Risk`, `Moderate Risk`, `High Risk`

## 16 Input Features
1. `travel_time_minutes` (float): Estimated route duration in minutes (4.0 – 95.0).
2. `distance_km` (float): Route distance in kilometers (0.6 – 70.0).
3. `hour_of_day` (int): Departure hour in 24-hour format (0 – 23).
4. `is_night` (int, 0/1): `1` when `hour_of_day >= 19` or `hour_of_day < 6`, else `0`.
5. `is_weekend` (int, 0/1): `1` for Saturday/Sunday patterns, else `0`.
6. `lighting_condition` (category): `Well-lit`, `Moderate`, `Poor`, `Unlit`.
7. `weather_condition` (category): `Clear`, `Cloudy`, `Rain`, `Fog`, `Storm`.
8. `traffic_level` (category): `Low`, `Moderate`, `High`, `Congested`.
9. `crowd_level` (category): `Busy`, `Moderate`, `Sparse`, `Isolated`.
10. `road_type` (category): `Highway`, `Main Arterial`, `Residential`, `Rural`, `Alleyway`.
11. `road_connectivity` (float, 0.1 – 1.0): Street intersection connectivity index.
12. `road_density` (float, 0.1 – 1.0): Surrounding road network density index.
13. `road_quality` (category): `Good`, `Fair`, `Poor`.
14. `incident_history_count` (int, 0 – 15): Historical safety incident count along the corridor.
15. `pedestrian_infrastructure` (category): `Sidewalks & Crossings`, `Partial Sidewalks`, `None`.
16. `emergency_access_score` (float, 0.1 – 1.0): Proximity/access index to emergency responders.

## How Synthetic Labels Are Generated
1. Each feature contributes an explicit risk weight (higher risk for `Poor`/`Unlit` lighting, higher `incident_history_count`, `Alleyway`/`Rural` road types, `Isolated` crowd levels, `Storm`/`Fog` weather, `Poor` road quality, late-night travel, low connectivity/emergency access, and very long travel times).
2. A continuous `risk_score` is computed by summing feature risk contributions plus mild reproducible Gaussian noise (`sigma = 0.45`, `seed = 42`) to model real-world ambiguity.
3. Quantile-calibrated thresholds on `risk_score` assign the 3 classes:
   - **Low Risk:** lowest ~35% of `risk_score`
   - **Moderate Risk:** middle ~40% of `risk_score`
   - **High Risk:** highest ~25% of `risk_score`
4. ~3% realistic missingness is injected into non-core environmental columns so the preprocessing `SimpleImputer` learns to handle unavailable live features cleanly.
