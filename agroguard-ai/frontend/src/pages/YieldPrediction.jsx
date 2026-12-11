import { useState } from "react";
import { ArrowLeft, TrendingUp } from "lucide-react";
import { useNavigate } from "react-router-dom";
import client from "../api/client";

const CROPS = ["Tomato", "Potato", "Wheat", "Rice", "Cotton", "Spinach", "Lettuce"];

export default function YieldPrediction() {
  const navigate = useNavigate();
  const [crop, setCrop] = useState("Tomato");
  const [area, setArea] = useState("1");
  const [soil, setSoil] = useState("average");
  const [irrigation, setIrrigation] = useState(true);
  const [rainfall, setRainfall] = useState("");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function estimate() {
    setError("");
    setResult(null);
    const areaHectares = Number(area);
    if (!areaHectares || areaHectares <= 0) {
      setError("Enter a valid area in hectares");
      return;
    }
    setLoading(true);
    try {
      const res = await client.post("/yield/estimate", {
        crop,
        areaHectares,
        soilQuality: soil,
        irrigation,
        rainfallMm: rainfall ? Number(rainfall) : undefined,
      });
      setResult(res.data);
    } catch (e) {
      setError(e.response?.data?.error || "Could not estimate yield.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="screen">
      <div className="header-gradient" style={{ background: "linear-gradient(135deg,#f0a13a,#d9711e)" }}>
        <button onClick={() => navigate(-1)} style={{ background: "none", border: "none", color: "white", cursor: "pointer" }}>
          <ArrowLeft size={22} />
        </button>
        <h1 style={{ fontSize: 22, margin: "12px 0 4px" }}>Predict Your Harvest</h1>
        <p style={{ opacity: 0.9 }}>Estimate yield based on your conditions</p>
      </div>

      <div className="content">
        <div className="card" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div>
            <label style={{ fontSize: 13, fontWeight: 600 }}>Crop</label>
            <select value={crop} onChange={(e) => setCrop(e.target.value)} style={{ width: "100%", padding: 14, borderRadius: 999, border: "1px solid #e2e8e2", marginTop: 6 }}>
              {CROPS.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </div>
          <div>
            <label style={{ fontSize: 13, fontWeight: 600 }}>Area (hectares)</label>
            <input type="text" value={area} onChange={(e) => setArea(e.target.value)} style={{ marginTop: 6 }} />
          </div>
          <div>
            <label style={{ fontSize: 13, fontWeight: 600 }}>Soil Quality</label>
            <select value={soil} onChange={(e) => setSoil(e.target.value)} style={{ width: "100%", padding: 14, borderRadius: 999, border: "1px solid #e2e8e2", marginTop: 6 }}>
              <option value="poor">Poor</option>
              <option value="average">Average</option>
              <option value="good">Good</option>
            </select>
          </div>
          <div>
            <label style={{ fontSize: 13, fontWeight: 600 }}>Rainfall this season (mm, optional)</label>
            <input type="text" placeholder="e.g. 600" value={rainfall} onChange={(e) => setRainfall(e.target.value)} style={{ marginTop: 6 }} />
          </div>
          <label style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 14 }}>
            <input type="checkbox" checked={irrigation} onChange={(e) => setIrrigation(e.target.checked)} style={{ width: 18, height: 18 }} />
            I have irrigation available
          </label>
          {error && <div className="error-text">{error}</div>}
          <button className="btn btn-primary btn-block" onClick={estimate} disabled={loading}>
            {loading ? <span className="spinner" /> : "Estimate Yield"}
          </button>
        </div>

        {result && (
          <div className="card">
            <div style={{ display: "flex", alignItems: "center", gap: 8, color: "var(--orange)" }}>
              <TrendingUp size={20} />
              <span style={{ fontWeight: 700 }}>Estimated Harvest</span>
            </div>
            <div style={{ fontSize: 32, fontWeight: 700, marginTop: 12 }}>{result.estimatedTotalYield}t</div>
            <div style={{ color: "var(--text-muted)", fontSize: 13 }}>
              ≈ {result.estimatedYieldPerHectare} t/hectare across {result.areaHectares} hectare(s)
            </div>
            <p style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 12 }}>{result.note}</p>
          </div>
        )}
      </div>
    </div>
  );
}
