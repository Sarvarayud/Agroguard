import { useEffect, useState } from "react";
import { Bell, Moon, MapPin, Bug, TrendingUp, DollarSign, Sprout, Search, Sunrise, Sunset, ScanLine } from "lucide-react";
import { useNavigate } from "react-router-dom";
import client from "../api/client";
import BottomNav from "../components/BottomNav";
import { useAuth } from "../context/AuthContext";

export default function Home() {
  const { user, setUser } = useAuth();
  const navigate = useNavigate();
  const [weather, setWeather] = useState(null);
  const [offers, setOffers] = useState(null);
  const [locationLabel, setLocationLabel] = useState(user?.location || "Locating…");

  useEffect(() => {
    client.get("/marketplace/offers").then((res) => setOffers(res.data));

    if (!navigator.geolocation) {
      client.get("/weather").then((res) => setWeather(res.data));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;
        client.get(`/weather?lat=${latitude}&lon=${longitude}`).then((res) => setWeather(res.data));

        try {
          const geo = await fetch(
            `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=en`
          ).then((r) => r.json());
          const label = [geo.city || geo.locality, geo.principalSubdivision].filter(Boolean).join(", ");
          if (label) {
            setLocationLabel(label);
            client.patch("/profile", { location: label, latitude, longitude }).then((res) => setUser(res.data.user));
          }
        } catch {
          // reverse geocoding is best-effort; ignore failures
        }
      },
      () => {
        // permission denied or unavailable - fall back to mock weather
        client.get("/weather").then((res) => setWeather(res.data));
      }
    );
  }, []);

  const iconMap = { bug: Bug, "trending-up": TrendingUp, "dollar-sign": DollarSign, sprout: Sprout };
  const today = new Date().toLocaleDateString(undefined, { weekday: "long", year: "numeric", month: "short", day: "numeric" });

  return (
    <div className="screen">
      <div className="header-gradient">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{ background: "white", color: "var(--green-dark)", borderRadius: "50%", width: 40, height: 40, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700 }}>
              {(user?.full_name || "F")[0]}
            </div>
            <div>
              <div style={{ fontWeight: 700 }}>Hello, Good Morning</div>
              <div style={{ fontSize: 12, opacity: 0.85 }}>{today}</div>
            </div>
          </div>
          <div style={{ display: "flex", gap: 10 }}>
            <span style={{ background: "rgba(255,255,255,0.25)", borderRadius: "50%", padding: 8, position: "relative" }}>
              <Bell size={18} />
            </span>
            <span style={{ background: "rgba(255,255,255,0.25)", borderRadius: "50%", padding: 8 }}>
              <Moon size={18} />
            </span>
          </div>
        </div>
        <div style={{ marginTop: 16, background: "rgba(255,255,255,0.2)", borderRadius: 999, padding: "12px 16px", display: "flex", alignItems: "center", gap: 8 }}>
          <Search size={16} />
          <span style={{ opacity: 0.85 }}>Search here...</span>
        </div>
        <div style={{ marginTop: 12, display: "flex", alignItems: "center", gap: 6, fontSize: 13 }}>
          <MapPin size={14} /> {locationLabel}
        </div>
      </div>

      <div className="content" style={{ marginTop: -20 }}>
        <div className="card">
          {weather ? (
            <>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <div>
                  <div style={{ fontSize: 40, fontWeight: 700 }}>{weather.temperature}°</div>
                  <div style={{ color: "var(--text-muted)", fontSize: 13 }}>
                    H: {weather.high}° L: {weather.low}°
                  </div>
                </div>
                <div style={{ textAlign: "center" }}>
                  <div style={{ fontSize: 13, color: "var(--text-muted)" }}>{weather.condition}</div>
                </div>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", marginTop: 16, fontSize: 13 }}>
                <Stat label="Humidity" value={`${weather.humidity}%`} />
                <Stat label="Precipitation" value={`${weather.precipitationMl}ml`} />
                <Stat label="Pressure" value={`${weather.pressurePa}Pa`} />
                <Stat label="Wind" value={`${weather.windKmh}km/h`} />
              </div>
              <div style={{ marginTop: 16, background: "var(--gradient-orange)", borderRadius: 999, padding: "10px 16px", display: "flex", justifyContent: "space-between", color: "white", fontSize: 13 }}>
                <span style={{ display: "flex", alignItems: "center", gap: 6 }}><Sunrise size={14} /> {weather.sunrise}</span>
                <span style={{ display: "flex", alignItems: "center", gap: 6 }}>{weather.sunset} <Sunset size={14} /></span>
              </div>
            </>
          ) : (
            <div style={{ color: "var(--text-muted)" }}>Loading weather…</div>
          )}
        </div>

        <div>
          <h3 style={{ margin: "0 0 12px" }}>Invest by Category</h3>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            {(offers?.categories || []).map((c) => {
              const Icon = iconMap[c.icon] || Sprout;
              const routes = { disease: "/detect", yield: "/yield", market: "/marketplace", farm: "/farm" };
              return (
                <button
                  key={c.id}
                  onClick={() => navigate(routes[c.id] || "/farm")}
                  style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6, background: "none", border: "none", cursor: "pointer" }}
                >
                  <span style={{ background: "var(--green-light)", borderRadius: "50%", padding: 14, color: "var(--green-dark)" }}>
                    <Icon size={20} />
                  </span>
                  <span style={{ fontSize: 12, color: "var(--text)" }}>{c.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h3 style={{ margin: "0 0 12px" }}>Best Offers</h3>
            <button onClick={() => navigate("/marketplace")} style={{ color: "var(--green)", fontSize: 13, fontWeight: 600, background: "none", border: "none", cursor: "pointer" }}>
              View all
            </button>
          </div>
          <div style={{ display: "flex", gap: 12 }}>
            {(offers?.offers || []).map((o) => (
              <button
                key={o.id}
                onClick={() => navigate("/marketplace")}
                style={{
                  flex: 1,
                  height: 110,
                  borderRadius: 18,
                  border: "none",
                  cursor: "pointer",
                  background: o.id === "seeds" ? "linear-gradient(135deg,#3fa64d,#1f6b2f)" : "linear-gradient(135deg,#6b5a3f,#4a3a24)",
                  display: "flex",
                  alignItems: "flex-end",
                  padding: 12,
                  color: "white",
                  fontWeight: 600,
                  fontSize: 14,
                  textAlign: "left",
                }}
              >
                {o.title}
              </button>
            ))}
          </div>
        </div>
      </div>
      <button
        onClick={() => navigate("/detect")}
        style={{
          position: "fixed",
          bottom: 90,
          left: "50%",
          transform: "translateX(140px)",
          background: "var(--green)",
          color: "white",
          border: "none",
          borderRadius: "50%",
          width: 56,
          height: 56,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          boxShadow: "0 6px 20px rgba(31,107,47,0.4)",
          cursor: "pointer",
        }}
        aria-label="Detect crop disease"
      >
        <ScanLine size={24} />
      </button>
      <BottomNav />
    </div>
  );
}

function Stat({ label, value }) {
  return (
    <div style={{ textAlign: "center" }}>
      <div style={{ color: "var(--text-muted)", fontSize: 11 }}>{label}</div>
      <div style={{ fontWeight: 600 }}>{value}</div>
    </div>
  );
}
