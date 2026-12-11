import { Router } from "express";
import { nanoid } from "nanoid";
import db from "../db/index.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

// GET /api/seed-listings?crop=&recommended=1 - browse seed listings
router.get("/", (req, res) => {
  const { crop, recommended } = req.query;
  let sql = "SELECT * FROM seed_listings WHERE 1=1";
  const params = [];
  if (crop) {
    sql += " AND LOWER(crop) LIKE LOWER(?)";
    params.push(`%${crop}%`);
  }
  if (recommended === "1") {
    sql += " AND recommended = 1";
  }
  sql += " ORDER BY created_at DESC LIMIT 100";
  const listings = db.prepare(sql).all(...params);
  res.json({ listings });
});

// GET /api/seed-listings/mine - listings posted by the logged-in user
router.get("/mine", requireAuth, (req, res) => {
  const listings = db
    .prepare("SELECT * FROM seed_listings WHERE seller_id = ? ORDER BY created_at DESC")
    .all(req.user.id);
  res.json({ listings });
});

// POST /api/seed-listings - post a seed listing
router.post("/", requireAuth, (req, res) => {
  const { crop, variety, pricePerKg, quantityKg, location, description, sellerType, recommended } = req.body;
  if (!crop) return res.status(400).json({ error: "crop is required" });

  const isAdmin = req.user.role === "Admin";
  const id = nanoid();
  db.prepare(
    `INSERT INTO seed_listings
      (id, seller_id, seller_name, seller_type, crop, variety, price_per_kg, quantity_kg, location, description, recommended)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    req.user.id,
    req.user.full_name || "Farmer",
    isAdmin && sellerType ? sellerType : "Farmer",
    crop,
    variety || null,
    pricePerKg ?? null,
    quantityKg ?? null,
    location || req.user.location || null,
    description || null,
    isAdmin && recommended ? 1 : 0
  );

  const listing = db.prepare("SELECT * FROM seed_listings WHERE id = ?").get(id);
  res.json({ success: true, listing });
});

// DELETE /api/seed-listings/:id - remove your own listing
router.delete("/:id", requireAuth, (req, res) => {
  const listing = db.prepare("SELECT * FROM seed_listings WHERE id = ?").get(req.params.id);
  if (!listing) return res.status(404).json({ error: "Listing not found" });
  if (listing.seller_id !== req.user.id) return res.status(403).json({ error: "Not your listing" });
  db.prepare("DELETE FROM seed_listings WHERE id = ?").run(req.params.id);
  res.json({ success: true });
});

export default router;
