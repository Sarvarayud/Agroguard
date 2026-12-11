import { useNavigate } from "react-router-dom";
import { User, UserPlus } from "lucide-react";
import BackgroundVideo from "../components/BackgroundVideo";

export default function Welcome() {
  const navigate = useNavigate();
  return (
    <div className="screen" style={{ position: "relative", overflow: "hidden", display: "flex", flexDirection: "column", justifyContent: "flex-end" }}>
      <BackgroundVideo overlay="linear-gradient(180deg, rgba(10,30,15,0.2) 0%, rgba(10,30,15,0.3) 45%, rgba(6,20,10,0.8) 100%)" />

      <div style={{ position: "relative", zIndex: 1, padding: "0 20px 28px" }}>
        <h1 style={{ fontSize: 26, margin: 0, color: "white", textShadow: "0 2px 12px rgba(0,0,0,0.4)" }}>Welcome to AgroGuard AI</h1>
        <p style={{ opacity: 0.9, marginTop: 6, marginBottom: 24, color: "white", textShadow: "0 1px 8px rgba(0,0,0,0.4)" }}>Let's get you started</p>

        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <button
            style={{
              display: "flex", alignItems: "center", gap: 14, border: "1px solid rgba(255,255,255,0.4)",
              cursor: "pointer", textAlign: "left", width: "100%",
              background: "rgba(255,255,255,0.15)", backdropFilter: "blur(10px)",
              borderRadius: 18, padding: 18,
            }}
            onClick={() => navigate("/login")}
          >
            <span style={{ background: "rgba(255,255,255,0.9)", borderRadius: "50%", padding: 12, color: "var(--green-dark)" }}>
              <User size={22} />
            </span>
            <span>
              <div style={{ fontWeight: 600, color: "white" }}>Already Registered</div>
              <div style={{ color: "rgba(255,255,255,0.8)", fontSize: 13 }}>Login to your account</div>
            </span>
          </button>

          <button
            className="btn btn-primary"
            style={{ justifyContent: "flex-start", padding: 20, gap: 14 }}
            onClick={() => navigate("/register")}
          >
            <span style={{ background: "rgba(255,255,255,0.2)", borderRadius: "50%", padding: 10, display: "flex" }}>
              <UserPlus size={22} />
            </span>
            <span style={{ textAlign: "left" }}>
              <div style={{ fontWeight: 700, fontSize: 16 }}>Create New Account</div>
              <div style={{ opacity: 0.9, fontSize: 13, fontWeight: 400 }}>Get started with AgroGuard AI</div>
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
