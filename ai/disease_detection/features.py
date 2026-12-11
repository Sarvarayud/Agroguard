import cv2
import numpy as np

FEATURE_NAMES = [
    "green_ratio",
    "yellow_ratio",
    "brown_dark_ratio",
    "white_mold_ratio",
    "rust_orange_ratio",
    "edge_density",
    "mean_hue",
    "std_hue",
    "mean_sat",
    "mean_val",
]


def extract_leaf_features(image_bytes: bytes) -> np.ndarray:
    """Extracts HSV color, lesion, mildew, rust, and edge features from an uploaded leaf image."""
    arr = np.frombuffer(image_bytes, dtype=np.uint8)
    img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if img is None:
        raise ValueError("Could not decode uploaded image")

    resized = cv2.resize(img, (224, 224))
    hsv = cv2.cvtColor(resized, cv2.COLOR_BGR2HSV)
    h, s, v = cv2.split(hsv)
    total = float(224 * 224)

    green_mask = (h >= 35) & (h <= 85) & (s >= 35) & (v >= 35)
    yellow_mask = (h >= 18) & (h < 35) & (s >= 40) & (v >= 50)
    brown_dark_mask = (((h >= 5) & (h < 22) & (s >= 30) & (v < 150)) | ((v >= 15) & (v < 75) & (s >= 25)))
    white_mold_mask = (s < 42) & (v > 175)
    rust_orange_mask = (h >= 8) & (h <= 22) & (s >= 120) & (v >= 70)

    gray = cv2.cvtColor(resized, cv2.COLOR_BGR2GRAY)
    edges = cv2.Canny(gray, 80, 180)

    return np.array(
        [
            float(np.count_nonzero(green_mask)) / total,
            float(np.count_nonzero(yellow_mask)) / total,
            float(np.count_nonzero(brown_dark_mask)) / total,
            float(np.count_nonzero(white_mold_mask)) / total,
            float(np.count_nonzero(rust_orange_mask)) / total,
            float(np.count_nonzero(edges)) / total,
            float(np.mean(h)) / 180.0,
            float(np.std(h)) / 90.0,
            float(np.mean(s)) / 255.0,
            float(np.mean(v)) / 255.0,
        ],
        dtype=np.float32,
    )
