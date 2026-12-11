import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import fs from "fs";
import os from "os";
import path from "path";
import { fileURLToPath } from "url";
import "./db/index.js";
import authRoutes from "./routes/auth.js";
import diseaseRoutes from "./routes/disease.js";
import farmRoutes from "./routes/farm.js";
import miscRoutes from "./routes/misc.js";
import marketplaceRoutes from "./routes/marketplace.js";
import yieldRoutes from "./routes/yield.js";
import alertsRoutes from "./routes/alerts.js";
import marketRoutes from "./routes/market.js";
import schemesRoutes from "./routes/schemes.js";
import expensesRoutes from "./routes/expenses.js";
import assistantRoutes from "./routes/assistant.js";
import { getJwtSecret } from "./utils/jwtConfig.js";

// Validate JWT secret at startup
getJwtSecret();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const webDistPath = path.resolve(__dirname, "../../web/frontend/dist");
const uploadsPath = path.resolve(__dirname, "../uploads");
fs.mkdirSync(uploadsPath, { recursive: true });

const app = express();
const PORT = process.env.PORT || 4000;

app.disable("x-powered-by");
app.use(
  helmet({
    crossOriginEmbedderPolicy: false,
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'"],
        styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
        fontSrc: ["'self'", "https://fonts.gstatic.com", "data:"],
        imgSrc: ["'self'", "data:", "blob:", "https://*.tile.openstreetmap.org"],
        connectSrc: [
          "'self'",
          "http://localhost:*",
          "http://127.0.0.1:*",
          "https://api.open-meteo.com",
          "https://air-quality-api.open-meteo.com",
          "https://api.bigdatacloud.net",
        ],
      },
    },
  })
);

const extraOrigins = (process.env.ALLOWED_ORIGINS || "")
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);

function isAllowedOrigin(origin) {
  if (!origin) return true;
  if (extraOrigins.includes(origin)) return true;
  return /^https?:\/\/(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|172\.\d+\.\d+\.\d+|10\.\d+\.\d+\.\d+)(:\d+)?$/i.test(
    origin
  ) || /^https:\/\/[a-z0-9-]+\.app\.lhr\.life$/i.test(origin);
}

app.use(
  cors({
    origin(origin, cb) {
      if (isAllowedOrigin(origin)) return cb(null, true);
      return cb(null, false);
    },
  })
);
app.use(express.json({ limit: "2mb" }));

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: Number(process.env.AUTH_RATE_LIMIT_MAX || 200),
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many authentication requests, please try again later." },
});

app.use(
  "/uploads",
  express.static(uploadsPath, {
    setHeaders: (res) => {
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Content-Disposition", "inline");
    },
  })
);

app.get("/api/health", (req, res) => res.json({ status: "ok", service: "agroguard-ai-backend" }));

app.use("/api/auth", authLimiter, authRoutes);
app.use("/api/disease", diseaseRoutes);
app.use("/api/farm", farmRoutes);
app.use("/api/seed-listings", marketplaceRoutes);
app.use("/api/yield", yieldRoutes);
app.use("/api/alerts", alertsRoutes);
app.use("/api/market", marketRoutes);
app.use("/api/schemes", schemesRoutes);
app.use("/api/expenses", expensesRoutes);
app.use("/api/assistant", assistantRoutes);
app.use("/api", miscRoutes);

app.use("/api", (req, res) => {
  res.status(404).json({ error: "API route not found" });
});

if (fs.existsSync(path.join(webDistPath, "index.html"))) {
  app.use(express.static(webDistPath));
  app.get("*", (req, res) => {
    res.sendFile(path.join(webDistPath, "index.html"));
  });
} else {
  app.get("/", (req, res) => {
    res.json({
      service: "agroguard-ai-backend",
      status: "ok",
      frontendUrl: "http://localhost:5173",
      healthUrl: "/api/health",
    });
  });
}

app.use((err, req, res, next) => {
  if (err && err.message && err.message.includes("Only JPG, PNG, and WEBP")) {
    return res.status(400).json({ error: err.message });
  }
  console.error(err);
  res.status(500).json({ error: "Internal server error" });
});

const server = app.listen(PORT, "0.0.0.0", () => {
  console.log(`AgroGuard AI running on http://localhost:${PORT}`);
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === "IPv4" && !net.internal) {
        console.log(`  Mobile / LAN URL: http://${net.address}:${PORT}`);
      }
    }
  }
});

// Prevent premature keep-alive connection resets under high concurrency
server.keepAliveTimeout = 65000;
server.headersTimeout = 66000;
