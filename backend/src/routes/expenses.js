import { Router } from "express";
import { nanoid } from "nanoid";
import db from "../db/index.js";
import { ensureStarterFarm } from "../db/starterFarm.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

// GET /api/expenses
router.get("/", requireAuth, (req, res) => {
  ensureStarterFarm(req.user.id, req.user.region || "Maharashtra");
  const transactions = db
    .prepare("SELECT * FROM farm_transactions WHERE user_id = ? ORDER BY tx_date DESC, created_at DESC")
    .all(req.user.id);

  let totalIncome = 0;
  let totalExpenses = 0;
  const byCropMap = {};

  for (const tx of transactions) {
    const amt = Number(tx.amount) || 0;
    const cropKey = tx.crop || "General";
    if (!byCropMap[cropKey]) byCropMap[cropKey] = { crop: cropKey, income: 0, expense: 0 };

    if (tx.type === "income") {
      totalIncome += amt;
      byCropMap[cropKey].income += amt;
    } else {
      totalExpenses += amt;
      byCropMap[cropKey].expense += amt;
    }
  }

  const cropComparison = Object.values(byCropMap).map((c) => ({
    ...c,
    profit: c.income - c.expense,
  }));

  res.json({
    transactions,
    summary: {
      totalIncome,
      totalExpenses,
      netProfit: totalIncome - totalExpenses,
    },
    cropComparison,
  });
});

// POST /api/expenses
router.post("/", requireAuth, (req, res) => {
  const { type, category, crop, amount, notes, txDate } = req.body;
  const numericAmount = Number(amount);
  if (!type || !category || !numericAmount || numericAmount <= 0) {
    return res.status(400).json({ error: "type, category, and positive amount are required" });
  }

  const id = nanoid();
  const dateStr = txDate || new Date().toISOString().slice(0, 10);
  db.prepare(
    `INSERT INTO farm_transactions (id, user_id, type, category, crop, amount, notes, tx_date)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(id, req.user.id, type === "income" ? "income" : "expense", category, crop || "General", numericAmount, notes || null, dateStr);

  const tx = db.prepare("SELECT * FROM farm_transactions WHERE id = ?").get(id);
  res.json({ success: true, transaction: tx });
});

// DELETE /api/expenses/:id
router.delete("/:id", requireAuth, (req, res) => {
  db.prepare("DELETE FROM farm_transactions WHERE id = ? AND user_id = ?").run(req.params.id, req.user.id);
  res.json({ success: true });
});

export default router;
