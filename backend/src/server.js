import "dotenv/config";
import express from "express";
import cors from "cors";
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

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const webDistPath = path.resolve(__dirname, "../../web/frontend/dist");
const uploadsPath = path.resolve(__dirname, "../uploads");
fs.mkdirSync(uploadsPath, { recursive: true });

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors());
app.use(express.json());
app.use("/uploads", express.static(uploadsPath));

app.get("/api/health", (req, res) => res.json({ status: "ok", service: "agroguard-ai-backend" }));

app.use("/api/auth", authRoutes);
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
  console.error(err);
  res.status(500).json({ error: "Internal server error" });
});

app.listen(PORT, "0.0.0.0", () => {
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
