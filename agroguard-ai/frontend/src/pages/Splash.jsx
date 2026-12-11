import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { ScanEye } from "lucide-react";
import { useAuth } from "../context/AuthContext";

export default function Splash() {
  const navigate = useNavigate();
  const { user, loading } = useAuth();

  useEffect(() => {
    if (loading) return;
    const t = setTimeout(() => {
      navigate(user ? "/home" : "/onboarding");
    }, 2000);
    return () => clearTimeout(t);
  }, [loading, user, navigate]);

  return (
    <div
      className="screen center-col splash-screen"
      style={{
        justifyContent: "center",
        background: "linear-gradient(160deg,#3fa64d 0%,#0e7a6b 55%,#1d5fd1 100%)",
        color: "white",
      }}
    >
      <div className="splash-logo-wrap" style={{ width: 96, height: 96, marginBottom: 8 }}>
        <span className="splash-logo-ring" />
        <span className="splash-logo-ring delay-1" />
        <div
          style={{
            position: "relative",
            width: 96,
            height: 96,
            borderRadius: 24,
            background: "rgba(255,255,255,0.15)",
            backdropFilter: "blur(4px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <ScanEye size={48} strokeWidth={1.5} />
        </div>
      </div>
      <h1 className="splash-title" style={{ marginTop: 20 }}>AgroGuard AI</h1>
      <p className="splash-subtitle" style={{ opacity: 0.9 }}>Smart Farming. Protected Harvests.</p>
      <div className="dots" style={{ marginTop: 20 }}>
        <span className="dot splash-dot" style={{ background: "white" }} />
        <span className="dot splash-dot" style={{ background: "white" }} />
        <span className="dot splash-dot" style={{ background: "white" }} />
      </div>
    </div>
  );
}
