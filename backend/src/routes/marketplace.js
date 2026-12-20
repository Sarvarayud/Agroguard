import { Router } from "express";
import jwt from "jsonwebtoken";
import { nanoid } from "nanoid";
import db from "../db/index.js";
import { requireAuth } from "../middleware/auth.js";
import { getJwtSecret } from "../utils/jwtConfig.js";
import { AVAILABLE_STATES, ensureRegionalSeedCatalog, getStateData, resolveStateKey } from "../db/stateCatalogHelper.js";

const router = Router();

function getOptionalUser(req) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) return null;
  try {
    const payload = jwt.verify(token, getJwtSecret());
    if (!payload?.userId) return null;
    return db.prepare("SELECT id, state_name, region FROM users WHERE id = ?").get(payload.userId) || null;
  } catch {
    return null;
  }
}

// GET /api/seed-listings?crop=&recommended=1&state= - browse state-matched seed listings
router.get("/", (req, res) => {
  ensureRegionalSeedCatalog();
  const user = getOptionalUser(req);
  const { crop, recommended, state } = req.query;
  let sql = "SELECT * FROM seed_listings WHERE 1=1";
  const params = [];
  if (crop) {
    sql += " AND LOWER(crop) LIKE LOWER(?)";
    params.push(`%${crop}%`);
  }
  if (recommended === "1") {
    sql += " AND recommended = 1";
  }
  if (state && state !== "All") {
    const cleanState = resolveStateKey(state);
    if (user?.id) {
      sql += " AND (LOWER(location) LIKE LOWER(?) OR seller_id = ?)";
      params.push(`%${cleanState}%`, user.id);
    } else {
      sql += " AND LOWER(location) LIKE LOWER(?)";
      params.push(`%${cleanState}%`);
    }
  }
  sql += " ORDER BY recommended DESC, created_at DESC LIMIT 100";
  const listings = db.prepare(sql).all(...params);
  res.json({
    listings,
    activeState: state && state !== "All" ? resolveStateKey(state) : state === "All" ? "All" : resolveStateKey(user?.state_name || user?.region),
    availableStates: AVAILABLE_STATES,
  });
});

// GET /api/seed-listings/plantation?state= - state-specific plantation guide
router.get("/plantation", (req, res) => {
  const user = getOptionalUser(req);
  const targetState = req.query.state && req.query.state !== "All"
    ? resolveStateKey(req.query.state)
    : resolveStateKey(user?.state_name || user?.region);
  const data = getStateData(targetState);
  res.json({
    state: data.state,
    soil: data.soil,
    seasons: data.seasons,
    plantationGuide: data.plantationGuide || [],
    availableStates: AVAILABLE_STATES,
  });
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
