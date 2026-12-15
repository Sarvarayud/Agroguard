import { Router } from "express";
import multer from "multer";
import { nanoid } from "nanoid";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import db from "../db/index.js";
import { requireAuth } from "../middleware/auth.js";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { runPythonJson } from "../utils/pythonRunner.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const uploadsDir = path.resolve(__dirname, "../../uploads");
fs.mkdirSync(uploadsDir, { recursive: true });

const dataset = JSON.parse(
  fs.readFileSync(path.join(__dirname, "../../dataset/crop_diseases.json"), "utf-8")
);

const ALLOWED_MIME_EXT = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
};

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadsDir),
  filename: (_req, file, cb) => {
    const ext = ALLOWED_MIME_EXT[file.mimetype] || ".jpg";
    cb(null, `leaf-${nanoid()}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIME_EXT[file.mimetype]) return cb(null, true);
    cb(new Error("Only JPG, PNG, and WEBP image uploads are allowed."));
  },
});
const router = Router();

router.get("/dataset", (req, res) => {
  res.json({ diseases: dataset });
});

router.get("/provider-status", (req, res) => {
  const key = process.env.GEMINI_API_KEY;
  res.json({
    realDetectionConfigured: Boolean(key && key !== "your_gemini_api_key_here"),
    cvMlModelAvailable: true,
    provider: key && key !== "your_gemini_api_key_here" ? "gemini+cv_ml" : "cv_ml",
  });
});

const saveReport = (req, reportId, zoneId, entry, confidence, severity, originalName, imageUrl, source = "mock") => {
  db.prepare(
    `INSERT INTO disease_reports
      (id, user_id, zone_id, crop, disease_id, disease_name, confidence, severity, affected_area, recommended_fertilizer, recommended_pesticide, image_name, image_url, source)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    reportId,
    req.user.id,
    zoneId || null,
    entry.crop || "Unknown",
    entry.id || "gemini_detect",
    entry.disease || "Unknown",
    confidence ?? 0.85,
    severity || "Medium",
    entry.affectedArea || "15%–25% foliage",
    entry.recommendedFertilizer || "Balanced NPK 19-19-19",
    entry.recommendedPesticide || "Consult local agronomist",
    originalName || "upload",
    imageUrl || null,
    source
  );
};

// POST /api/disease/detect
router.post("/detect", requireAuth, upload.single("image"), async (req, res) => {
  const { sampleId, zoneId, crop } = req.body;
  if (!req.file && !sampleId && !crop) {
    return res.status(400).json({ error: "Provide an uploaded leaf image, sampleId, or crop name." });
  }
  const reportId = nanoid();
  const apiKey = process.env.GEMINI_API_KEY;
  const hasRealKey = Boolean(apiKey && apiKey !== "your_gemini_api_key_here");
  const imageUrl = req.file ? `/uploads/${req.file.filename}` : null;

  try {
    if (req.file && hasRealKey) {
      try {
        const genAI = new GoogleGenerativeAI(apiKey);
        const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

        const prompt = `You are an expert plant pathologist. Analyze this leaf image.
        Return strictly a JSON object (no markdown):
        {
          "crop": "Name of the crop",
          "disease": "Name of the disease (or 'Healthy')",
          "scientificName": "Scientific name (or null)",
          "severity": "One of: None, Low, Medium, High, Critical",
          "affectedArea": "e.g. Lower leaves (20%)",
          "symptoms": ["symptom 1", "symptom 2"],
          "treatment": ["treatment 1", "treatment 2"],
          "prevention": ["prevention 1", "prevention 2"],
          "recommendedFertilizer": "Recommended fertilizer",
          "recommendedPesticide": "Recommended pesticide or fungicide",
          "nearbyStore": "Nearest Agricultural Input Store",
          "confidence": 0.95
        }`;

        const fileBuffer = fs.readFileSync(req.file.path);
        const imagePart = {
          inlineData: {
            data: fileBuffer.toString("base64"),
            mimeType: req.file.mimetype,
          },
        };

        const result = await model.generateContent([prompt, imagePart]);
        const response = await result.response;
        const text = response
          .text()
          .trim()
          .replace(/^```json\s*/i, "")
          .replace(/^```\s*/, "")
          .replace(/\s*```$/, "");

        const parsed = JSON.parse(text.trim());
        saveReport(req, reportId, zoneId, parsed, parsed.confidence, parsed.severity, req.file.originalname, imageUrl, "gemini");

        return res.json({
          reportId,
          source: "gemini",
          imageUrl,
          result: parsed,
        });
      } catch (geminiErr) {
        console.warn("Gemini Vision failed, falling back to local CV ML model:", geminiErr.message);
      }
    }

    if (req.file) {
      try {
        const args = crop ? [req.file.path, crop] : [req.file.path];
        const cvResult = await runPythonJson("ai/disease_detection/predict.py", args, null, 15000);
        saveReport(
          req,
          reportId,
          zoneId,
          cvResult,
          cvResult.confidence,
          cvResult.severity,
          req.file.originalname,
          imageUrl,
          "cv_ml_model"
        );
        return res.json({
          reportId,
          source: "cv_ml_model",
          imageUrl,
          result: cvResult,
        });
      } catch (cvErr) {
        if (String(cvErr.message || "").includes("Could not decode uploaded image")) {
          try { fs.unlinkSync(req.file.path); } catch {}
          return res.status(400).json({ error: "Uploaded file could not be decoded as a valid image." });
        }
        console.warn("Local CV ML model failed, falling back to sample dataset:", cvErr.message);
      }
    }

    let entry;
    if (sampleId) {
      entry = dataset.find((d) => d.id === sampleId);
    }
    if (!entry) {
      const pool = crop
        ? dataset.filter((d) => d.crop.toLowerCase() === String(crop).toLowerCase())
        : dataset;
      const candidates = pool.length ? pool : dataset;
      entry = candidates[Math.floor(Math.random() * candidates.length)];
    }

    const [lo, hi] = entry.confidenceBand;
    const confidence = Math.round((lo + Math.random() * (hi - lo)) * 100) / 100;
    const severity =
      entry.severityLevels[Math.min(entry.severityLevels.length - 1, Math.floor(Math.random() * entry.severityLevels.length))];

    saveReport(
      req,
      reportId,
      zoneId,
      entry,
      confidence,
      severity,
      req.file?.originalname || sampleId || "sample",
      imageUrl,
      "sample"
    );

    return res.json({
      reportId,
      source: "sample",
      imageUrl,
      result: {
        crop: entry.crop,
        disease: entry.disease,
        scientificName: entry.scientificName,
        affectedArea: entry.affectedArea,
        confidence,
        severity,
        symptoms: entry.symptoms,
        treatment: entry.treatment,
        prevention: entry.prevention,
        recommendedFertilizer: entry.recommendedFertilizer,
        recommendedPesticide: entry.recommendedPesticide,
        nearbyStore: entry.nearbyStore,
      },
    });
  } catch (error) {
    console.error("Error in disease detection:", error);
    return res.status(500).json({ error: "Failed to process image or run disease detection." });
  }
});

router.get("/history", requireAuth, (req, res) => {
  const reports = db
    .prepare("SELECT * FROM disease_reports WHERE user_id = ? ORDER BY created_at DESC, rowid DESC LIMIT 50")
    .all(req.user.id);
  res.json({ reports });
});

export default router;
