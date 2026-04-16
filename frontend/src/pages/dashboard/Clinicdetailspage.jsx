import { useState, useEffect, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import axiosInstance from "../../utils/axios";

const API = "/api/admin";

const palette = {
  bg: "#0a0e1a",
  surface: "#111827",
  card: "#1a2235",
  border: "#1e2d45",
  accent1: "#6366f1",
  accent2: "#06b6d4",
  accent3: "#f59e0b",
  accent4: "#10b981",
  accent5: "#f43f5e",
  text: "#f1f5f9",
  muted: "#64748b",
  subtle: "#94a3b8",
};

/* ── Small reusable components ─────────────────────────── */

function Pill({ children, color = palette.accent1, bg }) {
  return (
    <span style={{
      background: bg || `${color}22`,
      color,
      padding: "3px 11px",
      borderRadius: 20,
      fontSize: 11,
      fontWeight: 700,
      letterSpacing: 0.4,
      display: "inline-block",
    }}>
      {children}
    </span>
  );
}

function InfoRow({ label, value }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", padding: "10px 0", borderBottom: `1px solid ${palette.border}` }}>
      <span style={{ color: palette.muted, fontSize: 13 }}>{label}</span>
      <span style={{ color: palette.text, fontSize: 13, fontWeight: 500, textAlign: "right", maxWidth: "60%" }}>{value || "—"}</span>
    </div>
  );
}

function SectionCard({ title, icon, children, action }) {
  return (
    <div style={{ background: palette.card, border: `1px solid ${palette.border}`, borderRadius: 20, padding: "24px", marginBottom: 20 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span style={{ fontSize: 20 }}>{icon}</span>
          <span style={{ fontWeight: 700, fontSize: 16, fontFamily: "'Syne', sans-serif" }}>{title}</span>
        </div>
        {action}
      </div>
      {children}
    </div>
  );
}

/* ── Sparkline chart ───────────────────────────────────── */
function Sparkline({ data = [], color, label }) {
  const [mode, setMode] = useState("week");
  const series = mode === "week" ? data.pastWeek : data.pastMonth;
  if (!series?.length) return <div style={{ color: palette.muted, fontSize: 13 }}>No data</div>;
  const max = Math.max(...series.map((d) => d.patients), 1);

  return (
    <div>
      <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
        {["week", "month"].map((m) => (
          <button
            key={m}
            onClick={() => setMode(m)}
            style={{
              padding: "4px 14px",
              borderRadius: 8,
              border: "none",
              background: mode === m ? color : palette.surface,
              color: mode === m ? "#fff" : palette.muted,
              fontWeight: 700,
              fontSize: 12,
              cursor: "pointer",
              transition: "all 0.2s",
            }}
          >
            {m === "week" ? "7 Days" : "30 Days"}
          </button>
        ))}
      </div>
      <div style={{ display: "flex", alignItems: "flex-end", gap: 3, height: 70 }}>
        {series.map((d, i) => {
          const h = Math.max((d.patients / max) * 62, d.patients > 0 ? 5 : 2);
          return (
            <div key={i} style={{ flex: 1, position: "relative", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-end", height: 70 }}>
              <div
                title={`${d.date}: ${d.patients} patients`}
                style={{
                  width: "100%",
                  height: h,
                  borderRadius: 4,
                  background: d.patients > 0 ? color : "rgba(255,255,255,0.05)",
                  transition: "height 0.5s ease",
                  cursor: "default",
                }}
              />
            </div>
          );
        })}
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", color: palette.muted, fontSize: 11, marginTop: 6 }}>
        <span>{series[0]?.date}</span>
        <span>{series[series.length - 1]?.date}</span>
      </div>
    </div>
  );
}

/* ── Edit Modal ────────────────────────────────────────── */
function EditModal({ clinic, onClose, onSaved }) {
  const [form, setForm] = useState({
    name: clinic.name || "",
    contact: { phone: clinic.contact?.phone || "", email: clinic.contact?.email || "", website: clinic.contact?.website || "" },
    address: { street: clinic.address?.street || "", city: clinic.address?.city || "", state: clinic.address?.state || "", country: clinic.address?.country || "", pincode: clinic.address?.pincode || "" },
    subscription: {
      tier: clinic.subscription?.tier || "FREE_TRIAL",
      status: clinic.subscription?.status || "ACTIVE",
      limits: {
        maxDoctors: clinic.subscription?.limits?.maxDoctors || 0,
        maxReceptionists: clinic.subscription?.limits?.maxReceptionists || 0,
        maxTokensPerMonth: clinic.subscription?.limits?.maxTokensPerMonth || 0,
      },
    },
    isActive: clinic.isActive,
    isVerified: clinic.isVerified,
  });
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");

  const set = (path, val) => {
    setForm((prev) => {
      const next = JSON.parse(JSON.stringify(prev));
      const keys = path.split(".");
      let obj = next;
      for (let i = 0; i < keys.length - 1; i++) obj = obj[keys[i]];
      obj[keys[keys.length - 1]] = val;
      return next;
    });
  };

  const save = async () => {
    setSaving(true);
    setErr("");
    try {
      await axiosInstance.put(`${API}/clinics/${clinic._id}`, form);
      onSaved();
      onClose();
    } catch (e) {
      setErr(e.response?.data?.message || "Failed to save");
    } finally {
      setSaving(false);
    }
  };

  const inputStyle = {
    background: palette.surface,
    border: `1px solid ${palette.border}`,
    borderRadius: 10,
    padding: "9px 14px",
    color: palette.text,
    fontSize: 13,
    outline: "none",
    width: "100%",
    boxSizing: "border-box",
  };

  const labelStyle = { color: palette.muted, fontSize: 12, fontWeight: 600, marginBottom: 5, display: "block" };

  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.75)", zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
      <div style={{ background: palette.card, border: `1px solid ${palette.border}`, borderRadius: 24, width: "100%", maxWidth: 620, maxHeight: "90vh", overflowY: "auto", padding: 32 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 28 }}>
          <div style={{ fontWeight: 800, fontSize: 20, fontFamily: "'Syne', sans-serif" }}>Edit Clinic Details</div>
          <button onClick={onClose} style={{ background: "none", border: "none", color: palette.muted, fontSize: 22, cursor: "pointer" }}>✕</button>
        </div>

        {err && <div style={{ background: "#3f1020", color: "#fb7185", padding: "10px 14px", borderRadius: 10, fontSize: 13, marginBottom: 16 }}>{err}</div>}

        <div style={{ display: "grid", gap: 16 }}>
          <div>
            <label style={labelStyle}>Clinic Name</label>
            <input style={inputStyle} value={form.name} onChange={(e) => set("name", e.target.value)} />
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <div>
              <label style={labelStyle}>Contact Phone</label>
              <input style={inputStyle} value={form.contact.phone} onChange={(e) => set("contact.phone", e.target.value)} />
            </div>
            <div>
              <label style={labelStyle}>Contact Email</label>
              <input style={inputStyle} value={form.contact.email} onChange={(e) => set("contact.email", e.target.value)} />
            </div>
          </div>

          <div>
            <label style={labelStyle}>Website</label>
            <input style={inputStyle} value={form.contact.website} onChange={(e) => set("contact.website", e.target.value)} />
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <div>
              <label style={labelStyle}>City</label>
              <input style={inputStyle} value={form.address.city} onChange={(e) => set("address.city", e.target.value)} />
            </div>
            <div>
              <label style={labelStyle}>State</label>
              <input style={inputStyle} value={form.address.state} onChange={(e) => set("address.state", e.target.value)} />
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12 }}>
            <div>
              <label style={labelStyle}>Country</label>
              <input style={inputStyle} value={form.address.country} onChange={(e) => set("address.country", e.target.value)} />
            </div>
            <div>
              <label style={labelStyle}>Pincode</label>
              <input style={inputStyle} value={form.address.pincode} onChange={(e) => set("address.pincode", e.target.value)} />
            </div>
            <div>
              <label style={labelStyle}>Street</label>
              <input style={inputStyle} value={form.address.street} onChange={(e) => set("address.street", e.target.value)} />
            </div>
          </div>

          <div style={{ borderTop: `1px solid ${palette.border}`, paddingTop: 16 }}>
            <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 14, color: palette.subtle }}>Subscription</div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <div>
                <label style={labelStyle}>Tier</label>
                <select style={inputStyle} value={form.subscription.tier} onChange={(e) => set("subscription.tier", e.target.value)}>
                  <option value="FREE_TRIAL">Free Trial</option>
                  <option value="BASIC">Basic</option>
                  <option value="PRO">Pro</option>
                </select>
              </div>
              <div>
                <label style={labelStyle}>Status</label>
                <select style={inputStyle} value={form.subscription.status} onChange={(e) => set("subscription.status", e.target.value)}>
                  <option value="ACTIVE">Active</option>
                  <option value="EXPIRED">Expired</option>
                  <option value="CANCELLED">Cancelled</option>
                  <option value="TRIAL">Trial</option>
                </select>
              </div>
              <div>
                <label style={labelStyle}>Max Doctors</label>
                <input type="number" style={inputStyle} value={form.subscription.limits.maxDoctors} onChange={(e) => set("subscription.limits.maxDoctors", Number(e.target.value))} />
              </div>
              <div>
                <label style={labelStyle}>Max Receptionists</label>
                <input type="number" style={inputStyle} value={form.subscription.limits.maxReceptionists} onChange={(e) => set("subscription.limits.maxReceptionists", Number(e.target.value))} />
              </div>
              <div>
                <label style={labelStyle}>Max Tokens / Month</label>
                <input type="number" style={inputStyle} value={form.subscription.limits.maxTokensPerMonth} onChange={(e) => set("subscription.limits.maxTokensPerMonth", Number(e.target.value))} />
              </div>
            </div>
          </div>

          <div style={{ display: "flex", gap: 20 }}>
            <label style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer" }}>
              <input type="checkbox" checked={form.isActive} onChange={(e) => set("isActive", e.target.checked)} />
              <span style={{ fontSize: 13 }}>Active</span>
            </label>
            <label style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer" }}>
              <input type="checkbox" checked={form.isVerified} onChange={(e) => set("isVerified", e.target.checked)} />
              <span style={{ fontSize: 13 }}>Verified</span>
            </label>
          </div>
        </div>

        <div style={{ display: "flex", gap: 10, marginTop: 28, justifyContent: "flex-end" }}>
          <button onClick={onClose} style={{ background: palette.surface, border: `1px solid ${palette.border}`, borderRadius: 10, padding: "10px 20px", color: palette.subtle, fontWeight: 600, cursor: "pointer" }}>
            Cancel
          </button>
          <button
            onClick={save}
            disabled={saving}
            style={{ background: "linear-gradient(135deg, #6366f1, #06b6d4)", border: "none", borderRadius: 10, padding: "10px 24px", color: "#fff", fontWeight: 700, cursor: saving ? "not-allowed" : "pointer", opacity: saving ? 0.7 : 1 }}
          >
            {saving ? "Saving…" : "Save Changes"}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ── Main Page ─────────────────────────────────────────── */
export default function ClinicDetailsPage() {
  const { clinicId } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editOpen, setEditOpen] = useState(false);
  const [actionLoading, setActionLoading] = useState("");
  const [toast, setToast] = useState("");

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3000);
  };

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await axiosInstance.get(`${API}/clinics/${clinicId}/details`);
      setData(res.data.data);
    } catch (e) {
      setError(e.response?.data?.message || "Failed to load clinic details");
    } finally {
      setLoading(false);
    }
  }, [clinicId]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const handleAction = async (action) => {
    const confirmMsg = {
      suspend: "Suspend this clinic? It will become inactive.",
      activate: "Activate this clinic?",
      remove: "⚠ Permanently remove this clinic? This cannot be undone.",
    }[action];
    if (!window.confirm(confirmMsg)) return;

    setActionLoading(action);
    try {
      if (action === "suspend") await axiosInstance.patch(`${API}/clinics/${clinicId}/suspend`, {});
      if (action === "activate") await axiosInstance.patch(`${API}/clinics/${clinicId}/activate`, {});
      if (action === "remove") {
        await axiosInstance.delete(`${API}/clinics/${clinicId}`);
        navigate("/admin/dashboard");
        return;
      }
      showToast(`Clinic ${action}d successfully`);
      fetchData();
    } catch (e) {
      showToast(`Failed: ${e.response?.data?.message || "Something went wrong"}`);
    } finally {
      setActionLoading("");
    }
  };

  if (loading) {
    return (
      <div style={{ minHeight: "100vh", background: palette.bg, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div style={{ textAlign: "center" }}>
          <div style={{ width: 48, height: 48, borderRadius: "50%", border: `3px solid ${palette.accent1}`, borderTopColor: "transparent", animation: "spin 0.8s linear infinite", margin: "0 auto 16px" }} />
          <div style={{ color: palette.muted }}>Loading clinic…</div>
        </div>
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ minHeight: "100vh", background: palette.bg, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div style={{ textAlign: "center" }}>
          <div style={{ fontSize: 48, marginBottom: 16 }}>⚠️</div>
          <div style={{ color: palette.accent5, fontWeight: 700 }}>{error}</div>
          <button onClick={() => navigate(-1)} style={{ marginTop: 16, background: palette.card, border: `1px solid ${palette.border}`, borderRadius: 10, padding: "8px 20px", color: palette.subtle, cursor: "pointer" }}>← Back</button>
        </div>
      </div>
    );
  }

  const { clinic, doctors, patients } = data || {};

  const isActive = clinic?.isActive;

  return (
    <div style={{ minHeight: "100vh", background: palette.bg, color: palette.text, fontFamily: "'DM Sans', sans-serif" }}>
      <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;700&family=Syne:wght@700;800&display=swap" rel="stylesheet" />

      {/* Ambient blobs */}
      <div style={{ position: "fixed", inset: 0, pointerEvents: "none", zIndex: 0, overflow: "hidden" }}>
        <div style={{ position: "absolute", top: -150, right: -150, width: 500, height: 500, borderRadius: "50%", background: "radial-gradient(circle, rgba(6,182,212,0.1) 0%, transparent 70%)" }} />
        <div style={{ position: "absolute", bottom: -100, left: -100, width: 400, height: 400, borderRadius: "50%", background: "radial-gradient(circle, rgba(99,102,241,0.08) 0%, transparent 70%)" }} />
      </div>

      {/* Toast */}
      {toast && (
        <div style={{ position: "fixed", top: 20, right: 20, zIndex: 2000, background: "#0c2a1c", border: "1px solid #10b981", color: "#34d399", padding: "12px 20px", borderRadius: 12, fontWeight: 600, fontSize: 14, boxShadow: "0 8px 24px rgba(0,0,0,0.4)", animation: "fadeIn 0.3s ease" }}>
          ✓ {toast}
        </div>
      )}

      <div style={{ position: "relative", zIndex: 1, maxWidth: 1200, margin: "0 auto", padding: "40px 24px" }}>

        {/* Back + Header */}
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 36, flexWrap: "wrap", gap: 16 }}>
          <div>
            <button
              onClick={() => navigate("/admin/dashboard")}
              style={{ background: "none", border: "none", color: palette.muted, cursor: "pointer", fontSize: 14, marginBottom: 10, display: "flex", alignItems: "center", gap: 6, padding: 0 }}
            >
              ← Back to Dashboard
            </button>
            <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
              <div style={{
                width: 52, height: 52, borderRadius: 16,
                background: isActive ? "linear-gradient(135deg, #6366f1, #06b6d4)" : "linear-gradient(135deg, #374151, #1f2937)",
                display: "flex", alignItems: "center", justifyContent: "center", fontSize: 24
              }}>🏥</div>
              <div>
                <h1 style={{ margin: 0, fontSize: 28, fontWeight: 800, fontFamily: "'Syne', sans-serif", letterSpacing: -0.5 }}>
                  {clinic?.name}
                </h1>
                <div style={{ display: "flex", gap: 8, marginTop: 6, flexWrap: "wrap" }}>
                  <Pill color={isActive ? palette.accent4 : palette.accent5}>
                    {isActive ? "● ACTIVE" : "● SUSPENDED"}
                  </Pill>
                  {clinic?.isVerified && <Pill color={palette.accent2}>✓ VERIFIED</Pill>}
                  <Pill color={palette.accent3}>{clinic?.subscription?.tier?.replace("_", " ")}</Pill>
                </div>
              </div>
            </div>
          </div>

          {/* Actions */}
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <button
              onClick={() => setEditOpen(true)}
              style={{ background: "linear-gradient(135deg, #6366f1, #4f46e5)", border: "none", borderRadius: 12, padding: "10px 20px", color: "#fff", fontWeight: 700, cursor: "pointer", fontSize: 14 }}
            >
              ✏️ Edit Details
            </button>
            {isActive ? (
              <button
                onClick={() => handleAction("suspend")}
                disabled={!!actionLoading}
                style={{ background: "#3f1020", border: "1px solid #f43f5e", borderRadius: 12, padding: "10px 20px", color: "#fb7185", fontWeight: 700, cursor: "pointer", fontSize: 14, opacity: actionLoading === "suspend" ? 0.6 : 1 }}
              >
                {actionLoading === "suspend" ? "…" : "🚫 Suspend"}
              </button>
            ) : (
              <button
                onClick={() => handleAction("activate")}
                disabled={!!actionLoading}
                style={{ background: "#0c2a1c", border: "1px solid #10b981", borderRadius: 12, padding: "10px 20px", color: "#34d399", fontWeight: 700, cursor: "pointer", fontSize: 14, opacity: actionLoading === "activate" ? 0.6 : 1 }}
              >
                {actionLoading === "activate" ? "…" : "✅ Activate"}
              </button>
            )}
            <button
              onClick={() => handleAction("remove")}
              disabled={!!actionLoading}
              style={{ background: "#1a0a0a", border: "1px solid #991b1b", borderRadius: 12, padding: "10px 20px", color: "#f87171", fontWeight: 700, cursor: "pointer", fontSize: 14, opacity: actionLoading === "remove" ? 0.6 : 1 }}
            >
              {actionLoading === "remove" ? "…" : "🗑 Remove"}
            </button>
          </div>
        </div>

        {/* Patient Stats row */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 14, marginBottom: 24 }}>
          {[
            { label: "Registered Patients", value: patients?.totalRegisteredInClinic, icon: "👥", color: "#1e1040", accent: palette.accent1 },
            { label: "Patients Last Week", value: patients?.totalLastWeek, icon: "📅", color: "#052e16", accent: palette.accent4 },
            { label: "Patients Last Month", value: patients?.totalLastMonth, icon: "📆", color: "#1c1a08", accent: palette.accent3 },
            { label: "Total Doctors", value: doctors?.total, icon: "👨‍⚕️", color: "#0c1e3f", accent: palette.accent2 },
          ].map(({ label, value, icon, color, accent }) => (
            <div key={label} style={{ background: color, borderRadius: 16, padding: "18px 20px", border: `1px solid ${palette.border}` }}>
              <div style={{ fontSize: 22 }}>{icon}</div>
              <div style={{ fontSize: 28, fontWeight: 800, color: accent, marginTop: 8, fontFamily: "'Syne', sans-serif" }}>{value ?? "—"}</div>
              <div style={{ color: palette.muted, fontSize: 12, marginTop: 4 }}>{label}</div>
            </div>
          ))}
        </div>

        {/* 2-col layout */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20, marginBottom: 20 }}>

          {/* Clinic Info */}
          <SectionCard title="Clinic Info" icon="📋">
            <InfoRow label="Clinic ID" value={<span style={{ fontFamily: "monospace", fontSize: 12, color: palette.muted }}>{clinic?._id}</span>} />
            <InfoRow label="Slug" value={clinic?.slug} />
            <InfoRow label="Phone" value={clinic?.contact?.phone} />
            <InfoRow label="Email" value={clinic?.contact?.email} />
            <InfoRow label="Website" value={clinic?.contact?.website || "—"} />
            <InfoRow label="Address" value={[clinic?.address?.street, clinic?.address?.city, clinic?.address?.state, clinic?.address?.country].filter(Boolean).join(", ")} />
            <InfoRow label="Pincode" value={clinic?.address?.pincode} />
            <InfoRow label="Created" value={clinic?.createdAt ? new Date(clinic.createdAt).toLocaleString() : "—"} />
          </SectionCard>

          {/* Subscription Info */}
          <SectionCard title="Subscription" icon="💳">
            <InfoRow label="Tier" value={<Pill color={palette.accent1}>{clinic?.subscription?.tier?.replace("_", " ")}</Pill>} />
            <InfoRow label="Status" value={<Pill color={clinic?.subscription?.status === "ACTIVE" ? palette.accent4 : palette.accent5}>{clinic?.subscription?.status}</Pill>} />
            <InfoRow label="Start Date" value={clinic?.subscription?.startDate ? new Date(clinic.subscription.startDate).toLocaleDateString() : "—"} />
            <InfoRow label="Expiry Date" value={clinic?.subscription?.expiryDate ? new Date(clinic.subscription.expiryDate).toLocaleDateString() : "—"} />
            <InfoRow label="Max Doctors" value={clinic?.subscription?.limits?.maxDoctors} />
            <InfoRow label="Max Receptionists" value={clinic?.subscription?.limits?.maxReceptionists} />
            <InfoRow label="Max Tokens / Month" value={clinic?.subscription?.limits?.maxTokensPerMonth?.toLocaleString()} />
            <div style={{ marginTop: 16 }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                <span style={{ color: palette.muted, fontSize: 12 }}>Token Usage This Month</span>
                <span style={{ fontSize: 12, color: palette.accent3, fontWeight: 700 }}>
                  {clinic?.usage?.tokensThisMonth ?? 0} / {clinic?.subscription?.limits?.maxTokensPerMonth ?? "∞"}
                </span>
              </div>
              {clinic?.subscription?.limits?.maxTokensPerMonth > 0 && (
                <div style={{ height: 6, background: palette.border, borderRadius: 10, overflow: "hidden" }}>
                  <div style={{
                    height: "100%",
                    width: `${Math.min(((clinic?.usage?.tokensThisMonth || 0) / clinic.subscription.limits.maxTokensPerMonth) * 100, 100)}%`,
                    background: `linear-gradient(90deg, ${palette.accent4}, ${palette.accent3})`,
                    borderRadius: 10,
                    transition: "width 0.8s ease",
                  }} />
                </div>
              )}
            </div>
          </SectionCard>
        </div>

        {/* Owner Info */}
        <SectionCard title="Clinic Owner" icon="👤">
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 16 }}>
            {[
              { label: "Name", value: clinic?.owner?.username },
              { label: "Email", value: clinic?.owner?.email },
              { label: "Phone", value: clinic?.owner?.phone },
              { label: "Role", value: clinic?.owner?.role },
            ].map(({ label, value }) => (
              <div key={label} style={{ background: palette.surface, borderRadius: 12, padding: "14px 16px" }}>
                <div style={{ color: palette.muted, fontSize: 11, fontWeight: 700, letterSpacing: 0.5, textTransform: "uppercase", marginBottom: 4 }}>{label}</div>
                <div style={{ fontSize: 14, fontWeight: 500 }}>{value || "—"}</div>
              </div>
            ))}
          </div>
        </SectionCard>

        {/* Patient Trend */}
        <SectionCard title="Patient Trend" icon="📈">
          <Sparkline data={patients?.graph || {}} color={`linear-gradient(to top, ${palette.accent1}, ${palette.accent2})`} />
        </SectionCard>

        {/* Doctors List */}
        <SectionCard title="Doctors & Staff" icon="👨‍⚕️" action={
          <span style={{ color: palette.muted, fontSize: 13 }}>{doctors?.total ?? 0} total</span>
        }>
          {doctors?.items?.length === 0 ? (
            <div style={{ color: palette.muted, fontSize: 14, padding: "16px 0" }}>No doctors registered yet.</div>
          ) : (
            <div style={{ display: "grid", gap: 10 }}>
              {doctors?.items?.map((doc) => (
                <div
                  key={doc._id}
                  style={{
                    background: palette.surface,
                    borderRadius: 14,
                    padding: "14px 18px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    flexWrap: "wrap",
                    gap: 10,
                    border: `1px solid ${palette.border}`,
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                    <div style={{
                      width: 40, height: 40, borderRadius: 12,
                      background: `linear-gradient(135deg, ${palette.accent1}33, ${palette.accent2}33)`,
                      display: "flex", alignItems: "center", justifyContent: "center",
                      fontSize: 16, flexShrink: 0,
                    }}>
                      {doc.isClinicOwner ? "👑" : "👨‍⚕️"}
                    </div>
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 14 }}>{doc.username}</div>
                      <div style={{ color: palette.muted, fontSize: 12 }}>{doc.email}</div>
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                    {doc.specialty && <Pill color={palette.accent2}>{doc.specialty}</Pill>}
                    {doc.isClinicOwner && <Pill color={palette.accent3}>Owner</Pill>}
                    <Pill color={doc.status === "active" ? palette.accent4 : palette.muted}>
                      {doc.status || "active"}
                    </Pill>
                    <div style={{ textAlign: "right" }}>
                      <div style={{ fontSize: 12, color: palette.muted }}>Avg. consult</div>
                      <div style={{ fontSize: 13, fontWeight: 700, color: palette.accent2 }}>{doc.averageConsultationMinutes ?? "—"} min</div>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <div style={{ fontSize: 12, color: palette.muted }}>Total</div>
                      <div style={{ fontSize: 13, fontWeight: 700 }}>{doc.totalConsultations ?? 0}</div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </SectionCard>
      </div>

      {editOpen && (
        <EditModal clinic={clinic} onClose={() => setEditOpen(false)} onSaved={fetchData} />
      )}

      <style>{`@keyframes fadeIn { from { opacity: 0; transform: translateY(-8px); } to { opacity: 1; transform: translateY(0); } }`}</style>
    </div>
  );
}