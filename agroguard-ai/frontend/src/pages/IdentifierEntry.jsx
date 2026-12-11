import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import client from "../api/client";
import FloatingBackground from "../components/FloatingBackground";

export default function IdentifierEntry() {
  const { state } = useLocation();
  const navigate = useNavigate();
  const channel = state?.channel || "mobile";
  const mode = state?.mode || "login";
  const fullName = state?.fullName;

  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const isEmail = channel === "email";

  async function sendOtp() {
    setError("");
    if (!value.trim()) {
      setError(isEmail ? "Enter your email" : "Enter your mobile number");
      return;
    }
    setLoading(true);
    try {
      const res = await client.post("/auth/send-otp", { identifier: value.trim(), channel });
      navigate("/verify-otp", {
        state: {
          identifier: value.trim(),
          mode,
          fullName,
          demoMode: res.data.demoMode,
          demoCode: res.data.demoCode,
        },
      });
    } catch (e) {
      setError(e.response?.data?.error || "Could not send OTP. Try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="screen">
      <div className="header-gradient main animated-bg-wrap">
        <FloatingBackground variant="dark" />
        <div className="animated-bg-content">
          <button onClick={() => navigate(-1)} style={{ background: "none", border: "none", color: "white", cursor: "pointer" }}>
            <ArrowLeft size={22} />
          </button>
          <h1 style={{ fontSize: 22, margin: "12px 0 4px" }}>
            {isEmail ? "Enter Email Address" : "Enter Mobile Number"}
          </h1>
          <p style={{ opacity: 0.9 }}>We'll send you a verification code</p>
        </div>
      </div>
      <div className="content">
        <div className="card">
          <label style={{ fontSize: 13, fontWeight: 600 }}>{isEmail ? "Email Address" : "Mobile Number"}</label>
          <input
            type={isEmail ? "email" : "tel"}
            placeholder={isEmail ? "you@example.com" : "10-digit mobile number"}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            style={{ marginTop: 8, border: "1px solid var(--green)" }}
          />
        </div>
        {error && <div className="error-text">{error}</div>}
        <button className="btn btn-primary btn-block" onClick={sendOtp} disabled={loading}>
          {loading ? <span className="spinner" /> : "Send OTP"}
        </button>
        <p className="link-muted" style={{ textAlign: "center" }}>
          By continuing, you agree to our Terms of Service and Privacy Policy
        </p>
      </div>
    </div>
  );
}
