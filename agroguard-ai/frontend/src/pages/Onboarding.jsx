import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Leaf, ShieldCheck, TrendingUp, ChevronRight } from "lucide-react";
import BackgroundVideo from "../components/BackgroundVideo";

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
    <div className="screen center-col" style={{ position: "relative", justifyContent: "flex-end", padding: 24, overflow: "hidden" }}>
      <BackgroundVideo overlay="linear-gradient(180deg, rgba(10,30,15,0.25) 0%, rgba(10,30,15,0.35) 55%, rgba(6,20,10,0.75) 100%)" />

      <div style={{ position: "relative", zIndex: 1, width: "100%", display: "flex", flexDirection: "column", alignItems: "center", paddingBottom: 24 }}>
        <div
          style={{
            width: 100,
            height: 100,
            borderRadius: 26,
            background: slide.color,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            marginBottom: 24,
            boxShadow: "0 10px 30px rgba(0,0,0,0.35)",
          }}
        >
          <Icon color="white" size={48} strokeWidth={1.8} />
        </div>
        <h1 style={{ fontSize: 26, marginBottom: 12, color: "white", textAlign: "center", textShadow: "0 2px 12px rgba(0,0,0,0.4)" }}>
          {slide.title}
        </h1>
        <p style={{ color: "rgba(255,255,255,0.9)", fontSize: 15, lineHeight: 1.5, maxWidth: 320, textAlign: "center", textShadow: "0 1px 8px rgba(0,0,0,0.4)" }}>
          {slide.desc}
        </p>

        <div className="dots">
          {slides.map((_, i) => (
            <span
              key={i}
              className="dot"
              style={{ background: i === step ? "white" : "rgba(255,255,255,0.4)", width: i === step ? 22 : 8 }}
            />
          ))}
        </div>

        <div style={{ display: "flex", gap: 12, width: "100%", marginTop: 32 }}>
          <button
            className="btn"
            style={{ flex: 1, background: "rgba(255,255,255,0.15)", color: "white", border: "1px solid rgba(255,255,255,0.5)", backdropFilter: "blur(6px)" }}
            onClick={() => navigate("/welcome")}
          >
            Skip
          </button>
          <button className="btn btn-primary" style={{ flex: 2 }} onClick={next}>
            Next <ChevronRight size={18} />
          </button>
        </div>
      </div>
    </div>
  );
}
