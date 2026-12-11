import crypto from "crypto";

let runtimeSecret = null;

/**
 * Returns JWT signing secret from environment.
 * Fails in production if missing/placeholder; generates an ephemeral CSPRNG secret in dev.
 */
export function getJwtSecret() {
  const envSecret = process.env.JWT_SECRET;
  if (envSecret && envSecret !== "replace-with-a-long-random-string" && envSecret.length >= 16) {
    return envSecret;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("JWT_SECRET environment variable must be configured with >= 16 characters in production.");
  }
  if (!runtimeSecret) {
    runtimeSecret = crypto.randomBytes(32).toString("hex");
  }
  return runtimeSecret;
}
