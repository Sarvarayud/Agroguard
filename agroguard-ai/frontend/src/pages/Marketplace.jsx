import { useEffect, useState } from "react";
import { ArrowLeft, Star, Plus, X } from "lucide-react";
import { useNavigate } from "react-router-dom";
import client from "../api/client";

export default function Marketplace() {
  const navigate = useNavigate();
  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [filter, setFilter] = useState("");

  function load(crop) {
    setLoading(true);
    client
      .get("/seed-listings", { params: crop ? { crop } : {} })
      .then((res) => setListings(res.data.listings))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    load();
  }, []);

  return (
    <div className="screen">
      <div className="header-gradient" style={{ background: "linear-gradient(135deg,#1f6b2f,#256b34)" }}>
        <button onClick={() => navigate(-1)} style={{ background: "none", border: "none", color: "white", cursor: "pointer" }}>
          <ArrowLeft size={22} />
        </button>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginTop: 12 }}>
          <div>
            <h1 style={{ fontSize: 22, margin: 0 }}>Seed Marketplace</h1>
            <p style={{ opacity: 0.9, marginTop: 6 }}>Recommended by local farmers & nurseries</p>
          </div>
          <button
            onClick={() => setShowForm(true)}
            style={{ background: "rgba(255,255,255,0.2)", border: "none", color: "white", borderRadius: "50%", padding: 10, cursor: "pointer" }}
            aria-label="Post a listing"
          >
            <Plus size={20} />
          </button>
        </div>
      </div>

      <div className="content">
        <input
          type="text"
          placeholder="Search by crop (e.g. tomato, wheat)"
          value={filter}
          onChange={(e) => {
            setFilter(e.target.value);
            load(e.target.value);
          }}
        />

        {loading ? (
          <div style={{ color: "var(--text-muted)" }}>Loading listings…</div>
        ) : listings.length === 0 ? (
          <div className="card" style={{ color: "var(--text-muted)" }}>No listings found. Be the first to post one!</div>
        ) : (
          listings.map((l) => (
            <div key={l.id} className="card">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                <div>
                  <div style={{ fontWeight: 700, fontSize: 16 }}>
                    {l.crop} {l.variety && <span style={{ fontWeight: 400, color: "var(--text-muted)" }}>— {l.variety}</span>}
                  </div>
                  <div style={{ fontSize: 13, color: "var(--text-muted)", marginTop: 2 }}>
                    {l.seller_name} · {l.seller_type} · {l.location}
                  </div>
                </div>
                {!!l.recommended && (
                  <span style={{ display: "flex", alignItems: "center", gap: 4, background: "var(--green-light)", color: "var(--green-dark)", padding: "3px 10px", borderRadius: 999, fontSize: 11, fontWeight: 700 }}>
                    <Star size={12} fill="currentColor" /> Recommended
                  </span>
                )}
              </div>
              {l.description && <p style={{ fontSize: 14, color: "var(--text)", marginTop: 10 }}>{l.description}</p>}
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 12 }}>
                <div style={{ fontWeight: 700 }}>
                  {l.price_per_kg ? `₹${l.price_per_kg}/kg` : "Price on request"}
                  {l.quantity_kg && <span style={{ fontWeight: 400, color: "var(--text-muted)", fontSize: 13 }}> · {l.quantity_kg}kg available</span>}
                </div>
                <button className="btn btn-outline" style={{ padding: "8px 16px", fontSize: 13 }}>Contact Seller</button>
              </div>
            </div>
          ))
        )}
      </div>

      {showForm && <ListingForm onClose={() => setShowForm(false)} onCreated={() => { setShowForm(false); load(filter); }} />}
    </div>
  );
}

function ListingForm({ onClose, onCreated }) {
  const [form, setForm] = useState({
    crop: "",
    variety: "",
    pricePerKg: "",
    quantityKg: "",
    location: "",
    description: "",
    sellerType: "Farmer",
  });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  function update(field, value) {
    setForm((f) => ({ ...f, [field]: value }));
  }

  async function submit() {
    setError("");
    if (!form.crop.trim()) {
      setError("Crop name is required");
      return;
    }
    setSaving(true);
    try {
      await client.post("/seed-listings", {
        ...form,
        pricePerKg: form.pricePerKg ? Number(form.pricePerKg) : null,
        quantityKg: form.quantityKg ? Number(form.quantityKg) : null,
      });
      onCreated();
    } catch (e) {
      setError(e.response?.data?.error || "Could not post listing. Try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.4)", display: "flex", alignItems: "flex-end", justifyContent: "center", zIndex: 50 }}>
      <div style={{ background: "white", borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, width: "100%", maxWidth: 480, maxHeight: "85vh", overflowY: "auto" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
          <h3 style={{ margin: 0 }}>Post a Seed Listing</h3>
          <button onClick={onClose} style={{ background: "none", border: "none", cursor: "pointer" }}>
            <X size={20} />
          </button>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <input type="text" placeholder="Crop (e.g. Tomato)" value={form.crop} onChange={(e) => update("crop", e.target.value)} />
          <input type="text" placeholder="Variety (optional)" value={form.variety} onChange={(e) => update("variety", e.target.value)} />
          <div style={{ display: "flex", gap: 12 }}>
            <input type="text" placeholder="Price per kg (₹)" value={form.pricePerKg} onChange={(e) => update("pricePerKg", e.target.value)} />
            <input type="text" placeholder="Quantity (kg)" value={form.quantityKg} onChange={(e) => update("quantityKg", e.target.value)} />
          </div>
          <input type="text" placeholder="Location" value={form.location} onChange={(e) => update("location", e.target.value)} />
          <select value={form.sellerType} onChange={(e) => update("sellerType", e.target.value)} style={{ padding: 14, borderRadius: 999, border: "1px solid #e2e8e2" }}>
            <option>Farmer</option>
            <option>Nursery</option>
          </select>
          <textarea
            placeholder="Description (why you'd recommend it, disease resistance, etc.)"
            value={form.description}
            onChange={(e) => update("description", e.target.value)}
            rows={3}
            style={{ padding: 14, borderRadius: 16, border: "1px solid #e2e8e2", fontFamily: "inherit", fontSize: 15 }}
          />
          {error && <div className="error-text">{error}</div>}
          <button className="btn btn-primary btn-block" onClick={submit} disabled={saving}>
            {saving ? <span className="spinner" /> : "Post Listing"}
          </button>
        </div>
      </div>
    </div>
  );
}
