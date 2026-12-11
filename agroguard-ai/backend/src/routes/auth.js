import { Router } from "express";
import { nanoid } from "nanoid";
import jwt from "jsonwebtoken";
import db from "../db/index.js";
import { sendOtp, generateCode, otpProviderStatus } from "../services/otpService.js";

const router = Router();
const JWT_SECRET = process.env.JWT_SECRET || "agroguard-dev-secret";

// GET /api/auth/otp-status - lets the frontend know if real delivery is configured
router.get("/otp-status", (req, res) => {
  res.json(otpProviderStatus);
});

// POST /api/auth/send-otp  { identifier, channel: 'email'|'mobile' }
router.post("/send-otp", async (req, res) => {
  const { identifier, channel } = req.body;
  if (!identifier) return res.status(400).json({ error: "identifier is required" });

  const resolvedChannel = channel || (identifier.includes("@") ? "email" : "mobile");
  const code = generateCode();
  const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString();

  // Invalidate any previous unused codes for this identifier
  db.prepare(`UPDATE otp_codes SET used = 1 WHERE identifier = ? AND used = 0`).run(identifier);

  const id = nanoid();
  db.prepare(
    `INSERT INTO otp_codes (id, identifier, code, purpose, expires_at) VALUES (?, ?, ?, ?, ?)`
  ).run(id, identifier, code, resolvedChannel, expiresAt);

  try {
    const result = await sendOtp({ identifier, channel: resolvedChannel, code });

    if (result.delivered) {
      return res.json({
        success: true,
        message: `OTP sent via ${result.mode} to ${identifier}`,
        demoMode: false,
      });
    }

    // Not configured -> demo mode: tell the caller the code so local dev still works
    return res.json({
      success: true,
      message: `Demo mode (${result.reason}): use the code below to continue`,
      demoMode: true,
      demoCode: code,
    });
  } catch (err) {
    console.error("OTP send failed:", err.message);
    return res.status(502).json({ error: "Failed to send OTP. Please try again." });
  }
});

// POST /api/auth/verify-otp  { identifier, code, fullName? }
router.post("/verify-otp", (req, res) => {
  const { identifier, code, fullName } = req.body;
  if (!identifier || !code) return res.status(400).json({ error: "identifier and code are required" });
  if (!/^\d{6}$/.test(code)) return res.status(400).json({ error: "Enter a valid 6-digit code" });

  const record = db
    .prepare(
      `SELECT * FROM otp_codes WHERE identifier = ? AND used = 0 ORDER BY expires_at DESC LIMIT 1`
    )
    .get(identifier);

  if (!record) return res.status(400).json({ error: "No OTP found. Please request a new code." });
  if (new Date(record.expires_at) < new Date()) {
    return res.status(400).json({ error: "This code has expired. Please request a new one." });
  }
  if (record.code !== code) {
    return res.status(400).json({ error: "Incorrect code. Please try again." });
  }

  db.prepare(`UPDATE otp_codes SET used = 1 WHERE id = ?`).run(record.id);

  let user = db
    .prepare("SELECT * FROM users WHERE email = ? OR mobile = ?")
    .get(identifier, identifier);

  if (!user) {
    const id = nanoid();
    const isEmail = identifier.includes("@");
    db.prepare(
      `INSERT INTO users (id, full_name, email, mobile, role, location) VALUES (?, ?, ?, ?, ?, ?)`
    ).run(id, fullName || "Farmer", isEmail ? identifier : null, isEmail ? null : identifier, "Farmer", "Not set");
    user = db.prepare("SELECT * FROM users WHERE id = ?").get(id);
  }

  const token = jwt.sign({ userId: user.id }, JWT_SECRET, { expiresIn: "30d" });
  res.json({ success: true, token, user });
});

export default router;
