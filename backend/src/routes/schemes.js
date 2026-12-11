import { Router } from "express";
import { nanoid } from "nanoid";
import db from "../db/index.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

const SCHEMES = [
  {
    id: "pm-kisan",
    name: "PM-KISAN Samman Nidhi",
    benefit: "₹6,000 / year direct income support in 3 installments",
    eligibility: "All landholding farmer families with cultivable land records",
    documents: ["Aadhaar Card", "Land Ownership Record (7/12 / Khatauni)", "Bank Passbook (DBT enabled)"],
    deadline: "31 Dec 2026",
    category: "Income Support",
  },
  {
    id: "pmfby",
    name: "Pradhan Mantri Fasal Bima Yojana (PMFBY)",
    benefit: "Subsidized crop insurance against flood, drought, hail & pests (1.5%–2% premium)",
    eligibility: "Loanee and non-loanee farmers cultivating notified crops",
    documents: ["Aadhaar Card", "Sowing Certificate", "Land Record / Lease Agreement", "Bank Account"],
    deadline: "15 Jan 2027",
    category: "Crop Insurance",
  },
  {
    id: "pm-kusum",
    name: "PM-KUSUM Solar Pump Subsidy",
    benefit: "Up to 60% subsidy for standalone 3HP–7.5HP solar agricultural pumps",
    eligibility: "Individual farmers, FPOs, and water user associations",
    documents: ["Aadhaar Card", "Land Holding Proof", "Irrigation Borewell/Water Source Declaration"],
    deadline: "28 Feb 2027",
    category: "Irrigation & Energy",
  },
  {
    id: "per-drop-more-crop",
    name: "PDMC Micro-Irrigation (Drip/Sprinkler) Grant",
    benefit: "45%–55% financial assistance for drip & sprinkler installations",
    eligibility: "Small, marginal, and general category farmers with valid water source",
    documents: ["Aadhaar Card", "Land Record", "Quotation from Approved Drip Vendor", "Bank Details"],
    deadline: "31 Mar 2027",
    category: "Irrigation & Energy",
  },
  {
    id: "soil-health-card",
    name: "Soil Health Card & Micronutrient Kit",
    benefit: "Free soil NPK + pH lab testing and crop-specific fertilizer advisory",
    eligibility: "All registered farmers across every state",
    documents: ["Farmer ID / Aadhaar", "Plot Survey Number"],
    deadline: "Rolling Open",
    category: "Soil & Advisory",
  },
];

// GET /api/schemes
router.get("/", requireAuth, (req, res) => {
  const apps = db
    .prepare("SELECT scheme_id, status, applied_at FROM scheme_applications WHERE user_id = ?")
    .all(req.user.id);
  const appMap = new Map(apps.map((a) => [a.scheme_id, a]));

  const schemes = SCHEMES.map((s) => ({
    ...s,
    application: appMap.get(s.id) || null,
  }));

  res.json({ schemes });
});

// POST /api/schemes/:id/apply
router.post("/:id/apply", requireAuth, (req, res) => {
  const scheme = SCHEMES.find((s) => s.id === req.params.id);
  if (!scheme) return res.status(404).json({ error: "Scheme not found" });

  const existing = db
    .prepare("SELECT * FROM scheme_applications WHERE user_id = ? AND scheme_id = ?")
    .get(req.user.id, scheme.id);

  if (existing) {
    return res.json({ success: true, application: existing, alreadyApplied: true });
  }

  const id = nanoid();
  db.prepare(
    `INSERT INTO scheme_applications (id, user_id, scheme_id, status) VALUES (?, ?, ?, ?)`
  ).run(id, req.user.id, scheme.id, "Submitted");

  const application = db.prepare("SELECT * FROM scheme_applications WHERE id = ?").get(id);
  res.json({ success: true, application });
});

export default router;
