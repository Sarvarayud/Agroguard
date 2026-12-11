import crypto from "crypto";
import nodemailer from "nodemailer";

const TWILIO_SID = process.env.TWILIO_ACCOUNT_SID;
const TWILIO_AUTH_TOKEN = process.env.TWILIO_AUTH_TOKEN;
const TWILIO_FROM_NUMBER = process.env.TWILIO_FROM_NUMBER;
const FAST2SMS_API_KEY = process.env.FAST2SMS_API_KEY;
const DEFAULT_COUNTRY_CODE = process.env.DEFAULT_COUNTRY_CODE || "+91";

const SMTP_HOST = process.env.SMTP_HOST;
const SMTP_PORT = process.env.SMTP_PORT;
const SMTP_USER = process.env.SMTP_USER;
const SMTP_PASS = process.env.SMTP_PASS;
const SMTP_FROM = process.env.SMTP_FROM || SMTP_USER;

const twilioConfigured = Boolean(TWILIO_SID && TWILIO_AUTH_TOKEN && TWILIO_FROM_NUMBER);
const fast2smsConfigured = Boolean(FAST2SMS_API_KEY);
const emailConfigured = Boolean(SMTP_HOST && SMTP_USER && SMTP_PASS);

let twilioClient = null;
if (twilioConfigured) {
  try {
    const twilio = (await import("twilio")).default;
    twilioClient = twilio(TWILIO_SID, TWILIO_AUTH_TOKEN);
  } catch {
    console.warn("Twilio credentials set, but 'twilio' npm package is not installed.");
  }
}

let mailTransport = null;
if (emailConfigured) {
  mailTransport = nodemailer.createTransport({
    host: SMTP_HOST,
    port: Number(SMTP_PORT) || 587,
    secure: Number(SMTP_PORT) === 465,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
  });
}

/** Normalizes 10-digit mobile numbers to E.164 format (default +91). */
export function normalizePhone(rawPhone) {
  const cleaned = String(rawPhone).replace(/[\s\-()]/g, "");
  if (cleaned.startsWith("+")) return cleaned;
  if (/^\d{10}$/.test(cleaned)) return `${DEFAULT_COUNTRY_CODE}${cleaned}`;
  return `+${cleaned}`;
}

/** Cryptographically random 6-digit OTP code. */
export function generateCode() {
  return String(crypto.randomInt(100000, 1000000));
}

/**
 * Sends a real-time OTP code via SMS (Twilio or Fast2SMS) or Email (Gmail/SMTP).
 * Falls back to demo mode when credentials are not configured.
 */
export async function sendOtp({ identifier, channel, code }) {
  if (channel === "mobile") {
    const e164 = normalizePhone(identifier);

    if (twilioClient) {
      await twilioClient.messages.create({
        body: `Your AgroGuard AI verification code is ${code}. It expires in 5 minutes.`,
        from: TWILIO_FROM_NUMBER,
        to: e164,
      });
      return { delivered: true, mode: "sms" };
    }

    if (fast2smsConfigured) {
      const tenDigit = e164.replace(/^\+91/, "");
      const res = await fetch("https://www.fast2sms.com/dev/bulkV2", {
        method: "POST",
        headers: {
          authorization: FAST2SMS_API_KEY,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          route: "q",
          message: `Your AgroGuard AI verification code is ${code}. Valid for 5 minutes.`,
          numbers: tenDigit,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.return) {
        throw new Error(json.message || `Fast2SMS error ${res.status}`);
      }
      return { delivered: true, mode: "sms" };
    }

    return { delivered: false, mode: "demo", reason: "SMS provider not configured" };
  }

  if (!emailConfigured || !mailTransport) {
    return { delivered: false, mode: "demo", reason: "SMTP email not configured" };
  }

  await mailTransport.sendMail({
    from: SMTP_FROM,
    to: identifier,
    subject: "Your AgroGuard AI Verification Code",
    text: `Your AgroGuard AI verification code is ${code}. It expires in 5 minutes.`,
    html: `<div style="font-family:sans-serif;max-width:440px;margin:auto;padding:20px;border:1px solid #e5e7eb;border-radius:12px;">
      <h2 style="color:#2E7D32;margin-top:0;">AgroGuard AI</h2>
      <p>Your real-time verification code is:</p>
      <div style="font-size:28px;font-weight:bold;letter-spacing:6px;padding:12px;background:#f0fdf4;color:#2E7D32;text-align:center;border-radius:8px;">${code}</div>
      <p style="color:#6b7280;font-size:13px;margin-top:16px;">This code expires in 5 minutes.</p>
    </div>`,
  });
  return { delivered: true, mode: "email" };
}

export const otpProviderStatus = {
  smsConfigured: Boolean((twilioConfigured && twilioClient) || fast2smsConfigured),
  emailConfigured,
};
