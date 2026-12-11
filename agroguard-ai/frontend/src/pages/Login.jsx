import { useNavigate } from "react-router-dom";
import { ArrowLeft, Mail, Smartphone } from "lucide-react";
import BackgroundVideo from "../components/BackgroundVideo";

export default function Login() {
  const navigate = useNavigate();
  return (
    <div className="screen" style={{ position: "relative", overflow: "hidden", display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
      <BackgroundVideo overlay="linear-gradient(180deg, rgba(10,30,15,0.25) 0%, rgba(10,30,15,0.3) 45%, rgba(6,20,10,0.82) 100%)" />

      <div style={{ position: "relative", zIndex: 1, padding: "24px 20px 0" }}>
        <button onClick={() => navigate(-1)} style={{ background: "none", border: "none", color: "white", cursor: "pointer" }}>
          <ArrowLeft size={22} />
        </button>
        <h1 style={{ fontSize: 22, margin: "12px 0 4px", color: "white", textShadow: "0 2px 12px rgba(0,0,0,0.4)" }}>Welcome Back</h1>
        <p style={{ opacity: 0.9, color: "white", textShadow: "0 1px 8px rgba(0,0,0,0.4)" }}>Choose your login method</p>
      </div>

      <div style={{ position: "relative", zIndex: 1, padding: "0 20px 28px", display: "flex", flexDirection: "column", gap: 14 }}>
        <button style={rowStyle} onClick={() => navigate("/mobile-entry", { state: { mode: "login", channel: "email" } })}>
          <span style={iconWrap("#e6f0ff", "#1d5fd1")}><Mail size={20} /></span>
          <span>
            <div style={{ fontWeight: 600, color: "white" }}>Continue with Email</div>
            <div style={{ color: "rgba(255,255,255,0.8)", fontSize: 13 }}>Receive OTP on your email</div>
          </span>
        </button>
        <button style={rowStyle} onClick={() => navigate("/mobile-entry", { state: { mode: "login", channel: "mobile" } })}>
          <span style={iconWrap("var(--green-light)", "var(--green-dark)")}><Smartphone size={20} /></span>
          <span>
            <div style={{ fontWeight: 600, color: "white" }}>Continue with Mobile</div>
            <div style={{ color: "rgba(255,255,255,0.8)", fontSize: 13 }}>Receive OTP via SMS</div>
          </span>
        </button>
      </div>
    </div>
  );
}

const rowStyle = {
  display: "flex", alignItems: "center", gap: 14, cursor: "pointer", textAlign: "left", width: "100%",
  border: "1px solid rgba(255,255,255,0.4)", background: "rgba(255,255,255,0.15)", backdropFilter: "blur(10px)",
  borderRadius: 18, padding: 16,
};
function iconWrap(bg, color) {
  return { background: bg, color, borderRadius: "50%", padding: 10, display: "flex" };
}
