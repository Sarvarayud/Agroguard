import json
from pathlib import Path
import joblib
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import RandomForestRegressor
from sklearn.metrics import mean_absolute_error, r2_score
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder

BASE_DIR = Path(__file__).resolve().parent
DATA_PATH = BASE_DIR / "yield_dataset.csv"
MODEL_DIR = BASE_DIR / "model"
MODEL_PATH = MODEL_DIR / "yield_predictor.pkl"
META_PATH = MODEL_DIR / "model_meta.json"

CROPS_BASE_TONS_PER_HA = {
    "Tomato": 35.0,
    "Potato": 25.0,
    "Wheat": 3.8,
    "Rice": 4.8,
    "Cotton": 2.1,
    "Corn": 6.2,
    "Banana": 42.0,
    "Mango": 11.5,
    "Chilli": 9.8,
    "Sugarcane": 78.0,
    "Spinach": 13.0,
    "Lettuce": 21.0,
}

SOIL_MULT = {"Loamy": 1.12, "Clay": 0.94, "Sandy": 0.85, "Black": 1.08, "Red": 0.96}
IRRIG_MULT = {"Drip": 1.15, "Sprinkler": 1.04, "Rainfed": 0.84, "Canal": 1.02}
FERT_MULT = {"Low": 0.88, "Moderate": 1.0, "High": 1.10}
SEASON_MULT = {"Kharif": 1.04, "Rabi": 1.02, "Zaid": 0.94}


def generate_agronomic_dataset(n_samples: int = 5000, seed: int = 42) -> pd.DataFrame:
    rng = np.random.default_rng(seed)
    crops = list(CROPS_BASE_TONS_PER_HA.keys())
    soils = list(SOIL_MULT.keys())
    irrigations = list(IRRIG_MULT.keys())
    fertilizers = list(FERT_MULT.keys())
    seasons = list(SEASON_MULT.keys())

    rows = []
    for _ in range(n_samples):
        crop = rng.choice(crops)
        soil = rng.choice(soils)
        irrigation = rng.choice(irrigations)
        fertilizer = rng.choice(fertilizers)
        season = rng.choice(seasons)
        area_hectares = float(np.round(rng.uniform(0.25, 15.0), 2))
        rainfall_mm = float(np.round(rng.uniform(120.0, 1450.0), 1))
        temperature_c = float(np.round(rng.uniform(16.0, 38.0), 1))

        base = CROPS_BASE_TONS_PER_HA[crop]
        rain_factor = 0.82 if rainfall_mm < 250 else (0.91 if rainfall_mm > 1200 else 1.05)
        temp_factor = 0.90 if temperature_c > 35 else (0.93 if temperature_c < 18 else 1.03)
        noise = float(rng.normal(1.0, 0.04))

        yield_per_ha = (
            base
            * SOIL_MULT[soil]
            * IRRIG_MULT[irrigation]
            * FERT_MULT[fertilizer]
            * SEASON_MULT[season]
            * rain_factor
            * temp_factor
            * noise
        )
        total_yield_tons = max(0.1, round(yield_per_ha * area_hectares, 3))

        rows.append(
            {
                "crop": crop,
                "area_hectares": area_hectares,
                "soil": soil,
                "irrigation": irrigation,
                "fertilizer": fertilizer,
                "season": season,
                "rainfall_mm": rainfall_mm,
                "temperature_c": temperature_c,
                "total_yield_tons": total_yield_tons,
            }
        )

    return pd.DataFrame(rows)


def train() -> None:
    MODEL_DIR.mkdir(parents=True, exist_ok=True)
    df = generate_agronomic_dataset()
    df.to_csv(DATA_PATH, index=False)

    feature_cols = [
        "crop",
        "area_hectares",
        "soil",
        "irrigation",
        "fertilizer",
        "season",
        "rainfall_mm",
        "temperature_c",
    ]
    X = df[feature_cols]
    y = df["total_yield_tons"]

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42
    )

    categorical_features = ["crop", "soil", "irrigation", "fertilizer", "season"]
    numeric_features = ["area_hectares", "rainfall_mm", "temperature_c"]

    preprocessor = ColumnTransformer(
        transformers=[
            ("cat", OneHotEncoder(handle_unknown="ignore"), categorical_features),
            ("num", "passthrough", numeric_features),
        ]
    )

    pipeline = Pipeline(
        steps=[
            ("preprocessor", preprocessor),
            (
                "regressor",
                RandomForestRegressor(
                    n_estimators=120, max_depth=16, random_state=42, n_jobs=-1
                ),
            ),
        ]
    )

    pipeline.fit(X_train, y_train)
    preds = pipeline.predict(X_test)
    r2 = float(r2_score(y_test, preds))
    mae = float(mean_absolute_error(y_test, preds))

    joblib.dump(pipeline, MODEL_PATH)

    meta = {
        "model_type": "RandomForestRegressor",
        "n_samples": len(df),
        "r2_score": round(r2, 4),
        "mae_tons": round(mae, 3),
        "confidence_pct": round(min(99.0, max(75.0, r2 * 100.0)), 1),
        "supported_crops": sorted(CROPS_BASE_TONS_PER_HA.keys()),
    }
    META_PATH.write_text(json.dumps(meta, indent=2), encoding="utf-8")
    print(json.dumps(meta))


if __name__ == "__main__":
    train()
