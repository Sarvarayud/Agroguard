import { Router } from "express";
import db from "../db/index.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

// GET /api/weather?lat=..&lon=.. - real weather via Open-Meteo (free, no API key)
// Falls back to a fixed mock reading if coordinates aren't supplied (e.g. user
// denied location permission), so the Home screen never breaks.
router.get("/weather", requireAuth, async (req, res) => {
  const { lat, lon } = req.query;

  if (!lat || !lon) {
    return res.json({
      location: req.user.location,
      temperature: 32,
      high: 32,
      low: 14,
      condition: "Humid",
      humidity: 70,
      precipitationMl: 5.1,
      pressurePa: 450,
      windKmh: 12,
      sunrise: "5:25 am",
      sunset: "8:04 pm",
      live: false,
    });
  }

  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,precipitation,surface_pressure,wind_speed_10m,weather_code&daily=sunrise,sunset,temperature_2m_max,temperature_2m_min&timezone=auto`;
    const apiRes = await fetch(url);
    if (!apiRes.ok) throw new Error(`Open-Meteo responded ${apiRes.status}`);
    const data = await apiRes.json();

    const fmtTime = (iso) => {
      const d = new Date(iso);
      return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }).toLowerCase();
    };

    res.json({
      location: req.user.location,
      temperature: Math.round(data.current.temperature_2m),
      high: Math.round(data.daily.temperature_2m_max[0]),
      low: Math.round(data.daily.temperature_2m_min[0]),
      condition: weatherCodeToLabel(data.current.weather_code),
      humidity: Math.round(data.current.relative_humidity_2m),
      precipitationMl: data.current.precipitation,
      pressurePa: Math.round(data.current.surface_pressure),
      windKmh: Math.round(data.current.wind_speed_10m),
      sunrise: fmtTime(data.daily.sunrise[0]),
      sunset: fmtTime(data.daily.sunset[0]),
      live: true,
    });
  } catch (err) {
    console.error("Weather fetch failed:", err.message);
    res.json({
      location: req.user.location,
      temperature: 32,
      high: 32,
      low: 14,
      condition: "Humid",
      humidity: 70,
      precipitationMl: 5.1,
      pressurePa: 450,
      windKmh: 12,
      sunrise: "5:25 am",
      sunset: "8:04 pm",
      live: false,
    });
  }
});

function weatherCodeToLabel(code) {
  // WMO weather codes, simplified
  if (code === 0) return "Clear";
  if ([1, 2, 3].includes(code)) return "Cloudy";
  if ([45, 48].includes(code)) return "Foggy";
  if ([51, 53, 55, 56, 57].includes(code)) return "Drizzle";
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return "Rainy";
  if ([71, 73, 75, 77, 85, 86].includes(code)) return "Snowy";
  if ([95, 96, 99].includes(code)) return "Stormy";
  return "Humid";
}

// GET /api/marketplace/offers - "Best Offers" cards on Home
router.get("/marketplace/offers", (req, res) => {
  res.json({
    categories: [
      { id: "disease", label: "Disease", icon: "bug" },
      { id: "yield", label: "Yield", icon: "trending-up" },
      { id: "market", label: "Market", icon: "dollar-sign" },
      { id: "farm", label: "Farm", icon: "sprout" },
    ],
    offers: [
      { id: "seeds", title: "Premium Seeds", image: "seeds" },
      { id: "fertilizer", title: "Organic Fertilizer", image: "fertilizer" },
    ],
  });
});

// GET /api/stats - Statistics tab
router.get("/stats", requireAuth, (req, res) => {
  const diseaseCases = db
    .prepare("SELECT COUNT(*) as c FROM disease_reports WHERE user_id = ?")
    .get(req.user.id).c;

  res.json({
    totalYieldTons: 12.5,
    yieldChangePct: 15,
    diseaseCases,
    diseaseChangePct: -25,
  });
});

// GET /api/profile - Profile tab
router.get("/profile", requireAuth, (req, res) => {
  res.json({ user: req.user });
});

// PATCH /api/profile - Update Location, etc.
router.patch("/profile", requireAuth, (req, res) => {
  const { location, fullName, latitude, longitude } = req.body;
  db.prepare(
    "UPDATE users SET location = COALESCE(?, location), full_name = COALESCE(?, full_name), latitude = COALESCE(?, latitude), longitude = COALESCE(?, longitude) WHERE id = ?"
  ).run(location || null, fullName || null, latitude ?? null, longitude ?? null, req.user.id);
  const user = db.prepare("SELECT * FROM users WHERE id = ?").get(req.user.id);
  res.json({ success: true, user });
});

export default router;
