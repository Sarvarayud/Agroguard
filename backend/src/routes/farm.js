import { Router } from "express";
import { nanoid } from "nanoid";
import db from "../db/index.js";
import { ensureStarterFarm } from "../db/starterFarm.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

// GET /api/farm/overview
router.get("/overview", requireAuth, (req, res) => {
  const farm = ensureStarterFarm(req.user.id, req.user.region || "Maharashtra");

  const zones = db.prepare("SELECT * FROM zones WHERE farm_id = ?").all(farm.id);
  const healthScore = zones.length
    ? Math.round(zones.reduce((sum, z) => sum + z.health_pct, 0) / zones.length)
    : 0;

  let healthLabel = "Good";
  if (healthScore < 40) healthLabel = "Poor";
  else if (healthScore < 70) healthLabel = "Fair";
  else if (healthScore >= 90) healthLabel = "Excellent";

  res.json({
    farm: {
      id: farm.id,
      name: farm.name,
      cultivatedAcres: farm.cultivated_acres ?? 12.5,
      totalPanels: farm.total_panels,
      operational: farm.operational,
      offline: farm.offline,
    },
    coordinates: {
      latitude: req.user.latitude ?? 18.5204,
      longitude: req.user.longitude ?? 73.8567,
      region: req.user.region || "Maharashtra",
      location: req.user.location || "Pune, Maharashtra",
    },
    health: { score: healthScore, label: healthLabel },
    zones,
    resources: {
      waterUsagePct: 68,
      waterLitersToday: 4200,
      electricityKwh: 34.5,
      labourActive: 6,
      equipmentOnline: 4,
    },
    schedule: [
      { id: "s1", time: "06:30 AM", task: "Drip irrigation — Zone A (Tomato)", status: "Completed" },
      { id: "s2", time: "09:00 AM", task: "Leaf inspection — Zone B (Rice)", status: "In Progress" },
      { id: "s3", time: "04:30 PM", task: "Soil moisture check & irrigation — Zone C (Wheat)", status: "Pending" },
    ],
  });
});

// POST /api/farm/zones/:id/irrigate - quick action for zone monitoring
router.post("/zones/:id/irrigate", requireAuth, (req, res) => {
  const farm = ensureStarterFarm(req.user.id, req.user.region || "Maharashtra");
  const zone = db.prepare("SELECT * FROM zones WHERE id = ? AND farm_id = ?").get(req.params.id, farm.id);
  if (!zone) return res.status(404).json({ error: "Zone not found" });

  const newMoisture = Math.min(82, (zone.moisture || 50) + 18);
  const newHealth = Math.min(98, (zone.health_pct || 70) + 8);
  const newStatus = newHealth >= 85 ? "Healthy" : newHealth >= 68 ? "Good" : "Needs Attention";
  db.prepare(
    `UPDATE zones SET moisture = ?, health_pct = ?, status = ?, disease_risk = ? WHERE id = ?`
  ).run(newMoisture, newHealth, newStatus, newHealth >= 80 ? "Low" : "Medium", zone.id);

  db.prepare(`INSERT INTO activity_log (id, farm_id, zone_id, action, notes) VALUES (?, ?, ?, ?, ?)`).run(
    nanoid(),
    farm.id,
    zone.id,
    `Irrigated ${zone.name} (${zone.crop})`,
    `Moisture raised to ${newMoisture}%`
  );

  res.json({ success: true });
});

// POST /api/farm/zones - add a custom farm zone
router.post("/zones", requireAuth, (req, res) => {
  const { name, crop, moisture = 65, temperature = 27, humidity = 65, healthPct = 88, note = "" } = req.body;
  if (!name || !crop) return res.status(400).json({ error: "Zone name and crop are required" });

  const farm = ensureStarterFarm(req.user.id, req.user.region || "Maharashtra");
  const clamp = (val, min, max, fallback) => {
    const n = Number(val);
    return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
  };
  const health = clamp(healthPct, 0, 100, 85);
  const safeMoisture = clamp(moisture, 0, 100, 65);
  const safeTemp = clamp(temperature, -20, 65, 27);
  const safeHumidity = clamp(humidity, 0, 100, 65);
  const status = health >= 85 ? "Healthy" : health >= 68 ? "Good" : "Needs Attention";
  const diseaseRisk = health >= 80 ? "Low" : health >= 65 ? "Medium" : "High";

  const id = nanoid();
  db.prepare(
    `INSERT INTO zones (id, farm_id, name, crop, status, health_pct, temperature, humidity, moisture, disease_risk, note)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    farm.id,
    String(name).trim().slice(0, 80),
    String(crop).trim().slice(0, 60),
    status,
    health,
    safeTemp,
    safeHumidity,
    safeMoisture,
    diseaseRisk,
    note?.trim().slice(0, 300) || `${String(crop).trim().slice(0, 40)} monitoring active`
  );

  const zone = db.prepare("SELECT * FROM zones WHERE id = ?").get(id);
  res.json({ success: true, zone });
});

// DELETE /api/farm/zones/:id - remove a farm zone
router.delete("/zones/:id", requireAuth, (req, res) => {
  const farm = ensureStarterFarm(req.user.id, req.user.region || "Maharashtra");
  db.prepare("DELETE FROM zones WHERE id = ? AND farm_id = ?").run(req.params.id, farm.id);
  res.json({ success: true });
});

// POST /api/farm/activity
router.post("/activity", requireAuth, (req, res) => {
  const { zoneId, action, notes } = req.body;
  const farm = ensureStarterFarm(req.user.id, req.user.region || "Maharashtra");
  if (!action) return res.status(400).json({ error: "action is required" });

  const id = nanoid();
  db.prepare(
    `INSERT INTO activity_log (id, farm_id, zone_id, action, notes) VALUES (?, ?, ?, ?, ?)`
  ).run(id, farm.id, zoneId || null, action, notes || null);

  res.json({ success: true, id });
});

// GET /api/farm/activity
router.get("/activity", requireAuth, (req, res) => {
  const farm = ensureStarterFarm(req.user.id, req.user.region || "Maharashtra");

  const log = db
    .prepare("SELECT * FROM activity_log WHERE farm_id = ? ORDER BY created_at DESC, rowid DESC LIMIT 50")
    .all(farm.id);
  res.json({ activity: log });
});

export default router;
