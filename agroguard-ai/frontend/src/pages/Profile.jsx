import { Phone, MapPin, ShieldQuestion, LogOut, ChevronRight } from "lucide-react";
import { useNavigate } from "react-router-dom";
import BottomNav from "../components/BottomNav";
import { useAuth } from "../context/AuthContext";

export default function Profile() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate("/welcome");
  }

  return (
    <div className="screen">
      <div className="header-gradient" style={{ background: "linear-gradient(135deg,#1f6b2f,#256b34)" }}>
        <h1 style={{ fontSize: 22, margin: 0 }}>My Profile</h1>
        <p style={{ opacity: 0.9, marginTop: 6 }}>Manage your account</p>
      </div>
      <div className="content">
        <div className="card" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <div style={{ width: 56, height: 56, borderRadius: "50%", background: "var(--green)", color: "white", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 22, fontWeight: 700 }}>
              {(user?.full_name || "F")[0]}
            </div>
            <div>
              <div style={{ fontWeight: 700, fontSize: 17 }}>{user?.full_name || "Farmer"}</div>
              <div style={{ color: "var(--text-muted)", fontSize: 13 }}>{user?.role || "Farmer"}</div>
            </div>
          </div>
          <Row icon={<Phone size={18} color="var(--green)" />} label="Mobile" value={user?.mobile || user?.email || "-"} />
          <Row icon={<MapPin size={18} color="var(--orange)" />} label="Location" value={user?.location || "Not set"} />
        </div>

        <div className="card" style={{ padding: 0, overflow: "hidden" }}>
          <MenuRow icon={<MapPin size={18} color="var(--green)" />} label="Update Location" />
          <div style={{ height: 1, background: "#eef1ee" }} />
          <MenuRow icon={<ShieldQuestion size={18} color="var(--blue)" />} label="Safety Guidelines" />
        </div>

        <button className="btn btn-danger btn-block" onClick={handleLogout}>
          <LogOut size={18} /> Logout
        </button>
      </div>
      <BottomNav />
    </div>
  );
}

function Row({ icon, label, value }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
      <span style={{ background: "var(--green-light)", borderRadius: "50%", padding: 8, display: "flex" }}>{icon}</span>
      <div>
        <div style={{ fontSize: 12, color: "var(--text-muted)" }}>{label}</div>
        <div style={{ fontWeight: 600 }}>{value}</div>
      </div>
    </div>
  );
}

function MenuRow({ icon, label }) {
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: 16, cursor: "pointer" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        {icon}
        <span style={{ fontWeight: 500 }}>{label}</span>
      </div>
      <ChevronRight size={18} color="var(--text-muted)" />
    </div>
  );
}
