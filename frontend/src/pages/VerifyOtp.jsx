import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import client from "../api/client";
import { useAuth } from "../context/AuthContext";

export default function VerifyOtp() {
  const { state } = useLocation();
  const navigate = useNavigate();
  const { login } = useAuth();
  const identifier = state?.identifier;
  const fullName = state?.fullName;

  const [digits, setDigits] = useState(["", "", "", "", "", ""]);
  const [seconds, setSeconds] = useState(29);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const inputsRef = useRef([]);

  useEffect(() => {
    if (!identifier) {
      navigate("/welcome");
      return;
    }
    const t = setInterval(() => setSeconds((s) => (s > 0 ? s - 1 : 0)), 1000);
    return () => clearInterval(t);
  }, [identifier, navigate]);

  function handleChange(i, val) {
    if (!/^\d?$/.test(val)) return;
    const next = [...digits];
    next[i] = val;
    setDigits(next);
    if (val && i < 5) inputsRef.current[i + 1]?.focus();
  }

  async function verify() {
    setError("");
    const code = digits.join("");
    if (code.length !== 6) {
      setError("Enter the full 6-digit code");
      return;
    }
    setLoading(true);
    try {
      const res = await client.post("/auth/verify-otp", { identifier, code, fullName });
      login(res.data.token, res.data.user);
      navigate("/home");
    } catch (e) {
      setError(e.response?.data?.error || "Verification failed. Try again.");
    } finally {
      setLoading(false);
    }
  }

  async function resend() {
    setSeconds(29);
    try {
      await client.post("/auth/send-otp", { identifier });
    } catch {
      // ignore for demo
    }
  }

  return (
    <div className="screen">
      <div className="header-gradient main">
        <button onClick={() => navigate(-1)} style={{ background: "none", border: "none", color: "white", cursor: "pointer" }}>
          <ArrowLeft size={22} />
        </button>
        <h1 style={{ fontSize: 22, margin: "12px 0 4px" }}>Verify OTP</h1>
        <p style={{ opacity: 0.9 }}>Enter the code sent to<br />{identifier}</p>
      </div>
      <div className="content">
        <div className="card center-col">
          <ShieldCheck size={40} color="var(--green)" />
          <div className="otp-boxes">
            {digits.map((d, i) => (
              <input
                key={i}
                ref={(el) => (inputsRef.current[i] = el)}
                className="otp-box"
                value={d}
                onChange={(e) => handleChange(i, e.target.value)}
                maxLength={1}
                inputMode="numeric"
              />
            ))}
          </div>
          {seconds > 0 ? (
            <p style={{ fontSize: 13 }}>
              Resend OTP in <strong style={{ color: "var(--green)" }}>{seconds}s</strong>
            </p>
          ) : (
            <button className="link-muted" style={{ background: "none", border: "none", cursor: "pointer", color: "var(--green-dark)" }} onClick={resend}>
              Resend OTP
            </button>
          )}
          {error && <div className="error-text">{error}</div>}
          <button className="btn btn-primary btn-block" onClick={verify} disabled={loading} style={{ marginTop: 8 }}>
            {loading ? <span className="spinner" /> : "Verify & Continue"}
          </button>
        </div>
        <div className="tip-banner">Tip: For demo purposes, enter any 6-digit code to proceed.</div>
      </div>
    </div>
  );
}
