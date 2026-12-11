import { Router } from "express";
import { nanoid } from "nanoid";
import db from "../db/index.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

// GET /api/farm/overview - farm panel stats + health score + zones (Home/Farm tab)
router.get("/overview", requireAuth, (req, res) => {
  const farm = db.prepare("SELECT * FROM farms WHERE user_id = ?").get(req.user.id);
  if (!farm) return res.status(404).json({ error: "No farm found for this user" });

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
      totalPanels: farm.total_panels,
      operational: farm.operational,
      offline: farm.offline,
    },
    health: { score: healthScore, label: healthLabel },
    zones,
  });
});

// POST /api/farm/activity - log an activity (Log Activity button)
router.post("/activity", requireAuth, (req, res) => {
  const { zoneId, action, notes } = req.body;
  const farm = db.prepare("SELECT * FROM farms WHERE user_id = ?").get(req.user.id);
  if (!farm) return res.status(404).json({ error: "No farm found for this user" });
  if (!action) return res.status(400).json({ error: "action is required" });

  const id = nanoid();
  db.prepare(
    `INSERT INTO activity_log (id, farm_id, zone_id, action, notes) VALUES (?, ?, ?, ?, ?)`
  ).run(id, farm.id, zoneId || null, action, notes || null);

  res.json({ success: true, id });
});

// GET /api/farm/activity - activity history
router.get("/activity", requireAuth, (req, res) => {
  const farm = db.prepare("SELECT * FROM farms WHERE user_id = ?").get(req.user.id);
  if (!farm) return res.status(404).json({ error: "No farm found for this user" });

  const log = db
    .prepare("SELECT * FROM activity_log WHERE farm_id = ? ORDER BY created_at DESC LIMIT 50")
    .all(farm.id);
  res.json({ activity: log });
});

export default router;
