import nodemailer from "nodemailer";

// ---- Configuration (reads from environment variables - see .env.example) ----
const TWILIO_SID = process.env.TWILIO_ACCOUNT_SID;
const TWILIO_AUTH_TOKEN = process.env.TWILIO_AUTH_TOKEN;
const TWILIO_FROM_NUMBER = process.env.TWILIO_FROM_NUMBER;

const SMTP_HOST = process.env.SMTP_HOST;
const SMTP_PORT = process.env.SMTP_PORT;
const SMTP_USER = process.env.SMTP_USER;
const SMTP_PASS = process.env.SMTP_PASS;
const SMTP_FROM = process.env.SMTP_FROM || SMTP_USER;

const smsConfigured = Boolean(TWILIO_SID && TWILIO_AUTH_TOKEN && TWILIO_FROM_NUMBER);
const emailConfigured = Boolean(SMTP_HOST && SMTP_USER && SMTP_PASS);

let twilioClient = null;
if (smsConfigured) {
  // Lazy import so the app still runs fine if the twilio package
  // isn't installed / credentials aren't set (demo mode).
  const twilio = (await import("twilio")).default;
  twilioClient = twilio(TWILIO_SID, TWILIO_AUTH_TOKEN);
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

function generateCode() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

/**
 * Sends an OTP code via SMS or email.
 * Falls back to "demo mode" (no real send, code returned in the API response)
 * if the relevant provider isn't configured via environment variables.
 */
export async function sendOtp({ identifier, channel, code }) {
  if (channel === "mobile") {
    if (!smsConfigured) {
      return { delivered: false, mode: "demo", reason: "Twilio not configured" };
    }
    await twilioClient.messages.create({
      body: `Your AgroGuard AI verification code is ${code}. It expires in 5 minutes.`,
      from: TWILIO_FROM_NUMBER,
      to: identifier.startsWith("+") ? identifier : `+${identifier}`,
    });
    return { delivered: true, mode: "sms" };
  }

  // email channel
  if (!emailConfigured) {
    return { delivered: false, mode: "demo", reason: "SMTP not configured" };
  }
  await mailTransport.sendMail({
    from: SMTP_FROM,
    to: identifier,
    subject: "Your AgroGuard AI verification code",
    text: `Your verification code is ${code}. It expires in 5 minutes.`,
    html: `<p>Your AgroGuard AI verification code is:</p><h2 style="letter-spacing:4px">${code}</h2><p>It expires in 5 minutes. If you didn't request this, you can ignore this email.</p>`,
  });
  return { delivered: true, mode: "email" };
}

export const otpProviderStatus = { smsConfigured, emailConfigured };
export { generateCode };
