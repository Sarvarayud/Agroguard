import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Leaf, ShieldCheck, TrendingUp, ChevronRight } from "lucide-react";

const slides = [
  {
    icon: Leaf,
    color: "linear-gradient(135deg,#3fa64d,#1f6b2f)",
    title: "Welcome to AgroGuard AI",
    desc: "Your intelligent farming companion powered by artificial intelligence for smarter agriculture",
  },
  {
    icon: ShieldCheck,
    color: "linear-gradient(135deg,#4f9bf0,#1d5fd1)",
    title: "Detect Crop Diseases",
    desc: "Instantly identify plant diseases using AI-powered image recognition and get treatment recommendations",
  },
  {
    icon: TrendingUp,
    color: "linear-gradient(135deg,#f0a13a,#d9711e)",
    title: "Predict Your Harvest",
    desc: "Get accurate yield predictions based on your location, crop type, and environmental conditions",
  },
];

export default function Onboarding() {
  const [step, setStep] = useState(0);
  const navigate = useNavigate();
  const slide = slides[step];
  const Icon = slide.icon;

  function next() {
    if (step < slides.length - 1) setStep(step + 1);
    else navigate("/welcome");
  }

  return (
    <div className="screen center-col" style={{ justifyContent: "center", padding: 24 }}>
      <div
        style={{
          width: 120,
          height: 120,
          borderRadius: 28,
          background: slide.color,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          marginBottom: 28,
          boxShadow: "0 10px 30px rgba(0,0,0,0.15)",
        }}
      >
        <Icon color="white" size={56} strokeWidth={1.8} />
      </div>
      <h1 style={{ fontSize: 26, marginBottom: 12 }}>{slide.title}</h1>
      <p style={{ color: "var(--text-muted)", fontSize: 15, lineHeight: 1.5, maxWidth: 320 }}>
        {slide.desc}
      </p>

      <div className="dots">
        {slides.map((_, i) => (
          <span key={i} className={"dot" + (i === step ? " active" : "")} />
        ))}
      </div>

      <div style={{ display: "flex", gap: 12, width: "100%", marginTop: 40 }}>
        <button className="btn btn-secondary" style={{ flex: 1 }} onClick={() => navigate("/welcome")}>
          Skip
        </button>
        <button className="btn btn-primary" style={{ flex: 2 }} onClick={next}>
          Next <ChevronRight size={18} />
        </button>
      </div>
    </div>
  );
}
