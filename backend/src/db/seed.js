import { nanoid } from "nanoid";
import db from "./index.js";

const existing = db.prepare("SELECT COUNT(*) as c FROM users").get();
if (existing.c > 0) {
  console.log("Database already seeded. Skipping.");
  process.exit(0);
}

const userId = nanoid();
db.prepare(
  `INSERT INTO users (id, full_name, mobile, role, location) VALUES (?, ?, ?, ?, ?)`
).run(userId, "Farmer", "5236528625", "Farmer", "Maharashtra");

const farmId = nanoid();
db.prepare(
  `INSERT INTO farms (id, user_id, name, total_panels, operational, offline) VALUES (?, ?, ?, ?, ?, ?)`
).run(farmId, userId, "Napa Valley", 1750, 1500, 250);

const zones = [
  { name: "Zone A", crop: "Spinach", status: "Healthy", health_pct: 95, note: "Spinach - 95%" },
  { name: "Zone B", crop: "Lettuce", status: "Needs Attention", health_pct: 27, note: "Lettuce - Low Light" },
  { name: "Zone C", crop: "Tomatoes", status: "Good", health_pct: 78, note: "Tomatoes - Good condition" },
];

const insertZone = db.prepare(
  `INSERT INTO zones (id, farm_id, name, crop, status, health_pct, note) VALUES (?, ?, ?, ?, ?, ?, ?)`
);
for (const z of zones) {
  insertZone.run(nanoid(), farmId, z.name, z.crop, z.status, z.health_pct, z.note);
}

console.log("Seed complete.");
console.log("Demo user id:", userId, "| mobile: 5236528625 (any 6-digit OTP works)");
