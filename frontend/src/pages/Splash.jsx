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
    }, 1400);
    return () => clearTimeout(t);
  }, [loading, user, navigate]);

  return (
    <div
      className="screen center-col"
      style={{
        justifyContent: "center",
        background: "linear-gradient(160deg,#3fa64d 0%,#0e7a6b 55%,#1d5fd1 100%)",
        color: "white",
      }}
    >
      <ScanEye size={64} strokeWidth={1.5} />
      <h1 style={{ marginTop: 20 }}>AgroGuard AI</h1>
      <p style={{ opacity: 0.9 }}>Smart Farming. Protected Harvests.</p>
      <div className="dots" style={{ marginTop: 20 }}>
        <span className="dot" style={{ background: "rgba(255,255,255,0.5)" }} />
        <span className="dot" style={{ background: "rgba(255,255,255,0.9)" }} />
        <span className="dot" style={{ background: "rgba(255,255,255,0.5)" }} />
      </div>
    </div>
  );
}
