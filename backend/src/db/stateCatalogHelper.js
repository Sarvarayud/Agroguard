import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { nanoid } from "nanoid";
import db from "./index.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const STATE_CATALOG = JSON.parse(
  fs.readFileSync(path.join(__dirname, "../data/statePlantation.json"), "utf-8")
);

export const AVAILABLE_STATES = Object.keys(STATE_CATALOG);

export function resolveStateKey(rawState) {
  if (!rawState) return "Maharashtra";
  const lower = String(rawState).trim().toLowerCase();
  const exact = AVAILABLE_STATES.find((k) => k.toLowerCase() === lower);
  if (exact) return exact;
  const partial = AVAILABLE_STATES.find(
    (k) => lower.includes(k.toLowerCase()) || k.toLowerCase().includes(lower)
  );
  return partial || "Maharashtra";
}

export function getStateData(rawState) {
  const key = resolveStateKey(rawState);
  return STATE_CATALOG[key];
}

let catalogSeeded = false;

export function ensureRegionalSeedCatalog(force = false) {
  if (catalogSeeded && !force) return;
  const anyUser = db.prepare("SELECT id FROM users LIMIT 1").get();
  const sellerId = anyUser ? anyUser.id : "system";

  const checkExisting = db.prepare(
    "SELECT id FROM seed_listings WHERE location = ? AND variety = ? LIMIT 1"
  );
  const insert = db.prepare(
    `INSERT INTO seed_listings
      (id, seller_id, seller_name, seller_type, crop, variety, price_per_kg, quantity_kg, location, description, recommended)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );

  for (const stateEntry of Object.values(STATE_CATALOG)) {
    for (const seed of stateEntry.seeds || []) {
      const exists = checkExisting.get(seed.location, seed.variety);
      if (!exists) {
        insert.run(
          nanoid(),
          sellerId,
          seed.seller_name,
          seed.seller_type,
          seed.crop,
          seed.variety,
          seed.price_per_kg,
          seed.quantity_kg,
          seed.location,
          seed.description,
          seed.recommended ? 1 : 0
        );
      }
    }
  }
  catalogSeeded = true;
}

export function syncZonesForRegion(userId, regionOrState) {
  const farm = db.prepare("SELECT * FROM farms WHERE user_id = ?").get(userId);
  if (!farm) return;
  const stateData = getStateData(regionOrState);
  const updateZone = db.prepare(
    `UPDATE zones
     SET crop = ?, status = ?, health_pct = ?, temperature = ?, humidity = ?, moisture = ?, disease_risk = ?, note = ?
     WHERE farm_id = ? AND name = ?`
  );
  for (const z of stateData.zoneCrops || []) {
    updateZone.run(
      z.crop,
      z.status,
      z.health_pct,
      z.temperature,
      z.humidity,
      z.moisture,
      z.disease_risk,
      z.note,
      farm.id,
      z.name
    );
  }
}
