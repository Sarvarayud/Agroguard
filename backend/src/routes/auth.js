import { Router } from "express";
import { nanoid } from "nanoid";
import jwt from "jsonwebtoken";
import db from "../db/index.js";
import { ensureStarterFarm } from "../db/starterFarm.js";
import { generateCode, otpProviderStatus, sendOtp } from "../services/otpService.js";
import { getJwtSecret } from "../utils/jwtConfig.js";

const router = Router();

// GET /api/auth/otp-status - exposes whether real Email/SMS OTP delivery is configured
router.get("/otp-status", (req, res) => {
  res.json(otpProviderStatus);
});

// POST /api/auth/send-otp  { identifier, channel: 'email'|'mobile' }
router.post("/send-otp", async (req, res) => {
  const { identifier, channel } = req.body;
  if (!identifier || !String(identifier).trim()) {
    return res.status(400).json({ error: "identifier is required" });
  }

  const cleanIdentifier = String(identifier).trim();
  const resolvedChannel = channel || (cleanIdentifier.includes("@") ? "email" : "mobile");
  const code = generateCode();
  const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString();

  // Invalidate any previous unused OTPs for this identifier
  db.prepare(`UPDATE otp_codes SET used = 1 WHERE identifier = ? AND used = 0`).run(cleanIdentifier);

  const id = nanoid();
  db.prepare(
    `INSERT INTO otp_codes (id, identifier, code, purpose, expires_at) VALUES (?, ?, ?, ?, ?)`
  ).run(id, cleanIdentifier, code, resolvedChannel, expiresAt);

  try {
    const result = await sendOtp({ identifier: cleanIdentifier, channel: resolvedChannel, code });

    if (result.delivered) {
      return res.json({
        success: true,
        message: `Verification code sent via ${result.mode} to ${cleanIdentifier}`,
        demoMode: false,
        channel: result.mode,
        expiresAt,
      });
    }

    if (process.env.NODE_ENV === "production") {
      return res.status(503).json({ error: "OTP delivery provider is not configured in production." });
    }

    return res.json({
      success: true,
      message: `Real-time OTP generated (${result.reason} — shown below for local testing)`,
      demoMode: true,
      demoCode: code,
      channel: resolvedChannel,
      expiresAt,
    });
  } catch (err) {
    console.error("OTP send failed:", err.message);
    return res.status(502).json({ error: "Failed to deliver OTP. Please try again later." });
  }
});

// POST /api/auth/verify-otp  { identifier, code, fullName? }
router.post("/verify-otp", (req, res) => {
  const { identifier, code, fullName } = req.body;
  if (!identifier || !code) return res.status(400).json({ error: "identifier and code are required" });

  const cleanIdentifier = String(identifier).trim();
  const cleanCode = String(code).trim();
  if (!/^\d{6}$/.test(cleanCode)) return res.status(400).json({ error: "Enter a valid 6-digit code" });

  const record = db
    .prepare(
      `SELECT * FROM otp_codes WHERE identifier = ? AND used = 0 ORDER BY expires_at DESC LIMIT 1`
    )
    .get(cleanIdentifier);

  if (!record) {
    return res.status(400).json({ error: "No active OTP found. Please request a new code." });
  }
  if (new Date(record.expires_at) < new Date()) {
    db.prepare(`UPDATE otp_codes SET used = 1 WHERE id = ?`).run(record.id);
    return res.status(400).json({ error: "This code has expired. Please request a new one." });
  }
  if (record.code !== cleanCode) {
    const nextAttempts = (record.attempts || 0) + 1;
    if (nextAttempts >= 5) {
      db.prepare(`UPDATE otp_codes SET attempts = ?, used = 1 WHERE id = ?`).run(nextAttempts, record.id);
      return res.status(429).json({ error: "Too many incorrect verification attempts. Please request a new code." });
    }
    db.prepare(`UPDATE otp_codes SET attempts = ? WHERE id = ?`).run(nextAttempts, record.id);
    return res.status(400).json({ error: "Incorrect verification code. Please check and try again." });
  }

  db.prepare(`UPDATE otp_codes SET used = 1 WHERE id = ?`).run(record.id);

  let user = db
    .prepare("SELECT * FROM users WHERE email = ? OR mobile = ?")
    .get(cleanIdentifier, cleanIdentifier);

  if (!user) {
    const id = nanoid();
    const isEmail = cleanIdentifier.includes("@");
    db.prepare(
      `INSERT INTO users (id, full_name, email, mobile, role, location) VALUES (?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      fullName?.trim() || "Farmer",
      isEmail ? cleanIdentifier : null,
      isEmail ? null : cleanIdentifier,
      "Farmer",
      "Not set"
    );
    user = db.prepare("SELECT * FROM users WHERE id = ?").get(id);
  } else if (fullName?.trim() && (!user.full_name || user.full_name === "Farmer")) {
    db.prepare(`UPDATE users SET full_name = ? WHERE id = ?`).run(fullName.trim(), user.id);
    user = db.prepare("SELECT * FROM users WHERE id = ?").get(user.id);
  }

  ensureStarterFarm(user.id, user.region || "Maharashtra");

  const token = jwt.sign({ userId: user.id }, getJwtSecret(), { expiresIn: "24h" });
  res.json({ success: true, token, user });
});

// POST /api/auth/social-demo { provider: 'google'|'apple' }
router.post("/social-demo", (req, res) => {
  if (process.env.NODE_ENV === "production" && process.env.ALLOW_DEMO_AUTH !== "true") {
    return res.status(403).json({ error: "Demo social login is disabled in production." });
  }
  const provider = req.body.provider === "apple" ? "Apple" : "Google";
  const email = `${provider.toLowerCase()}.farmer@agroguard.ai`;
  let user = db.prepare("SELECT * FROM users WHERE email = ?").get(email);

  if (!user) {
    const id = nanoid();
    db.prepare(
      `INSERT INTO users (id, full_name, email, role, location, region) VALUES (?, ?, ?, ?, ?, ?)`
    ).run(id, `${provider} Farmer`, email, "Farmer", "Maharashtra", "Maharashtra");
    user = db.prepare("SELECT * FROM users WHERE id = ?").get(id);
  }

  ensureStarterFarm(user.id, user.region || "Maharashtra");
  const token = jwt.sign({ userId: user.id }, getJwtSecret(), { expiresIn: "24h" });
  res.json({ success: true, token, user });
});

export default router;
