import { Router } from "express";
import multer from "multer";
import { nanoid } from "nanoid";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import db from "../db/index.js";
import { requireAuth } from "../middleware/auth.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataset = JSON.parse(
  fs.readFileSync(path.join(__dirname, "../../dataset/crop_diseases.json"), "utf-8")
);

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 8 * 1024 * 1024 } });
const router = Router();

const KINDWISE_API_KEY = process.env.KINDWISE_API_KEY;
const KINDWISE_ENDPOINT = "https://crop.kindwise.com/api/v1/identification";

// GET /api/disease/dataset - list all known diseases (for reference / "Try Sample Images")
router.get("/dataset", (req, res) => {
  res.json({ diseases: dataset });
});

router.get("/provider-status", (req, res) => {
  res.json({ realDetectionConfigured: Boolean(KINDWISE_API_KEY) });
});

// Calls the Kindwise Crop Health API with a base64 image.
// Docs: https://kindwise.com (Plant.id's crop-focused sibling product).
async function callKindwise(base64Image) {
  const response = await fetch(KINDWISE_ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Api-Key": KINDWISE_API_KEY,
    },
    body: JSON.stringify({
      images: [base64Image],
      similar_images: true,
    }),
  });

  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new Error(`Kindwise API error ${response.status}: ${text}`);
  }

  const data = await response.json();
  const suggestion = data?.result?.disease?.suggestions?.[0];
  const cropSuggestion = data?.result?.crop?.suggestions?.[0];

  if (!suggestion) {
    return null;
  }

  return {
    crop: cropSuggestion?.name || "Unknown crop",
    disease: suggestion.name,
    scientificName: suggestion.scientific_name || null,
    confidence: Math.round((suggestion.probability || 0) * 100) / 100,
    severity: suggestion.probability > 0.75 ? "High" : suggestion.probability > 0.45 ? "Medium" : "Low",
    symptoms: suggestion.details?.description ? [suggestion.details.description] : ["See treatment details for more information."],
    treatment: suggestion.details?.treatment?.chemical || suggestion.details?.treatment?.biological || ["Consult a local agronomist for a tailored treatment plan."],
    prevention: suggestion.details?.treatment?.prevention || ["Maintain regular crop monitoring."],
  };
}

// POST /api/disease/detect  (multipart form: image file) or { sampleId } for "Try Sample Images"
// Uses the real Kindwise Crop Health API when KINDWISE_API_KEY is configured;
// otherwise falls back to the local mock dataset so the app still works end to end.
router.post("/detect", requireAuth, upload.single("image"), async (req, res) => {
  const { sampleId, zoneId, crop } = req.body;

  // Real detection path
  if (KINDWISE_API_KEY && req.file) {
    try {
      const base64Image = req.file.buffer.toString("base64");
      const result = await callKindwise(`data:${req.file.mimetype};base64,${base64Image}`);

      if (result) {
        const reportId = nanoid();
        db.prepare(
          `INSERT INTO disease_reports (id, user_id, zone_id, crop, disease_id, disease_name, confidence, severity, image_name, source)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        ).run(
          reportId,
          req.user.id,
          zoneId || null,
          result.crop,
          null,
          result.disease,
          result.confidence,
          result.severity,
          req.file.originalname,
          "kindwise"
        );
        return res.json({ reportId, result, source: "live" });
      }
      // Fall through to mock if the API returned no confident suggestion
    } catch (err) {
      console.error("Kindwise detection failed, falling back to mock:", err.message);
      // Fall through to mock below rather than failing the request outright
    }
  }

  // Mock / fallback path (used when no API key is set, no image was sent,
  // "Try Sample Images" was used, or the live call failed)
  let entry;
  if (sampleId) {
    entry = dataset.find((d) => d.id === sampleId);
  }
  if (!entry) {
    const pool = crop ? dataset.filter((d) => d.crop.toLowerCase() === String(crop).toLowerCase()) : dataset;
    const candidates = pool.length ? pool : dataset;
    entry = candidates[Math.floor(Math.random() * candidates.length)];
  }

  const [lo, hi] = entry.confidenceBand;
  const confidence = Math.round((lo + Math.random() * (hi - lo)) * 100) / 100;
  const severity =
    entry.severityLevels[Math.min(entry.severityLevels.length - 1, Math.floor(Math.random() * entry.severityLevels.length))];

  const reportId = nanoid();
  db.prepare(
    `INSERT INTO disease_reports (id, user_id, zone_id, crop, disease_id, disease_name, confidence, severity, image_name, source)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    reportId,
    req.user.id,
    zoneId || null,
    entry.crop,
    entry.id,
    entry.disease,
    confidence,
    severity,
    req.file ? req.file.originalname : sampleId || "sample",
    "mock"
  );

  res.json({
    reportId,
    result: {
      crop: entry.crop,
      disease: entry.disease,
      scientificName: entry.scientificName,
      confidence,
      severity,
      symptoms: entry.symptoms,
      treatment: entry.treatment,
      prevention: entry.prevention,
    },
    source: "mock",
  });
});

// GET /api/disease/history - past reports for the logged-in user
router.get("/history", requireAuth, (req, res) => {
  const reports = db
    .prepare("SELECT * FROM disease_reports WHERE user_id = ? ORDER BY created_at DESC LIMIT 50")
    .all(req.user.id);
  res.json({ reports });
});

export default router;

