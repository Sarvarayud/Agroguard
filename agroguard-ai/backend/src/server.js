import "dotenv/config";
import express from "express";
import cors from "cors";
import "./db/index.js";
import authRoutes from "./routes/auth.js";
import diseaseRoutes from "./routes/disease.js";
import farmRoutes from "./routes/farm.js";
import miscRoutes from "./routes/misc.js";
import marketplaceRoutes from "./routes/marketplace.js";
import yieldRoutes from "./routes/yield.js";

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors());
app.use(express.json());

app.get("/api/health", (req, res) => res.json({ status: "ok", service: "agroguard-ai-backend" }));

app.use("/api/auth", authRoutes);
app.use("/api/disease", diseaseRoutes);
app.use("/api/farm", farmRoutes);
app.use("/api/seed-listings", marketplaceRoutes);
app.use("/api/yield", yieldRoutes);
app.use("/api", miscRoutes);

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: "Internal server error" });
});

app.listen(PORT, () => {
  console.log(`AgroGuard AI backend running on http://localhost:${PORT}`);
});
