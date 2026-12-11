import { useEffect, useState } from "react";
import { TrendingUp, TrendingDown } from "lucide-react";
import client from "../api/client";
import BottomNav from "../components/BottomNav";

export default function Statistics() {
  const [stats, setStats] = useState(null);

  useEffect(() => {
    client.get("/stats").then((res) => setStats(res.data));
  }, []);

  return (
    <div className="screen">
      <div className="header-gradient blue">
        <h1 style={{ fontSize: 22, margin: 0 }}>Statistics</h1>
        <p style={{ opacity: 0.9, marginTop: 6 }}>Track your farm performance</p>
      </div>
      <div className="content">
        {stats && (
          <div style={{ display: "flex", gap: 12 }}>
            <div className="card" style={{ flex: 1 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 6, color: "var(--green)", fontSize: 13 }}>
                <TrendingUp size={16} /> Total Yield
              </div>
              <div style={{ fontSize: 28, fontWeight: 700, marginTop: 8 }}>{stats.totalYieldTons}t</div>
              <div style={{ fontSize: 12, color: "var(--green)" }}>+{stats.yieldChangePct}% from last season</div>
            </div>
            <div className="card" style={{ flex: 1 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 6, color: "var(--danger)", fontSize: 13 }}>
                <TrendingDown size={16} /> Disease Cases
              </div>
              <div style={{ fontSize: 28, fontWeight: 700, marginTop: 8 }}>{stats.diseaseCases}</div>
              <div style={{ fontSize: 12, color: "var(--danger)" }}>{stats.diseaseChangePct}% from last month</div>
            </div>
          </div>
        )}
        <div className="card">
          <h4 style={{ margin: "0 0 6px" }}>Coming Soon</h4>
          <p style={{ color: "var(--text-muted)", fontSize: 14, margin: 0 }}>
            Detailed analytics and performance insights will be available here.
          </p>
        </div>
      </div>
      <BottomNav />
    </div>
  );
}
