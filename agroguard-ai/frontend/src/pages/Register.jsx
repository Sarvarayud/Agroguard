import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Mail, Smartphone } from "lucide-react";
import FloatingBackground from "../components/FloatingBackground";

export default function Register() {
  const [fullName, setFullName] = useState("");
  const navigate = useNavigate();

  function go(channel) {
    navigate("/mobile-entry", { state: { mode: "register", channel, fullName } });
  }

  return (
    <div className="screen">
      <div className="header-gradient main animated-bg-wrap">
        <FloatingBackground variant="dark" />
        <div className="animated-bg-content">
          <button onClick={() => navigate(-1)} style={{ background: "none", border: "none", color: "white", cursor: "pointer" }}>
            <ArrowLeft size={22} />
          </button>
          <h1 style={{ fontSize: 22, margin: "12px 0 4px" }}>Create Account</h1>
          <p style={{ opacity: 0.9 }}>Choose your login method</p>
        </div>
      </div>
      <div className="content">
        <div>
          <label style={{ fontSize: 13, fontWeight: 600 }}>Full Name</label>
          <input
            type="text"
            placeholder="Enter your full name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            style={{ marginTop: 8 }}
          />
        </div>
        <button className="card" style={rowStyle} onClick={() => go("email")}>
          <span style={iconWrap("#e6f0ff", "#1d5fd1")}><Mail size={20} /></span>
          <span>
            <div style={{ fontWeight: 600 }}>Continue with Email</div>
            <div style={{ color: "var(--text-muted)", fontSize: 13 }}>Receive OTP on your email</div>
          </span>
        </button>
        <button className="card" style={rowStyle} onClick={() => go("mobile")}>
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
