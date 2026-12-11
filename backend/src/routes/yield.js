import { Router } from "express";
import { nanoid } from "nanoid";
import db from "../db/index.js";
import { requireAuth } from "../middleware/auth.js";
import { runPythonJson } from "../utils/pythonRunner.js";

const router = Router();

const BASE_YIELD_PER_HECTARE = {
  tomato: 35,
  potato: 25,
  wheat: 3.8,
  rice: 4.8,
  cotton: 2.1,
  corn: 6.2,
  banana: 42,
  mango: 11.5,
  chilli: 9.8,
  sugarcane: 78,
  spinach: 13,
  lettuce: 21,
};

function ruleBasedFallback({ crop, numericArea, isAcres, soil, irrigation, fertilizer, season, rainfallMm }) {
  const key = String(crop).trim().toLowerCase();
  const basePerHa = BASE_YIELD_PER_HECTARE[key] || 10;
  const areaInHectares = isAcres ? numericArea * 0.404686 : numericArea;

  let factor = 1;
  const s = String(soil || "average").toLowerCase();
  factor *= s === "poor" || s === "sandy" ? 0.85 : s === "clay" ? 0.94 : 1.12;
  const irr = String(irrigation || "drip").toLowerCase();
  factor *= irr === "drip" || irr === "true" ? 1.15 : irr === "sprinkler" ? 1.04 : 0.84;
  const fert = String(fertilizer || "moderate").toLowerCase();
  factor *= fert === "high" ? 1.1 : fert === "low" ? 0.88 : 1.0;

  if (rainfallMm !== undefined && rainfallMm !== null && rainfallMm !== "") {
    const rain = Number(rainfallMm);
    if (!Number.isNaN(rain)) factor *= rain < 250 ? 0.82 : rain > 1200 ? 0.91 : 1.05;
  }

  const perHectare = Math.round(basePerHa * factor * 100) / 100;
  const totalYield = Math.round(perHectare * areaInHectares * 100) / 100;
  const unitLabel = isAcres ? "Acres" : "Hectares";
  const estProfit = Math.round(totalYield * 15000);

  return {
    crop,
    area: numericArea,
    areaUnit: unitLabel,
    areaHectares: Math.round(areaInHectares * 100) / 100,
    season: season || "Kharif",
    estimatedYieldPerHectare: perHectare,
    estimatedTotalYield: totalYield,
    expectedYield: `${totalYield} Tons`,
    estimatedProduction: `${totalYield} Tons (${perHectare} t/ha)`,
    estimatedProfitInr: estProfit,
    expectedProfit: `₹${estProfit.toLocaleString("en-IN")}`,
    harvestDate: "In ~100 days",
    accuracy: 89,
    status: factor >= 1.12 ? "EXCELLENT" : factor >= 0.95 ? "GOOD" : "AVERAGE",
    unit: "tons",
    source: "rule_fallback",
    recommendations: [
      "Maintain balanced soil nutrients and moisture",
      "Monitor crops weekly for early disease symptoms",
    ],
    note: "Rule-based agronomic fallback estimate.",
  };
}

// POST /api/yield/estimate
router.post("/estimate", requireAuth, async (req, res) => {
  const { crop, area, areaHectares, soil, soilQuality, irrigation, fertilizer, season, rainfallMm, temperatureC } = req.body;
  const rawArea = areaHectares ?? area;
  const numericArea = Number(rawArea);
  if (!crop || !numericArea || numericArea <= 0) {
    return res.status(400).json({ error: "crop and a positive area are required" });
  }

  const key = String(crop).trim().toLowerCase();
  if (!BASE_YIELD_PER_HECTARE[key]) {
    return res.status(400).json({
      error: `No trained crop data for "${crop}" yet.`,
      supportedCrops: Object.keys(BASE_YIELD_PER_HECTARE),
    });
  }

  const isAcres = areaHectares === undefined && area !== undefined;
  const unitLabel = isAcres ? "Acres" : "Hectares";
  const resolvedSoil = String(soilQuality || soil || "Loamy");
  const resolvedIrrig = String(irrigation ?? "Drip");
  const resolvedFert = String(fertilizer || "Moderate");
  const resolvedSeason = String(season || "Kharif");

  let prediction;
  try {
    prediction = await runPythonJson("ai/yield_prediction/predict.py", [], {
      crop,
      area: numericArea,
      areaUnit: unitLabel,
      soil: resolvedSoil,
      irrigation: resolvedIrrig,
      fertilizer: resolvedFert,
      season: resolvedSeason,
      rainfallMm: rainfallMm ? Number(rainfallMm) : 650,
      temperatureC: temperatureC ? Number(temperatureC) : 26,
    });
  } catch (err) {
    console.warn("Python ML yield predictor unavailable, using fallback:", err.message);
    prediction = ruleBasedFallback({
      crop,
      numericArea,
      isAcres,
      soil: resolvedSoil,
      irrigation: resolvedIrrig,
      fertilizer: resolvedFert,
      season: resolvedSeason,
      rainfallMm,
    });
  }

  const perInputUnit = Math.round((prediction.estimatedTotalYield / numericArea) * 100) / 100;
  const id = nanoid();

  db.prepare(
    `INSERT INTO yield_predictions
      (id, user_id, crop, area, unit_area, soil, irrigation, fertilizer, season, expected_yield, yield_per_unit, expected_profit, harvest_date, confidence, yield_category, recommendations)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    req.user.id,
    prediction.crop,
    numericArea,
    unitLabel,
    resolvedSoil,
    resolvedIrrig,
    resolvedFert,
    resolvedSeason,
    prediction.estimatedTotalYield,
    perInputUnit,
    prediction.estimatedProfitInr ?? 0,
    prediction.harvestDate || null,
    prediction.accuracy ?? 96.9,
    prediction.status || "GOOD",
    JSON.stringify(prediction.recommendations || [])
  );

  res.json({ id, ...prediction });
});

router.get("/history", requireAuth, (req, res) => {
  const rows = db
    .prepare("SELECT * FROM yield_predictions WHERE user_id = ? ORDER BY created_at DESC, rowid DESC LIMIT 25")
    .all(req.user.id)
    .map((r) => ({
      ...r,
      recommendations: r.recommendations ? JSON.parse(r.recommendations) : [],
    }));
  res.json({ predictions: rows });
});

router.get("/supported-crops", (req, res) => {
  res.json({ crops: Object.keys(BASE_YIELD_PER_HECTARE) });
});

export default router;
