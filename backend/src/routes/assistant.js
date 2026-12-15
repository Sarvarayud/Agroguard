import { Router } from "express";
import { GoogleGenerativeAI } from "@google/generative-ai";
import db from "../db/index.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

// POST /api/assistant/chat { message, language }
router.post("/chat", requireAuth, async (req, res) => {
  const { message, language = "en" } = req.body;
  if (!message || !String(message).trim()) {
    return res.status(400).json({ error: "message is required" });
  }

  const q = String(message).trim();
  if (q.length > 2000) {
    return res.status(400).json({ error: "message must be 2000 characters or fewer" });
  }
  const apiKey = process.env.GEMINI_API_KEY;
  const hasRealKey = Boolean(apiKey && apiKey !== "your_gemini_api_key_here");

  const farm = db.prepare("SELECT * FROM farms WHERE user_id = ?").get(req.user.id);
  const zones = farm ? db.prepare("SELECT * FROM zones WHERE farm_id = ?").all(farm.id) : [];
  const lastReport = db
    .prepare("SELECT crop, disease_name, severity FROM disease_reports WHERE user_id = ? ORDER BY created_at DESC LIMIT 1")
    .get(req.user.id);
  const unreadAlerts = db
    .prepare("SELECT title, recommended_action FROM alerts WHERE user_id = ? AND is_read = 0 LIMIT 2")
    .all(req.user.id);

  if (hasRealKey) {
    try {
      const genAI = new GoogleGenerativeAI(apiKey);
      const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });
      const context = `You are AgroGuard AI, a helpful farming assistant.
Farmer region: ${req.user.region || req.user.location}. Soil: ${req.user.soil_type || "Loamy"}.
Zones: ${zones.map((z) => `${z.name} (${z.crop}, ${z.health_pct}% health, ${z.disease_risk} risk)`).join("; ") || "None"}.
Last disease scan: ${lastReport ? `${lastReport.crop} - ${lastReport.disease_name} (${lastReport.severity})` : "None"}.
Reply concisely in language code "${language}". Question: ${q}`;

      const result = await Promise.race([
        model.generateContent(context),
        new Promise((_, reject) => setTimeout(() => reject(new Error("Gemini assistant timeout")), 8000)),
      ]);
      const reply = result.response.text().trim();
      return res.json({ reply, source: "gemini" });
    } catch (err) {
      console.warn("Gemini assistant failed, using smart local agronomy assistant:", err.message);
    }
  }

  // Smart contextual agronomy response using user's live farm & DB state
  const lower = q.toLowerCase();
  let reply = "";

  if (lower.includes("weather") || lower.includes("rain") || lower.includes("temp")) {
    reply = `For ${req.user.region || req.user.location || "your region"}, check the Weather page for hourly & 7-day Open-Meteo forecasts. ${
      unreadAlerts.length ? `Active advisory: ${unreadAlerts[0].title} — ${unreadAlerts[0].recommended_action}` : "Conditions look stable for morning spraying or drip irrigation."
    }`;
  } else if (lower.includes("disease") || lower.includes("blight") || lower.includes("spot") || lower.includes("pest") || lower.includes("leaf")) {
    reply = lastReport
      ? `Your latest scan detected ${lastReport.crop} (${lastReport.disease_name}, severity: ${lastReport.severity}). Upload a fresh leaf photo in Detect Disease to get exact fertilizer, pesticide, and nearby agri-store recommendations.`
      : `Upload or capture a clear leaf photo in Detect Disease (supports Tomato, Rice, Potato, Cotton, Wheat, Corn, Banana, Mango, Chilli & Sugarcane). Remove heavily infected leaves early and avoid overhead watering in the evening.`;
  } else if (lower.includes("yield") || lower.includes("harvest") || lower.includes("profit")) {
    reply = `Our RandomForest ML Yield Predictor uses crop, land area, soil type (${req.user.soil_type || "Loamy"}), irrigation, season, rainfall, and temperature to estimate tonnage, net profit (₹), and harvest date. Open Predict Yield to run a scenario for your farm.`;
  } else if (lower.includes("price") || lower.includes("market") || lower.includes("msp")) {
    reply = `Check Market Prices for live mandi rates and Government MSP across 10 major crops (Tomato ₹2,240/q, Rice ₹2,480/q, Wheat ₹2,410/q, Cotton ₹7,380/q). You can also star your favorite crops for quick tracking.`;
  } else if (lower.includes("scheme") || lower.includes("subsidy") || lower.includes("loan") || lower.includes("insurance")) {
    reply = `Open Government Schemes to apply for PM-KISAN (₹6,000/yr), PMFBY Crop Insurance, PM-KUSUM Solar Pump (60% subsidy), and Drip Micro-Irrigation grants with document checklists.`;
  } else {
    const zoneSummary = zones.length
      ? `Your ${zones.length} farm zones average ${Math.round(zones.reduce((a, z) => a + z.health_pct, 0) / zones.length)}% health.`
      : "";
    reply = `Hello ${req.user.full_name || "Farmer"}! ${zoneSummary} Ask me about crop diseases, yield forecasts, ${req.user.region || "regional"} weather, mandi MSP prices, or government schemes.`;
  }

  res.json({ reply, source: "agroguard_kb" });
});

export default router;
