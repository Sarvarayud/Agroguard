import { Router } from "express";
import jwt from "jsonwebtoken";
import db from "../db/index.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();
const JWT_SECRET = process.env.JWT_SECRET || "agroguard-dev-secret";

const MARKET_CATALOG = [
  {
    crop: "Tomato",
    mspInr: 1850,
    pricePerQuintal: 2240,
    changePct: 6.4,
    market: "Pune APMC Mandi",
    distanceKm: 14,
    trend: [1980, 2050, 2110, 2090, 2160, 2210, 2240],
  },
  {
    crop: "Rice",
    mspInr: 2300,
    pricePerQuintal: 2480,
    changePct: 2.1,
    market: "Karnal Grain Mandi",
    distanceKm: 18,
    trend: [2390, 2410, 2405, 2430, 2450, 2465, 2480],
  },
  {
    crop: "Wheat",
    mspInr: 2275,
    pricePerQuintal: 2410,
    changePct: 1.8,
    market: "Ludhiana Mandi",
    distanceKm: 11,
    trend: [2340, 2350, 2365, 2380, 2390, 2400, 2410],
  },
  {
    crop: "Potato",
    mspInr: 1350,
    pricePerQuintal: 1520,
    changePct: -2.5,
    market: "Agra Cold Storage Hub",
    distanceKm: 22,
    trend: [1610, 1590, 1575, 1560, 1550, 1535, 1520],
  },
  {
    crop: "Cotton",
    mspInr: 7121,
    pricePerQuintal: 7380,
    changePct: 3.4,
    market: "Nagpur Cotton Yard",
    distanceKm: 19,
    trend: [7050, 7120, 7190, 7210, 7290, 7340, 7380],
  },
  {
    crop: "Corn",
    mspInr: 2225,
    pricePerQuintal: 2310,
    changePct: 2.9,
    market: "Davangere Maize Market",
    distanceKm: 16,
    trend: [2200, 2220, 2240, 2260, 2275, 2295, 2310],
  },
  {
    crop: "Banana",
    mspInr: 1500,
    pricePerQuintal: 1780,
    changePct: 4.7,
    market: "Jalgaon Banana Mandi",
    distanceKm: 12,
    trend: [1650, 1680, 1700, 1720, 1745, 1760, 1780],
  },
  {
    crop: "Mango",
    mspInr: 3800,
    pricePerQuintal: 4650,
    changePct: 5.2,
    market: "Ratnagiri Fruit Market",
    distanceKm: 25,
    trend: [4300, 4380, 4420, 4490, 4560, 4610, 4650],
  },
  {
    crop: "Chilli",
    mspInr: 6200,
    pricePerQuintal: 8950,
    changePct: -1.2,
    market: "Guntur Chilli Yard",
    distanceKm: 15,
    trend: [9150, 9120, 9080, 9040, 9000, 8980, 8950],
  },
  {
    crop: "Sugarcane",
    mspInr: 340,
    pricePerQuintal: 365,
    changePct: 1.4,
    market: "Kolhapur Sugar Mill",
    distanceKm: 9,
    trend: [350, 352, 355, 358, 360, 362, 365],
  },
];

function getOptionalUser(req) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) return null;
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    if (!payload?.userId) return null;
    return db.prepare("SELECT id, region, state_name FROM users WHERE id = ?").get(payload.userId) || null;
  } catch {
    return null;
  }
}

const REGION_MANDI_PREFIX = {
  Punjab: "Ludhiana / Khanna",
  "Tamil Nadu": "Coimbatore / Salem",
  Karnataka: "Bengaluru / Mandya",
  Maharashtra: "Pune / Nashik",
  Kerala: "Thrissur / Ernakulam",
  "Andhra Pradesh": "Guntur / Vijayawada",
};

// GET /api/market/prices (uses data.gov.in Agmarknet API when DATA_GOV_API_KEY is configured)
router.get("/prices", async (req, res) => {
  const user = getOptionalUser(req);
  const favRows = user
    ? db.prepare("SELECT crop FROM favorite_crops WHERE user_id = ?").all(user.id)
    : [];
  const favSet = new Set(favRows.map((r) => r.crop));
  const regionLabel = user?.region ? REGION_MANDI_PREFIX[user.region] || user.region : null;

  let liveSource = false;
  let catalog = MARKET_CATALOG;

  const dataGovKey = process.env.DATA_GOV_API_KEY;
  if (dataGovKey) {
    try {
      const stateFilter = user?.state_name ? `&filters[state]=${encodeURIComponent(user.state_name)}` : "";
      const url = `https://api.data.gov.in/resource/9ef84268-d588-465a-a308-a864a43d0070?api-key=${encodeURIComponent(dataGovKey)}&format=json&limit=20${stateFilter}`;
      const apiRes = await fetch(url);
      if (apiRes.ok) {
        const json = await apiRes.json();
        if (Array.isArray(json.records) && json.records.length > 0) {
          liveSource = true;
          const byCrop = new Map();
          for (const rec of json.records) {
            const cropName = rec.commodity;
            if (!cropName || byCrop.has(cropName)) continue;
            const modal = Number(rec.modal_price) || 2000;
            const minP = Number(rec.min_price) || Math.round(modal * 0.92);
            const maxP = Number(rec.max_price) || Math.round(modal * 1.08);
            byCrop.set(cropName, {
              crop: cropName,
              mspInr: minP,
              pricePerQuintal: modal,
              changePct: Math.round(((modal - minP) / Math.max(1, minP)) * 100) / 10,
              market: `${rec.market || "APMC"}, ${rec.district || rec.state || ""}`.trim(),
              distanceKm: 12,
              trend: [minP, Math.round((minP + modal) / 2), modal, maxP, modal],
            });
          }
          if (byCrop.size >= 3) catalog = Array.from(byCrop.values());
        }
      }
    } catch (err) {
      console.warn("Agmarknet live fetch failed, using regional catalog:", err.message);
    }
  }

  const prices = catalog.map((item) => ({
    ...item,
    market: !liveSource && regionLabel ? `${regionLabel} Mandi (${item.market})` : item.market,
    isFavorite: favSet.has(item.crop),
  }));

  res.json({ prices, unit: "INR / Quintal", live: liveSource });
});

// POST /api/market/favorites { crop }
router.post("/favorites", requireAuth, (req, res) => {
  const { crop } = req.body;
  if (!crop) return res.status(400).json({ error: "crop is required" });

  const existing = db
    .prepare("SELECT * FROM favorite_crops WHERE user_id = ? AND crop = ?")
    .get(req.user.id, crop);

  if (existing) {
    db.prepare("DELETE FROM favorite_crops WHERE user_id = ? AND crop = ?").run(req.user.id, crop);
    return res.json({ crop, isFavorite: false });
  }

  db.prepare("INSERT INTO favorite_crops (user_id, crop) VALUES (?, ?)").run(req.user.id, crop);
  return res.json({ crop, isFavorite: true });
});

export default router;
