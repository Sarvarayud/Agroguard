import { useEffect, useState } from "react";
import { Settings } from "lucide-react";
import client from "../api/client";
import BottomNav from "../components/BottomNav";

export default function Farm() {
  const [tab, setTab] = useState("monitoring");
  const [data, setData] = useState(null);

  useEffect(() => {
    client.get("/farm/overview").then((res) => setData(res.data));
  }, []);

  const statusClass = (status) => {
    if (status === "Healthy") return "status-healthy";
    if (status === "Needs Attention") return "status-attention";
    return "status-good";
  };

  return (
    <div className="screen">
      <div className="header-gradient">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <h1 style={{ fontSize: 20, margin: 0 }}>Your Farm</h1>
          <Settings size={20} />
        </div>
        <div className="tabs" style={{ marginTop: 16 }}>
          <button className={"tab" + (tab === "overview" ? " active" : "")} onClick={() => setTab("overview")}>
            Overview
          </button>
          <button className={"tab" + (tab === "monitoring" ? " active" : "")} onClick={() => setTab("monitoring")}>
            Monitoring
          </button>
        </div>
      </div>

      <div className="content">
        {!data ? (
          <div style={{ color: "var(--text-muted)" }}>Loading farm data…</div>
        ) : (
          <>
            <div style={{ display: "flex", gap: 12 }}>
              <select style={selectStyle} defaultValue={data.farm.name}>
                <option>{data.farm.name}</option>
              </select>
              <select style={selectStyle} defaultValue="All Zones">
                <option>All Zones</option>
                {data.zones.map((z) => (
                  <option key={z.id}>{z.name}</option>
                ))}
              </select>
              <button className="btn btn-primary" style={{ padding: "10px 16px" }}>Log Activity</button>
            </div>

            <div className="card">
              <h4 style={{ margin: 0 }}>Overall Health</h4>
              <div style={{ display: "flex", alignItems: "center", gap: 16, marginTop: 12 }}>
                <div
                  style={{
                    width: 90, height: 90, borderRadius: "50%",
                    border: "8px solid var(--green)",
                    display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
                  }}
                >
                  <div style={{ fontSize: 22, fontWeight: 700 }}>{data.health.score}%</div>
                  <div style={{ fontSize: 10, color: "var(--text-muted)" }}>Health Score</div>
                </div>
                <div>
                  <span style={{ background: "var(--green-light)", color: "var(--green-dark)", padding: "3px 10px", borderRadius: 999, fontSize: 12, fontWeight: 600 }}>
                    {data.health.label}
                  </span>
                  <div style={{ marginTop: 6, color: "var(--text-muted)", fontSize: 13 }}>Plants are healthy and growing steadily.</div>
                </div>
              </div>

              <div style={{ display: "flex", gap: 12, marginTop: 16 }}>
                <MiniStat label="Total Farm Panels" value={data.farm.totalPanels} />
                <MiniStat label="Operational" value={data.farm.operational} color="var(--green)" />
                <MiniStat label="Offline" value={data.farm.offline} color="var(--danger)" />
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {data.zones.map((z) => (
                <div key={z.id} className={"zone-card " + statusClass(z.status)}>
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <div style={{ fontWeight: 700 }}>{z.name}</div>
                    <div style={{ fontWeight: 700, color: z.status === "Needs Attention" ? "var(--orange)" : z.status === "Good" ? "var(--blue)" : "var(--green)" }}>
                      {z.health_pct}%
                    </div>
                  </div>
                  <div style={{ fontSize: 13, color: z.status === "Needs Attention" ? "var(--orange)" : z.status === "Good" ? "var(--blue)" : "var(--green)", marginTop: 4 }}>
                    {z.status}
                  </div>
                  <div style={{ fontSize: 13, color: "var(--text-muted)", marginTop: 2 }}>{z.note}</div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
      <BottomNav />
    </div>
  );
}

const selectStyle = { flex: 1, borderRadius: 999, border: "1px solid #e2e8e2", padding: "10px 12px", fontSize: 13 };

function MiniStat({ label, value, color }) {
  return (
    <div style={{ flex: 1, background: "var(--green-light)", borderRadius: 12, padding: 10, textAlign: "center" }}>
      <div style={{ fontSize: 11, color: "var(--text-muted)" }}>{label}</div>
      <div style={{ fontWeight: 700, color: color || "var(--text)" }}>{value}</div>
    </div>
  );
}
