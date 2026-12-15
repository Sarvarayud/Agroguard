import json
import sys
from datetime import datetime, timedelta
from pathlib import Path
import joblib
import pandas as pd

BASE_DIR = Path(__file__).resolve().parent
MODEL_PATH = BASE_DIR / "model" / "yield_predictor.pkl"
META_PATH = BASE_DIR / "model" / "model_meta.json"

CROP_BASELINE_PER_HA = {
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

# Average INR per ton farmgate price and crop growth duration (days)
CROP_ECONOMICS = {
    "Tomato": {"price_per_ton": 18000, "cost_per_ha": 85000, "days": 95},
    "Potato": {"price_per_ton": 14000, "cost_per_ha": 75000, "days": 105},
    "Wheat": {"price_per_ton": 22750, "cost_per_ha": 35000, "days": 120},
    "Rice": {"price_per_ton": 23000, "cost_per_ha": 42000, "days": 115},
    "Cotton": {"price_per_ton": 66000, "cost_per_ha": 52000, "days": 150},
    "Corn": {"price_per_ton": 20900, "cost_per_ha": 34000, "days": 100},
    "Banana": {"price_per_ton": 16000, "cost_per_ha": 110000, "days": 270},
    "Mango": {"price_per_ton": 42000, "cost_per_ha": 70000, "days": 130},
    "Chilli": {"price_per_ton": 65000, "cost_per_ha": 90000, "days": 125},
    "Sugarcane": {"price_per_ton": 3400, "cost_per_ha": 95000, "days": 300},
    "Spinach": {"price_per_ton": 15000, "cost_per_ha": 32000, "days": 45},
    "Lettuce": {"price_per_ton": 22000, "cost_per_ha": 45000, "days": 55},
}

SOIL_NORMALIZE = {
    "poor": "Sandy",
    "sandy": "Sandy",
    "clay": "Clay",
    "average": "Clay",
    "good": "Loamy",
    "loamy": "Loamy",
    "black": "Black",
    "red": "Red",
}

IRRIG_NORMALIZE = {
    "drip": "Drip",
    "true": "Drip",
    "sprinkler": "Sprinkler",
    "canal": "Canal",
    "rainfed": "Rainfed",
    "false": "Rainfed",
    "none": "Rainfed",
}

FERT_NORMALIZE = {
    "low": "Low",
    "moderate": "Moderate",
    "high": "High",
}

SEASON_NORMALIZE = {
    "kharif": "Kharif",
    "rabi": "Rabi",
    "zaid": "Zaid",
}


_YIELD_MODEL = None
_META_CACHE = None


def load_yield_model():
    global _YIELD_MODEL
    if _YIELD_MODEL is not None:
        return _YIELD_MODEL
    if not MODEL_PATH.exists():
        raise FileNotFoundError(f"Trained yield model not found at {MODEL_PATH}")
    model = joblib.load(MODEL_PATH)
    if hasattr(model, "named_steps") and "regressor" in model.named_steps:
        model.named_steps["regressor"].n_jobs = 1
    elif hasattr(model, "n_jobs"):
        model.n_jobs = 1
    _YIELD_MODEL = model
    return _YIELD_MODEL


def predict_yield(
    crop: str,
    area: float,
    soil: str = "Loamy",
    irrigation: str = "Drip",
    fertilizer: str = "Moderate",
    season: str = "Kharif",
    rainfall_mm: float = 650.0,
    temperature_c: float = 26.0,
    area_unit: str = "Acres",
):
    model = load_yield_model()
    meta = json.loads(META_PATH.read_text(encoding="utf-8")) if META_PATH.exists() else {}

    crop_clean = str(crop).strip().title()
    soil_clean = SOIL_NORMALIZE.get(str(soil).strip().lower(), "Loamy")
    irrig_clean = IRRIG_NORMALIZE.get(str(irrigation).strip().lower(), "Drip")
    fert_clean = FERT_NORMALIZE.get(str(fertilizer).strip().lower(), "Moderate")
    season_clean = SEASON_NORMALIZE.get(str(season).strip().lower(), "Kharif")

    area_val = float(area)
    if area_val <= 0:
        raise ValueError("area must be greater than 0")
    if crop_clean not in CROP_BASELINE_PER_HA:
        raise ValueError(f"Unsupported crop: {crop_clean}")
    area_hectares = area_val * 0.404686 if area_unit.lower().startswith("acre") else area_val

    sample = pd.DataFrame(
        [
            {
                "crop": crop_clean,
                "area_hectares": area_hectares,
                "soil": soil_clean,
                "irrigation": irrig_clean,
                "fertilizer": fert_clean,
                "season": season_clean,
                "rainfall_mm": float(rainfall_mm),
                "temperature_c": float(temperature_c),
            }
        ]
    )

    predicted_tons = max(0.05, float(model.predict(sample)[0]))
    total_tons = round(predicted_tons, 2)
    per_hectare = round(total_tons / max(area_hectares, 0.01), 2)

    baseline = CROP_BASELINE_PER_HA.get(crop_clean, per_hectare)
    ratio = per_hectare / max(baseline, 0.01)
    if ratio >= 1.10:
        category = "EXCELLENT"
    elif ratio >= 0.94:
        category = "GOOD"
    elif ratio >= 0.78:
        category = "AVERAGE"
    else:
        category = "LOW"

    econ = CROP_ECONOMICS.get(crop_clean, {"price_per_ton": 20000, "cost_per_ha": 50000, "days": 100})
    gross_revenue = total_tons * econ["price_per_ton"]
    est_cost = area_hectares * econ["cost_per_ha"]
    net_profit = round(max(0.0, gross_revenue - est_cost))
    harvest_date = (datetime.now() + timedelta(days=econ["days"])).strftime("%d %b %Y")

    recommendations = [
        "Enrich soil with organic compost before sowing"
        if soil_clean == "Sandy"
        else f"Maintain {soil_clean.lower()} soil organic carbon & pH balance",
        "Consider drip irrigation to boost yield efficiency by ~15%"
        if irrig_clean == "Rainfed"
        else f"Continue scheduled {irrig_clean.lower()} irrigation based on moisture",
        f"Optimal {season_clean} season window — monitor weekly for pests and leaf blight",
    ]

    confidence = float(meta.get("confidence_pct", 96.0))

    return {
        "crop": crop_clean,
        "area": area_val,
        "areaUnit": area_unit,
        "areaHectares": round(area_hectares, 2),
        "season": season_clean,
        "estimatedYieldPerHectare": per_hectare,
        "estimatedTotalYield": total_tons,
        "expectedYield": f"{total_tons} Tons",
        "estimatedProduction": f"{total_tons} Tons ({per_hectare} t/ha)",
        "estimatedProfitInr": net_profit,
        "expectedProfit": f"₹{net_profit:,.0f}",
        "harvestDate": harvest_date,
        "confidence": confidence,
        "accuracy": confidence,
        "status": category,
        "yieldCategory": category,
        "unit": "tons",
        "source": "ml_model",
        "modelType": meta.get("model_type", "RandomForestRegressor"),
        "recommendations": recommendations,
        "note": f"Predicted by trained {meta.get('model_type', 'RandomForestRegressor')} (R² = {meta.get('r2_score', 'N/A')}).",
    }


if __name__ == "__main__":
    raw = sys.stdin.read().strip()
    payload = json.loads(raw) if raw else {}
    res = predict_yield(
        crop=payload.get("crop", "Tomato"),
        area=payload.get("area", 2.5),
        soil=payload.get("soil", "Loamy"),
        irrigation=payload.get("irrigation", "Drip"),
        fertilizer=payload.get("fertilizer", "Moderate"),
        season=payload.get("season", "Kharif"),
        rainfall_mm=650.0 if payload.get("rainfallMm") is None else float(payload.get("rainfallMm")),
        temperature_c=26.0 if payload.get("temperatureC") is None else float(payload.get("temperatureC")),
        area_unit=payload.get("areaUnit", "Acres"),
    )
    print(json.dumps(res))
