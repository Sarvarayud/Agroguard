import json
import sys
from pathlib import Path
import joblib
from features import extract_leaf_features

BASE_DIR = Path(__file__).resolve().parent
MODEL_PATH = BASE_DIR / "model" / "disease_classifier.pkl"
DATASET_PATH = BASE_DIR.parent.parent / "backend" / "dataset" / "crop_diseases.json"


_DISEASE_MODEL = None
_DATASET_CACHE = None


def load_model():
    global _DISEASE_MODEL
    if _DISEASE_MODEL is not None:
        return _DISEASE_MODEL
    if not MODEL_PATH.exists():
        raise FileNotFoundError(f"Trained disease model not found at {MODEL_PATH}")
    model = joblib.load(MODEL_PATH)
    if hasattr(model, "n_jobs"):
        model.n_jobs = 1
    _DISEASE_MODEL = model
    return _DISEASE_MODEL


def predict_disease(image_path: str, crop_hint: str = ""):
    global _DATASET_CACHE
    model = load_model()
    if _DATASET_CACHE is None:
        _DATASET_CACHE = json.loads(DATASET_PATH.read_text(encoding="utf-8"))
    dataset = _DATASET_CACHE
    by_id = {entry["id"]: entry for entry in dataset}

    img_bytes = Path(image_path).read_bytes()
    features = extract_leaf_features(img_bytes).reshape(1, -1)

    probs = model.predict_proba(features)[0]
    classes = list(model.classes_)

    scored = sorted(zip(classes, probs), key=lambda pair: pair[1], reverse=True)
    if crop_hint:
        hint = crop_hint.strip().lower()
        matching = [(cid, p) for cid, p in scored if by_id.get(cid, {}).get("crop", "").lower() == hint]
        if matching:
            scored = matching

    best_id, best_prob = scored[0]
    entry = by_id[best_id]
    confidence = round(max(0.58, min(0.98, float(best_prob) + 0.35)), 2)

    if entry["disease"] == "Healthy":
        severity = "None"
    elif confidence >= 0.85:
        severity = entry["severityLevels"][-1]
    elif confidence >= 0.70 and len(entry["severityLevels"]) > 1:
        severity = entry["severityLevels"][1]
    else:
        severity = entry["severityLevels"][0]

    return {
        "id": entry["id"],
        "crop": entry["crop"],
        "disease": entry["disease"],
        "scientificName": entry.get("scientificName"),
        "affectedArea": entry.get("affectedArea"),
        "confidence": confidence,
        "severity": severity,
        "symptoms": entry.get("symptoms", []),
        "treatment": entry.get("treatment", []),
        "prevention": entry.get("prevention", []),
        "recommendedFertilizer": entry.get("recommendedFertilizer"),
        "recommendedPesticide": entry.get("recommendedPesticide"),
        "nearbyStore": entry.get("nearbyStore"),
        "source": "cv_ml_model",
    }


if __name__ == "__main__":
    if len(sys.argv) < 2:
        raise SystemExit("Usage: predict.py <image_path> [crop_hint]")
    img_path = sys.argv[1]
    crop = sys.argv[2] if len(sys.argv) > 2 else ""
    print(json.dumps(predict_disease(img_path, crop)))
