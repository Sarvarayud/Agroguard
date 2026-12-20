import { Router } from "express";
import db from "../db/index.js";
import { requireAuth } from "../middleware/auth.js";
import { syncZonesForRegion } from "../db/stateCatalogHelper.js";

const router = Router();

const FARMING_REGIONS = [
  { name: "Punjab", state: "Punjab", district: "Ludhiana", lat: 30.901, lon: 75.8573, soil: "Alluvial / Loamy", temp: 25, humidity: 58, rainProb: 15 },
  { name: "Tamil Nadu", state: "Tamil Nadu", district: "Coimbatore", lat: 11.0168, lon: 76.9558, soil: "Red Loamy", temp: 30, humidity: 72, rainProb: 35 },
  { name: "Karnataka", state: "Karnataka", district: "Mandya", lat: 12.5218, lon: 76.8951, soil: "Red & Black", temp: 27, humidity: 65, rainProb: 28 },
  { name: "Maharashtra", state: "Maharashtra", district: "Pune", lat: 18.5204, lon: 73.8567, soil: "Black Cotton", temp: 29, humidity: 64, rainProb: 22 },
  { name: "Kerala", state: "Kerala", district: "Thrissur", lat: 10.5276, lon: 76.2144, soil: "Laterite Loamy", temp: 28, humidity: 82, rainProb: 55 },
  { name: "Andhra Pradesh", state: "Andhra Pradesh", district: "Guntur", lat: 16.3067, lon: 80.4365, soil: "Black & Alluvial", temp: 31, humidity: 69, rainProb: 25 },
];

function nearestRegion(lat, lon) {
  let best = FARMING_REGIONS[3]; // Maharashtra default
  let bestDist = Infinity;
  for (const r of FARMING_REGIONS) {
    const d = Math.hypot(Number(lat) - r.lat, Number(lon) - r.lon);
    if (d < bestDist) {
      bestDist = d;
      best = r;
    }
  }
  return best;
}

function weatherCodeToLabel(code) {
  if (code === 0) return "Clear";
  if ([1, 2, 3].includes(code)) return "Cloudy";
  if ([45, 48].includes(code)) return "Foggy";
  if ([51, 53, 55, 56, 57].includes(code)) return "Drizzle";
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return "Rainy";
  if ([71, 73, 75, 77, 85, 86].includes(code)) return "Snowy";
  if ([95, 96, 99].includes(code)) return "Stormy";
  return "Humid";
}

function buildFallbackWeather(user) {
  const reg = FARMING_REGIONS.find((r) => r.name === user.region) || FARMING_REGIONS[3];
  const nowHour = new Date().getHours();
  const hourly = Array.from({ length: 12 }, (_, i) => {
    const hr = (nowHour + i) % 24;
    const label = `${hr % 12 || 12} ${hr >= 12 ? "PM" : "AM"}`;
    return {
      time: label,
      temp: Math.round(reg.temp + Math.sin((i / 12) * Math.PI) * 3 - 1),
      rainProb: Math.max(5, Math.min(90, reg.rainProb + (i % 3) * 5)),
      condition: reg.rainProb > 45 ? "Rainy" : "Partly Cloudy",
    };
  });

  const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const daily = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() + i);
    return {
      day: i === 0 ? "Today" : dayNames[d.getDay()],
      high: reg.temp + 3 - (i % 2),
      low: reg.temp - 7 + (i % 2),
      rainProb: Math.max(5, Math.min(85, reg.rainProb + (i % 4) * 6)),
      condition: reg.rainProb + (i % 4) * 6 > 45 ? "Rainy" : "Clear",
    };
  });

  return {
    location: user.location || `${reg.district}, ${reg.state}`,
    region: user.region || reg.name,
    soilType: user.soil_type || reg.soil,
    temperature: reg.temp,
    high: reg.temp + 3,
    low: reg.temp - 7,
    condition: reg.rainProb > 45 ? "Rainy" : "Humid",
    humidity: reg.humidity,
    precipitationMl: 4.2,
    rainProbability: reg.rainProb,
    pressurePa: 1011,
    windKmh: 14,
    uvIndex: 6,
    aqi: 48,
    sunrise: "6:05 am",
    sunset: "6:28 pm",
    hourly,
    daily,
    live: false,
  };
}

// POST /api/location/detect { latitude?, longitude?, region? }
router.post("/location/detect", requireAuth, async (req, res) => {
  const { latitude, longitude, region } = req.body;

  if (region) {
    const picked = FARMING_REGIONS.find((r) => r.name.toLowerCase() === String(region).toLowerCase()) || FARMING_REGIONS[3];
    db.prepare(
      `UPDATE users SET location = ?, state_name = ?, district = ?, region = ?, soil_type = ?, latitude = ?, longitude = ? WHERE id = ?`
    ).run(`${picked.district}, ${picked.state}`, picked.state, picked.district, picked.name, picked.soil, picked.lat, picked.lon, req.user.id);
    syncZonesForRegion(req.user.id, picked.state);
    const user = db.prepare("SELECT * FROM users WHERE id = ?").get(req.user.id);
    return res.json({ detected: picked, user });
  }

  if (latitude === undefined || longitude === undefined) {
    const fallback = FARMING_REGIONS[3];
    return res.json({ detected: fallback, user: req.user, fallbackUsed: true });
  }

  const near = nearestRegion(latitude, longitude);
  let stateName = near.state;
  let district = near.district;
  let city = near.district;

  try {
    const geoRes = await fetch(
      `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${encodeURIComponent(latitude)}&longitude=${encodeURIComponent(longitude)}&localityLanguage=en`,
      { signal: AbortSignal.timeout(3500) }
    );
    if (geoRes.ok) {
      const geo = await geoRes.json();
      stateName = geo.principalSubdivision || stateName;
      district = geo.locality || geo.city || district;
      city = geo.city || district;
    }
  } catch {
    // Offline fallback uses nearest region
  }

  const matchedRegion =
    FARMING_REGIONS.find((r) => stateName.toLowerCase().includes(r.name.toLowerCase())) || near;
  const locationLabel = `${city}, ${stateName}`;

  db.prepare(
    `UPDATE users SET location = ?, state_name = ?, district = ?, region = ?, soil_type = ?, latitude = ?, longitude = ? WHERE id = ?`
  ).run(locationLabel, stateName, district, matchedRegion.name, matchedRegion.soil, Number(latitude), Number(longitude), req.user.id);

  syncZonesForRegion(req.user.id, matchedRegion.name);
  const user = db.prepare("SELECT * FROM users WHERE id = ?").get(req.user.id);
  res.json({
    detected: {
      state: stateName,
      district,
      village: city,
      region: matchedRegion.name,
      soil: matchedRegion.soil,
      latitude: Number(latitude),
      longitude: Number(longitude),
    },
    user,
  });
});

// GET /api/weather?lat=..&lon=..
router.get("/weather", requireAuth, async (req, res) => {
  const regFallback = FARMING_REGIONS.find((r) => r.name === req.user.region) || FARMING_REGIONS[3];
  const rawLat = req.query.lat ?? req.user.latitude ?? regFallback.lat;
  const rawLon = req.query.lon ?? req.user.longitude ?? regFallback.lon;
  const lat = Number(rawLat);
  const lon = Number(rawLon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
    return res.status(400).json({ error: "Invalid latitude or longitude coordinates" });
  }

  try {
    const weatherUrl =
      `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lon)}` +
      `&current=temperature_2m,relative_humidity_2m,precipitation,surface_pressure,wind_speed_10m,weather_code` +
      `&hourly=temperature_2m,precipitation_probability,weather_code` +
      `&daily=sunrise,sunset,temperature_2m_max,temperature_2m_min,precipitation_probability_max,uv_index_max,weather_code&timezone=auto`;

    const aqiUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lon)}&current=us_aqi`;

    const [apiRes, aqiRes] = await Promise.all([
      fetch(weatherUrl, { signal: AbortSignal.timeout(4000) }),
      fetch(aqiUrl, { signal: AbortSignal.timeout(4000) }).catch(() => null),
    ]);
    if (!apiRes.ok) throw new Error(`Open-Meteo responded ${apiRes.status}`);
    const data = await apiRes.json();
    const aqiData = aqiRes && aqiRes.ok ? await aqiRes.json() : null;

    const fmtTime = (iso) => {
      const d = new Date(iso);
      return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }).toLowerCase();
    };

    const nowIndex = Math.max(0, new Date().getHours());
    const hourly = (data.hourly?.time || []).slice(nowIndex, nowIndex + 12).map((t, idx) => {
      const i = nowIndex + idx;
      const d = new Date(t);
      return {
        time: d.toLocaleTimeString([], { hour: "numeric" }),
        temp: Math.round(data.hourly.temperature_2m[i]),
        rainProb: data.hourly.precipitation_probability?.[i] ?? 0,
        condition: weatherCodeToLabel(data.hourly.weather_code?.[i]),
      };
    });

    const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    const daily = (data.daily?.time || []).slice(0, 7).map((t, i) => {
      const d = new Date(t);
      return {
        day: i === 0 ? "Today" : dayNames[d.getDay()],
        high: Math.round(data.daily.temperature_2m_max[i]),
        low: Math.round(data.daily.temperature_2m_min[i]),
        rainProb: data.daily.precipitation_probability_max?.[i] ?? 0,
        condition: weatherCodeToLabel(data.daily.weather_code?.[i]),
      };
    });

    return res.json({
      location: req.user.location || regFallback.district,
      region: req.user.region || regFallback.name,
      soilType: req.user.soil_type || regFallback.soil,
      temperature: Math.round(data.current.temperature_2m),
      high: Math.round(data.daily.temperature_2m_max[0]),
      low: Math.round(data.daily.temperature_2m_min[0]),
      condition: weatherCodeToLabel(data.current.weather_code),
      humidity: Math.round(data.current.relative_humidity_2m),
      precipitationMl: data.current.precipitation,
      rainProbability: data.daily.precipitation_probability_max?.[0] ?? 10,
      pressurePa: Math.round(data.current.surface_pressure),
      windKmh: Math.round(data.current.wind_speed_10m),
      uvIndex: Math.round(data.daily.uv_index_max?.[0] ?? 5),
      aqi: Math.round(aqiData?.current?.us_aqi ?? 45),
      sunrise: fmtTime(data.daily.sunrise[0]),
      sunset: fmtTime(data.daily.sunset[0]),
      hourly,
      daily,
      live: true,
    });
  } catch (err) {
    console.warn("Weather fetch failed, using fallback:", err.message);
    return res.json(buildFallbackWeather(req.user));
  }
});

// GET /api/stats
router.get("/stats", requireAuth, (req, res) => {
  const diseaseCases = db
    .prepare("SELECT COUNT(*) as c FROM disease_reports WHERE user_id = ?")
    .get(req.user.id).c;

  const highRiskCases = db
    .prepare("SELECT COUNT(*) as c FROM disease_reports WHERE user_id = ? AND severity IN ('High', 'Critical')")
    .get(req.user.id).c;

  const latestYield = db
    .prepare("SELECT expected_yield, crop FROM yield_predictions WHERE user_id = ? ORDER BY created_at DESC LIMIT 1")
    .get(req.user.id);

  const unreadAlerts = db
    .prepare("SELECT COUNT(*) as c FROM alerts WHERE user_id = ? AND is_read = 0")
    .get(req.user.id).c;

  res.json({
    totalYieldTons: latestYield ? latestYield.expected_yield : 4.8,
    latestYieldCrop: latestYield?.crop || null,
    yieldChangePct: 15,
    diseaseCases,
    highRiskCases,
    unreadAlerts,
    diseaseRisk: highRiskCases > 0 ? "Elevated" : diseaseCases > 0 ? "Moderate" : "Low",
  });
});

// GET /api/analytics
router.get("/analytics", requireAuth, (req, res) => {
  const reports = db
    .prepare("SELECT crop, disease_name, severity, confidence, created_at FROM disease_reports WHERE user_id = ? ORDER BY created_at DESC LIMIT 30")
    .all(req.user.id);
  const yields = db
    .prepare("SELECT crop, expected_yield, expected_profit, area, created_at FROM yield_predictions WHERE user_id = ? ORDER BY created_at DESC LIMIT 20")
    .all(req.user.id);
  const txs = db
    .prepare("SELECT type, category, crop, amount, tx_date FROM farm_transactions WHERE user_id = ? ORDER BY tx_date DESC")
    .all(req.user.id);

  res.json({ reports, yields, transactions: txs });
});

// GET /api/profile
router.get("/profile", requireAuth, (req, res) => {
  res.json({ user: req.user });
});

// PATCH /api/profile
router.patch("/profile", requireAuth, (req, res) => {
  const {
    location,
    fullName,
    latitude,
    longitude,
    region,
    stateName,
    district,
    soilType,
    language,
    darkMode,
    safetyAccepted,
  } = req.body;

  db.prepare(
    `UPDATE users SET
      location = COALESCE(?, location),
      full_name = COALESCE(?, full_name),
      latitude = COALESCE(?, latitude),
      longitude = COALESCE(?, longitude),
      region = COALESCE(?, region),
      state_name = COALESCE(?, state_name),
      district = COALESCE(?, district),
      soil_type = COALESCE(?, soil_type),
      language = COALESCE(?, language),
      dark_mode = COALESCE(?, dark_mode),
      safety_accepted = COALESCE(?, safety_accepted)
     WHERE id = ?`
  ).run(
    location ?? null,
    fullName ?? null,
    latitude ?? null,
    longitude ?? null,
    region ?? null,
    stateName ?? null,
    district ?? null,
    soilType ?? null,
    language ?? null,
    darkMode === undefined ? null : darkMode ? 1 : 0,
    safetyAccepted === undefined ? null : safetyAccepted ? 1 : 0,
    req.user.id
  );

  const user = db.prepare("SELECT * FROM users WHERE id = ?").get(req.user.id);
  res.json({ success: true, user });
});

export default router;
