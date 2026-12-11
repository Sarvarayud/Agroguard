import { nanoid } from "nanoid";
import db from "./index.js";

/**
 * Ensures every user has starter farm zones, live alerts, and sample expense entries
 * so every screen works immediately after login/registration.
 */
export function ensureStarterFarm(userId, region = "Maharashtra") {
  let farm = db.prepare("SELECT * FROM farms WHERE user_id = ?").get(userId);
  if (!farm) {
    const farmId = nanoid();
    db.prepare(
      `INSERT INTO farms (id, user_id, name, cultivated_acres, total_panels, operational, offline) VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(farmId, userId, "Green Horizon Farm", 12.5, 16, 15, 1);

    const starterZones = [
      {
        name: "Zone A",
        crop: "Tomato",
        status: "Healthy",
        health_pct: 94,
        temperature: 26.5,
        humidity: 64,
        moisture: 68,
        disease_risk: "Low",
        note: "Drip irrigation active • optimal canopy",
      },
      {
        name: "Zone B",
        crop: "Rice",
        status: "Caution",
        health_pct: 73,
        temperature: 29.2,
        humidity: 81,
        moisture: 76,
        disease_risk: "Medium",
        note: "High humidity — monitor for Rice Blast",
      },
      {
        name: "Zone C",
        crop: "Wheat",
        status: "Needs Attention",
        health_pct: 58,
        temperature: 31.4,
        humidity: 52,
        moisture: 39,
        disease_risk: "High",
        note: "Low soil moisture — schedule irrigation today",
      },
    ];

    const insertZone = db.prepare(
      `INSERT INTO zones (id, farm_id, name, crop, status, health_pct, temperature, humidity, moisture, disease_risk, note)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const z of starterZones) {
      insertZone.run(
        nanoid(),
        farmId,
        z.name,
        z.crop,
        z.status,
        z.health_pct,
        z.temperature,
        z.humidity,
        z.moisture,
        z.disease_risk,
        z.note
      );
    }

    const insertAct = db.prepare(
      `INSERT INTO activity_log (id, farm_id, action, notes) VALUES (?, ?, ?, ?)`
    );
    insertAct.run(nanoid(), farmId, "Drip irrigation cycle completed (Zone A)", "45 mins • 1,200 L");
    insertAct.run(nanoid(), farmId, "Foliar NPK 19-19-19 applied (Zone B)", "Morning schedule");

    farm = db.prepare("SELECT * FROM farms WHERE id = ?").get(farmId);
  }

  const alertCount = db.prepare("SELECT COUNT(*) as c FROM alerts WHERE user_id = ?").get(userId).c;
  if (alertCount === 0) {
    const starterAlerts = [
      {
        category: "Weather",
        priority: "red",
        title: "Heavy Rain Warning",
        location: region,
        severity: "Critical",
        description: "45–65 mm rainfall expected over the next 18 hours with gusty winds.",
        recommended_action: "Clear field drainage channels and postpone pesticide spraying.",
      },
      {
        category: "Disease",
        priority: "orange",
        title: "Disease Outbreak Risk: Late Blight",
        location: `${region} Belt`,
        severity: "High",
        description: "Elevated night humidity (>80%) increases fungal blight risk on Tomato & Potato.",
        recommended_action: "Inspect lower leaves and prepare preventive copper/mancozeb spray.",
      },
      {
        category: "Weather",
        priority: "orange",
        title: "High Temperature Advisory",
        location: region,
        severity: "Medium",
        description: "Afternoon heat expected to reach 36°C between 1 PM and 4 PM.",
        recommended_action: "Shift irrigation to early morning or dusk to minimize evaporation.",
      },
      {
        category: "Disease",
        priority: "blue",
        title: "Pest Attack Watch: Whitefly",
        location: region,
        severity: "Medium",
        description: "Moderate whitefly activity reported in nearby Cotton & Chilli plots.",
        recommended_action: "Place yellow sticky traps along field borders.",
      },
      {
        category: "Government",
        priority: "green",
        title: "Government Advisory: PM-KISAN & PMFBY Window",
        location: "National / State Portal",
        severity: "Info",
        description: "Kharif crop insurance enrollment & e-KYC verification open this month.",
        recommended_action: "Verify land records and Aadhaar linkage under Government Schemes.",
      },
    ];
    const insertAlert = db.prepare(
      `INSERT INTO alerts (id, user_id, category, priority, title, location, severity, description, recommended_action)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const a of starterAlerts) {
      insertAlert.run(
        nanoid(),
        userId,
        a.category,
        a.priority,
        a.title,
        a.location,
        a.severity,
        a.description,
        a.recommended_action
      );
    }
  }

  const txCount = db.prepare("SELECT COUNT(*) as c FROM farm_transactions WHERE user_id = ?").get(userId).c;
  if (txCount === 0) {
    const today = new Date();
    const fmt = (daysAgo) => {
      const d = new Date(today);
      d.setDate(d.getDate() - daysAgo);
      return d.toISOString().slice(0, 10);
    };
    const starterTx = [
      { type: "income", category: "Crop Sale", crop: "Tomato", amount: 84500, notes: "Grade-A mandi sale (4.5t)", tx_date: fmt(3) },
      { type: "income", category: "Crop Sale", crop: "Wheat", amount: 52000, notes: "MSP procurement batch", tx_date: fmt(12) },
      { type: "expense", category: "Fertilizer", crop: "Tomato", amount: 11200, notes: "NPK 19-19-19 + Compost", tx_date: fmt(15) },
      { type: "expense", category: "Seeds", crop: "Rice", amount: 8400, notes: "Certified high-yield paddy seed", tx_date: fmt(19) },
      { type: "expense", category: "Labour & Irrigation", crop: "Wheat", amount: 14500, notes: "Harvest & pump power", tx_date: fmt(24) },
    ];
    const insertTx = db.prepare(
      `INSERT INTO farm_transactions (id, user_id, type, category, crop, amount, notes, tx_date) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const t of starterTx) {
      insertTx.run(nanoid(), userId, t.type, t.category, t.crop, t.amount, t.notes, t.tx_date);
    }
  }

  return farm;
}
