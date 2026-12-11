import { useRef, useState } from "react";
import { Upload, Camera, Image as ImageIcon, ArrowLeft } from "lucide-react";
import { useNavigate } from "react-router-dom";
import client from "../api/client";

export default function DiseaseDetection() {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);
  const cameraInputRef = useRef(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [source, setSource] = useState(null);
  const [error, setError] = useState("");
  const [previewName, setPreviewName] = useState(null);

  async function submitFile(file) {
    setError("");
    setLoading(true);
    setPreviewName(file.name);
    try {
      const formData = new FormData();
      formData.append("image", file);
      const res = await client.post("/disease/detect", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setResult(res.data.result);
      setSource(res.data.source);
    } catch (e) {
      setError(e.response?.data?.error || "Detection failed. Try again.");
    } finally {
      setLoading(false);
    }
  }

  async function trySample() {
    setError("");
    setLoading(true);
    setPreviewName("Sample image");
    try {
      const res = await client.post("/disease/detect", { sampleId: "tomato_early_blight" });
      setResult(res.data.result);
      setSource(res.data.source);
    } catch (e) {
      setError(e.response?.data?.error || "Detection failed. Try again.");
    } finally {
      setLoading(false);
    }
  }

  if (result) {
    return (
      <div className="screen">
        <div className="header-gradient" style={{ background: "linear-gradient(135deg,#1f6b2f,#256b34)" }}>
          <button onClick={() => setResult(null)} style={{ background: "none", border: "none", color: "white", cursor: "pointer" }}>
            <ArrowLeft size={22} />
          </button>
          <h1 style={{ fontSize: 20, margin: "12px 0 4px" }}>Detection Result</h1>
          <p style={{ opacity: 0.9 }}>{previewName}</p>
        </div>
        <div className="content">
          <div className="card">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <div style={{ fontSize: 12, color: "var(--text-muted)" }}>{result.crop}</div>
                <div style={{ fontSize: 20, fontWeight: 700 }}>{result.disease}</div>
                {result.scientificName && <div style={{ fontSize: 12, fontStyle: "italic", color: "var(--text-muted)" }}>{result.scientificName}</div>}
              </div>
              <div style={{ textAlign: "right" }}>
                <div style={{ fontSize: 22, fontWeight: 700, color: "var(--green)" }}>{Math.round(result.confidence * 100)}%</div>
                <div style={{ fontSize: 11, color: "var(--text-muted)" }}>confidence</div>
              </div>
            </div>
            <div style={{ marginTop: 12, display: "flex", gap: 8, flexWrap: "wrap" }}>
              <span style={{ display: "inline-block", background: "var(--green-light)", color: "var(--green-dark)", padding: "4px 12px", borderRadius: 999, fontSize: 12, fontWeight: 600 }}>
                Severity: {result.severity}
              </span>
              <span style={{ display: "inline-block", background: source === "live" ? "#e6f0ff" : "#fff3e0", color: source === "live" ? "#1d5fd1" : "#8a5a1e", padding: "4px 12px", borderRadius: 999, fontSize: 12, fontWeight: 600 }}>
                {source === "live" ? "Live AI detection" : "Demo mode (mock result)"}
              </span>
            </div>
          </div>

          <Section title="Symptoms" items={result.symptoms} />
          <Section title="Treatment" items={result.treatment} />
          <Section title="Prevention" items={result.prevention} />

          <button className="btn btn-primary btn-block" onClick={() => { setResult(null); setPreviewName(null); }}>
            Scan Another
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="screen">
      <div className="header-gradient" style={{ background: "linear-gradient(135deg,#1f6b2f,#256b34)" }}>
        <h1 style={{ fontSize: 22, margin: 0 }}>Disease Detection</h1>
        <p style={{ opacity: 0.9, marginTop: 6 }}>Upload or capture a crop image</p>
      </div>
      <div className="content">
        <div
          className="upload-zone"
          onClick={() => fileInputRef.current?.click()}
        >
          <Upload size={32} color="var(--green)" />
          <div style={{ fontWeight: 600, marginTop: 12, color: "var(--text)" }}>Upload Crop Image</div>
          <div style={{ fontSize: 13, marginTop: 4 }}>Take a photo, select from gallery, or try sample images</div>
        </div>
        <input ref={fileInputRef} type="file" accept="image/*" hidden onChange={(e) => e.target.files[0] && submitFile(e.target.files[0])} />
        <input ref={cameraInputRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => e.target.files[0] && submitFile(e.target.files[0])} />

        <div style={{ display: "flex", gap: 12 }}>
          <button className="btn btn-primary" style={{ flex: 1, flexDirection: "column", height: 90 }} onClick={() => cameraInputRef.current?.click()}>
            <Camera size={22} />
            Camera
          </button>
          <button className="btn btn-secondary" style={{ flex: 1, flexDirection: "column", height: 90 }} onClick={() => fileInputRef.current?.click()}>
            <ImageIcon size={22} />
            Gallery
          </button>
        </div>
        <button className="btn btn-outline btn-block" onClick={trySample} disabled={loading}>
          {loading ? <span className="spinner" /> : "Try Sample Images"}
        </button>
        {error && <div className="error-text">{error}</div>}
      </div>
    </div>
  );
}

function Section({ title, items }) {
  if (!items || !items.length) return null;
  return (
    <div className="card">
      <h4 style={{ margin: "0 0 10px" }}>{title}</h4>
      <ul style={{ margin: 0, paddingLeft: 18, color: "var(--text-muted)", fontSize: 14, lineHeight: 1.6 }}>
        {items.map((it, i) => (
          <li key={i}>{it}</li>
        ))}
      </ul>
    </div>
  );
}
