import { Router } from "express";
import db from "../db/index.js";
import { ensureStarterFarm } from "../db/starterFarm.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

// GET /api/alerts?category=&unread=1
router.get("/", requireAuth, (req, res) => {
  ensureStarterFarm(req.user.id, req.user.region || "Maharashtra");
  const { category, unread } = req.query;

  let sql = "SELECT * FROM alerts WHERE user_id = ?";
  const params = [req.user.id];

  if (category && category !== "All") {
    sql += " AND LOWER(category) = LOWER(?)";
    params.push(category);
  }
  if (unread === "1") {
    sql += " AND is_read = 0";
  }

  sql += " ORDER BY is_read ASC, created_at DESC";
  const alerts = db.prepare(sql).all(...params);
  const unreadCount = db
    .prepare("SELECT COUNT(*) as c FROM alerts WHERE user_id = ? AND is_read = 0")
    .get(req.user.id).c;

  res.json({ alerts, unreadCount });
});

// PATCH /api/alerts/:id/read
router.patch("/:id/read", requireAuth, (req, res) => {
  db.prepare("UPDATE alerts SET is_read = 1 WHERE id = ? AND user_id = ?").run(
    req.params.id,
    req.user.id
  );
  res.json({ success: true });
});

// POST /api/alerts/read-all
router.post("/read-all", requireAuth, (req, res) => {
  db.prepare("UPDATE alerts SET is_read = 1 WHERE user_id = ?").run(req.user.id);
  res.json({ success: true });
});

export default router;
