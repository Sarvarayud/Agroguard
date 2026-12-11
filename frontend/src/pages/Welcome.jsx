import { useNavigate } from "react-router-dom";
import { User, UserPlus } from "lucide-react";

export default function Welcome() {
  const navigate = useNavigate();
  return (
    <div className="screen">
      <div className="header-gradient main">
        <h1 style={{ fontSize: 24, margin: 0 }}>Welcome to AgroGuard AI</h1>
        <p style={{ opacity: 0.9, marginTop: 6 }}>Let's get you started</p>
      </div>
      <div className="content">
        <button
          className="card"
          style={{ display: "flex", alignItems: "center", gap: 14, border: "none", cursor: "pointer", textAlign: "left" }}
          onClick={() => navigate("/login")}
        >
          <span style={{ background: "var(--green-light)", borderRadius: "50%", padding: 12, color: "var(--green-dark)" }}>
            <User size={22} />
          </span>
          <span>
            <div style={{ fontWeight: 600 }}>Already Registered</div>
            <div style={{ color: "var(--text-muted)", fontSize: 13 }}>Login to your account</div>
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
  );
}
