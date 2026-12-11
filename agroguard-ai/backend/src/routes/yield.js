import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

// Baseline yield (tons/hectare) under good conditions, by crop - rough agronomic averages.
const BASE_YIELD = {
  tomato: 35,
  potato: 25,
  wheat: 3.5,
  rice: 4.5,
  cotton: 1.8,
  spinach: 12,
  lettuce: 20,
};

// POST /api/yield/estimate  { crop, areaHectares, soilQuality: 'poor'|'average'|'good', irrigation: boolean, rainfallMm }
// This is a transparent rule-based estimate for the MVP, not a trained model -
// it multiplies a baseline yield by adjustment factors. Swap this for a real
// regression/ML model (trained on local historical yield + weather + soil data)
// when you have that data available.
router.post("/estimate", requireAuth, (req, res) => {
  const { crop, areaHectares, soilQuality, irrigation, rainfallMm } = req.body;
  if (!crop || !areaHectares) {
    return res.status(400).json({ error: "crop and areaHectares are required" });
  }

  const key = String(crop).toLowerCase();
  const base = BASE_YIELD[key];
  if (!base) {
    return res.status(400).json({
      error: `No baseline data for "${crop}" yet.`,
      supportedCrops: Object.keys(BASE_YIELD),
    });
  }

  let factor = 1;
  if (soilQuality === "poor") factor *= 0.7;
  else if (soilQuality === "good") factor *= 1.15;

  factor *= irrigation ? 1.2 : 0.85;

  if (typeof rainfallMm === "number") {
    if (rainfallMm < 200) factor *= 0.8;
    else if (rainfallMm > 1200) factor *= 0.9; // too much rain also hurts
    else factor *= 1.05;
  }

  const perHectare = Math.round(base * factor * 100) / 100;
  const total = Math.round(perHectare * areaHectares * 100) / 100;

  res.json({
    crop,
    areaHectares,
    estimatedYieldPerHectare: perHectare,
    estimatedTotalYield: total,
    unit: "tons",
    note: "This is a rule-based estimate for planning purposes, not a precision forecast. Accuracy improves with real local yield history.",
  });
});

router.get("/supported-crops", (req, res) => {
  res.json({ crops: Object.keys(BASE_YIELD) });
});

export default router;
