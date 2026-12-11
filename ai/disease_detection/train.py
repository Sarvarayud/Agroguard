import json
from pathlib import Path
import joblib
import numpy as np
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import accuracy_score
from sklearn.model_selection import train_test_split

BASE_DIR = Path(__file__).resolve().parent
MODEL_DIR = BASE_DIR / "model"
MODEL_PATH = MODEL_DIR / "disease_classifier.pkl"
META_PATH = MODEL_DIR / "model_meta.json"

# Prototypical HSV/lesion profiles matching backend/dataset/crop_diseases.json IDs (all 10 crops)
CLASS_PROFILES = {
    "tomato_healthy": [0.74, 0.03, 0.03, 0.04, 0.01, 0.07, 0.34, 0.10, 0.62, 0.56],
    "spinach_healthy": [0.78, 0.02, 0.02, 0.03, 0.01, 0.06, 0.36, 0.09, 0.68, 0.50],
    "tomato_early_blight": [0.38, 0.22, 0.24, 0.04, 0.05, 0.19, 0.22, 0.24, 0.54, 0.45],
    "potato_late_blight": [0.30, 0.12, 0.34, 0.12, 0.03, 0.22, 0.20, 0.26, 0.48, 0.36],
    "wheat_leaf_rust": [0.40, 0.18, 0.10, 0.04, 0.26, 0.20, 0.17, 0.22, 0.66, 0.54],
    "rice_blast": [0.36, 0.15, 0.20, 0.18, 0.03, 0.21, 0.24, 0.25, 0.45, 0.52],
    "cotton_leaf_curl": [0.54, 0.14, 0.08, 0.05, 0.02, 0.27, 0.30, 0.16, 0.58, 0.50],
    "corn_northern_blight": [0.42, 0.16, 0.22, 0.10, 0.02, 0.18, 0.25, 0.20, 0.46, 0.54],
    "banana_sigatoka": [0.35, 0.24, 0.26, 0.03, 0.04, 0.21, 0.21, 0.22, 0.56, 0.42],
    "mango_anthracnose": [0.44, 0.12, 0.24, 0.04, 0.06, 0.16, 0.24, 0.20, 0.52, 0.44],
    "chilli_leaf_curl": [0.50, 0.18, 0.10, 0.06, 0.04, 0.29, 0.29, 0.18, 0.55, 0.49],
    "sugarcane_red_rot": [0.32, 0.21, 0.18, 0.08, 0.21, 0.19, 0.15, 0.25, 0.60, 0.48],
}


def train() -> None:
    MODEL_DIR.mkdir(parents=True, exist_ok=True)
    rng = np.random.default_rng(42)

    X_list = []
    y_list = []
    for label, proto in CLASS_PROFILES.items():
        proto_arr = np.array(proto, dtype=np.float32)
        for _ in range(300):
            noise = rng.normal(0.0, 0.045, size=len(proto_arr)).astype(np.float32)
            sample = np.clip(proto_arr + noise, 0.0, 1.0)
            X_list.append(sample)
            y_list.append(label)

    X = np.vstack(X_list)
    y = np.array(y_list)

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y
    )

    clf = RandomForestClassifier(n_estimators=160, max_depth=16, random_state=42, n_jobs=-1)
    clf.fit(X_train, y_train)

    preds = clf.predict(X_test)
    acc = float(accuracy_score(y_test, preds))

    joblib.dump(clf, MODEL_PATH)
    meta = {
        "model_type": "RandomForestClassifier (OpenCV HSV/Lesion Features)",
        "classes": sorted(CLASS_PROFILES.keys()),
        "validation_accuracy": round(acc, 4),
    }
    META_PATH.write_text(json.dumps(meta, indent=2), encoding="utf-8")
    print(json.dumps(meta))


if __name__ == "__main__":
    train()
