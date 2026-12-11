import { useNavigate } from "react-router-dom";
import { ArrowLeft, Mail, Smartphone } from "lucide-react";

export default function Login() {
  const navigate = useNavigate();
  return (
    <div className="screen">
      <div className="header-gradient main">
        <button onClick={() => navigate(-1)} style={{ background: "none", border: "none", color: "white", cursor: "pointer" }}>
          <ArrowLeft size={22} />
        </button>
        <h1 style={{ fontSize: 22, margin: "12px 0 4px" }}>Welcome Back</h1>
        <p style={{ opacity: 0.9 }}>Choose your login method</p>
      </div>
      <div className="content">
        <button className="card" style={rowStyle} onClick={() => navigate("/mobile-entry", { state: { mode: "login", channel: "email" } })}>
          <span style={iconWrap("#e6f0ff", "#1d5fd1")}><Mail size={20} /></span>
          <span>
            <div style={{ fontWeight: 600 }}>Continue with Email</div>
            <div style={{ color: "var(--text-muted)", fontSize: 13 }}>Receive OTP on your email</div>
          </span>
        </button>
        <button className="card" style={rowStyle} onClick={() => navigate("/mobile-entry", { state: { mode: "login", channel: "mobile" } })}>
          <span style={iconWrap("var(--green-light)", "var(--green-dark)")}><Smartphone size={20} /></span>
          <span>
            <div style={{ fontWeight: 600 }}>Continue with Mobile</div>
            <div style={{ color: "var(--text-muted)", fontSize: 13 }}>Receive OTP via SMS</div>
          </span>
        </button>
      </div>
    </div>
  );
}

const rowStyle = { display: "flex", alignItems: "center", gap: 14, border: "none", cursor: "pointer", textAlign: "left", width: "100%" };
function iconWrap(bg, color) {
  return { background: bg, color, borderRadius: "50%", padding: 10, display: "flex" };
}
