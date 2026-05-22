import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import axiosInstance from "../../utils/axios";
import { useMetricsSocket } from "../../hooks/useMetricsSocket";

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

const tierColor = {
  FREE_TRIAL: { bg: "#1e293b", text: "#94a3b8", dot: "#64748b" },
  BASIC: { bg: "#0c2a1c", text: "#34d399", dot: "#10b981" },
  PRO: { bg: "#1e1040", text: "#a78bfa", dot: "#8b5cf6" },
};

function StatCard({ label, value, sub, icon, gradient, delay = 0 }) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setVisible(true), delay);
    return () => clearTimeout(t);
  }, [delay]);
  return (
    <div
      style={{
        background: gradient,
        borderRadius: 20,
        padding: "28px 24px",
        position: "relative",
        overflow: "hidden",
        opacity: visible ? 1 : 0,
        transform: visible ? "translateY(0)" : "translateY(20px)",
        transition: "all 0.5s cubic-bezier(0.34,1.56,0.64,1)",
        cursor: "default",
        boxShadow: "0 4px 24px rgba(0,0,0,0.4)",
      }}
    >
      <div
        style={{
          position: "absolute",
          top: -20,
          right: -20,
          width: 100,
          height: 100,
          borderRadius: "50%",
          background: "rgba(255,255,255,0.06)",
        }}
      />
      <div
        style={{
          position: "absolute",
          bottom: -30,
          left: -10,
          width: 80,
          height: 80,
          borderRadius: "50%",
          background: "rgba(255,255,255,0.04)",
        }}
      />
      <div style={{ fontSize: 28, marginBottom: 12 }}>{icon}</div>
      <div
        style={{
          fontSize: 36,
          fontWeight: 800,
          color: "#fff",
          letterSpacing: -1,
          fontFamily: "'Clash Display', 'Syne', sans-serif",
        }}
      >
        {value ?? "—"}
      </div>
      <div style={{ color: "rgba(255,255,255,0.75)", fontSize: 14, marginTop: 4, fontWeight: 500 }}>
        {label}
      </div>
      {sub && (
        <div style={{ color: "rgba(255,255,255,0.5)", fontSize: 12, marginTop: 6 }}>{sub}</div>
      )}
    </div>
  );
}

function MiniBarChart({ data = [], color }) {
  if (!data.length) return <div style={{ color: palette.muted, fontSize: 13, padding: "20px 0" }}>No data</div>;
  const max = Math.max(...data.map((d) => d.registeredCount || d.patients || 0), 1);
  return (
    <div style={{ display: "flex", alignItems: "flex-end", gap: 4, height: 60, padding: "8px 0" }}>
      {data.slice(-30).map((d, i) => {
        const val = d.registeredCount || d.patients || 0;
        const h = Math.max((val / max) * 52, val > 0 ? 4 : 1);
        return (
          <div
            key={i}
            title={`${d.date}: ${val}`}
            style={{
              flex: 1,
              height: h,
              background: val > 0 ? color : "rgba(255,255,255,0.06)",
              borderRadius: 3,
              transition: "height 0.6s ease",
              alignSelf: "flex-end",
              minWidth: 4,
              cursor: "default",
            }}
          />
        );
      })}
    </div>
  );
}

function StatusBadge({ isActive, isVerified }) {
  if (!isActive)
    return (
      <span style={{ background: "#3f1020", color: "#fb7185", padding: "3px 10px", borderRadius: 20, fontSize: 11, fontWeight: 700 }}>
        SUSPENDED
      </span>
    );
  if (isVerified)
    return (
      <span style={{ background: "#0c2a1c", color: "#34d399", padding: "3px 10px", borderRadius: 20, fontSize: 11, fontWeight: 700 }}>
        VERIFIED
      </span>
    );
  return (
    <span style={{ background: "#1c1a08", color: "#fbbf24", padding: "3px 10px", borderRadius: 20, fontSize: 11, fontWeight: 700 }}>
      UNVERIFIED
    </span>
  );
}

function TierBadge({ tier }) {
  const c = tierColor[tier] || tierColor.FREE_TRIAL;
  return (
    <span
      style={{
        background: c.bg,
        color: c.text,
        padding: "3px 10px",
        borderRadius: 20,
        fontSize: 11,
        fontWeight: 700,
        display: "inline-flex",
        alignItems: "center",
        gap: 5,
      }}
    >
      <span style={{ width: 6, height: 6, borderRadius: "50%", background: c.dot, display: "inline-block" }} />
      {tier?.replace("_", " ")}
    </span>
  );
}

function Pagination({ page, totalPages, onPage }) {
  if (totalPages <= 1) return null;
  return (
    <div style={{ display: "flex", gap: 6, justifyContent: "center", marginTop: 24 }}>
      {[...Array(Math.min(totalPages, 10))].map((_, i) => (
        <button
          key={i}
          onClick={() => onPage(i + 1)}
          style={{
            width: 34,
            height: 34,
            borderRadius: 10,
            border: "none",
            background: page === i + 1 ? palette.accent1 : palette.card,
            color: page === i + 1 ? "#fff" : palette.subtle,
            fontWeight: 700,
            cursor: "pointer",
            fontSize: 13,
            transition: "all 0.2s",
          }}
        >
          {i + 1}
        </button>
      ))}
    </div>
  );
}

export const AdminDashboardPage = () => {
  const navigate = useNavigate();
  const { logout, user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [filterTier, setFilterTier] = useState("ALL");
  const [filterStatus, setFilterStatus] = useState("ALL");

  // Real-time metrics updates via Socket.io
  useMetricsSocket((metricsData) => {
    setData((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        summary: { ...prev.summary, ...metricsData },
      };
    });
  });

  const fetchData = useCallback(async (p = 1) => {
    setLoading(true);
    try {
      const res = await axiosInstance.get(`${API}/dashboard/overview`, {
        params: { page: p, limit: 20 },
      });
      setData(res.data.data);
    } catch (e) {
      setError(e.response?.data?.message || "Failed to load dashboard");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchData(page); }, [page, fetchData]);

  const clinics = data?.clinicsList?.items || [];
  const filtered = clinics
    .filter((c) => {
      const q = search.toLowerCase();
      return !q || c.name?.toLowerCase().includes(q) || c.contact?.email?.toLowerCase().includes(q);
    })
    .filter((c) => filterTier === "ALL" || c.subscription?.tier === filterTier)
    .filter((c) => {
      if (filterStatus === "ALL") return true;
      if (filterStatus === "ACTIVE") return c.isActive;
      if (filterStatus === "SUSPENDED") return !c.isActive;
      return true;
    });

  const summary = data?.summary || {};
  const tierData = summary.activeClinicsBySubscriptionTier || {};
  const timeline = data?.registeredClinicsTimeline || [];

  if (loading && !data) {
    return (
      <div style={{ minHeight: "100vh", background: palette.bg, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div style={{ textAlign: "center" }}>
          <div style={{ width: 48, height: 48, borderRadius: "50%", border: `3px solid ${palette.accent1}`, borderTopColor: "transparent", animation: "spin 0.8s linear infinite", margin: "0 auto 16px" }} />
          <div style={{ color: palette.muted, fontFamily: "monospace" }}>Loading overview…</div>
        </div>
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  return (
    <div style={{ minHeight: "100vh", background: palette.bg, color: palette.text, fontFamily: "'DM Sans', sans-serif" }}>
      <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;700&family=Syne:wght@700;800&display=swap" rel="stylesheet" />

      {/* Ambient background blobs */}
      <div style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, pointerEvents: "none", overflow: "hidden", zIndex: 0 }}>
        <div style={{ position: "absolute", top: -200, left: -200, width: 600, height: 600, borderRadius: "50%", background: "radial-gradient(circle, rgba(99,102,241,0.12) 0%, transparent 70%)" }} />
        <div style={{ position: "absolute", bottom: -100, right: -100, width: 500, height: 500, borderRadius: "50%", background: "radial-gradient(circle, rgba(6,182,212,0.08) 0%, transparent 70%)" }} />
      </div>

      <div style={{ position: "relative", zIndex: 1, maxWidth: 1300, margin: "0 auto", padding: "40px 24px" }}>

        {/* Header */}
        <div style={{ marginBottom: 40 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16, marginBottom: 8 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
              <div style={{
                width: 44, height: 44, borderRadius: 14, background: "linear-gradient(135deg, #6366f1, #06b6d4)",
                display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20
              }}>🏥</div>
              <div>
                <div style={{ fontSize: 28, fontWeight: 800, fontFamily: "'Syne', sans-serif", letterSpacing: -0.5 }}>
                  Admin Dashboard
                </div>
                <div style={{ color: palette.muted, fontSize: 14 }}>Platform-wide overview & clinic management</div>
              </div>
            </div>

            {/* Controls (Logout) */}
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <div style={{ textAlign: "right", color: palette.subtle, fontSize: 13 }}>
                <div style={{ fontWeight: 700, color: palette.text }}>{user?.username || 'Admin'}</div>
                <div style={{ color: palette.muted, fontSize: 12 }}>{user?.role || 'ADMIN'}</div>
              </div>
              <button
                onClick={async () => {
                  try {
                    await logout();
                  } catch (e) {
                    console.error('Admin logout error', e);
                  } finally {
                    localStorage.removeItem('token');
                    localStorage.removeItem('user');
                    navigate('/login', { replace: true });
                  }
                }}
                style={{
                  background: 'transparent', border: `1px solid ${palette.border}`, color: palette.accent5,
                  padding: '8px 12px', borderRadius: 10, cursor: 'pointer', fontWeight: 700
                }}
              >
                Logout
              </button>
            </div>
          </div>
        </div>

        {error && (
          <div style={{ background: "#3f1020", border: "1px solid #f43f5e", borderRadius: 12, padding: "14px 18px", color: "#fb7185", marginBottom: 24, fontSize: 14 }}>
            ⚠ {error}
          </div>
        )}

        {/* Stat Cards */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 16, marginBottom: 40 }}>
          <StatCard
            label="Total Clinics"
            value={summary.totalClinics}
            icon="🏥"
            gradient="linear-gradient(135deg, #1e1b4b 0%, #312e81 100%)"
            delay={0}
          />
          <StatCard
            label="Free Trial"
            value={tierData.FREE_TRIAL ?? 0}
            sub="Active subscriptions"
            icon="🆓"
            gradient="linear-gradient(135deg, #1e293b 0%, #334155 100%)"
            delay={80}
          />
          <StatCard
            label="Basic Plan"
            value={tierData.BASIC ?? 0}
            sub="Active subscriptions"
            icon="⚡"
            gradient="linear-gradient(135deg, #052e16 0%, #065f46 100%)"
            delay={160}
          />
          <StatCard
            label="Pro Plan"
            value={tierData.PRO ?? 0}
            sub="Active subscriptions"
            icon="🚀"
            gradient="linear-gradient(135deg, #1e0f3f 0%, #4c1d95 100%)"
            delay={240}
          />
        </div>

        {/* Timeline chart */}
        {timeline.length > 0 && (
          <div style={{ background: palette.card, border: `1px solid ${palette.border}`, borderRadius: 20, padding: "24px 28px", marginBottom: 32 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
              <div>
                <div style={{ fontWeight: 700, fontSize: 16, fontFamily: "'Syne', sans-serif" }}>Clinic Registration Timeline</div>
                <div style={{ color: palette.muted, fontSize: 13, marginTop: 2 }}>Cumulative growth over time</div>
              </div>
              <div style={{ color: palette.accent2, fontSize: 13, fontWeight: 600 }}>
                Total: {timeline[timeline.length - 1]?.cumulativeCount ?? 0}
              </div>
            </div>
            <MiniBarChart data={timeline} color={`linear-gradient(to top, ${palette.accent1}, ${palette.accent2})`} />
            <div style={{ display: "flex", justifyContent: "space-between", color: palette.muted, fontSize: 11, marginTop: 6 }}>
              <span>{timeline[0]?.date}</span>
              <span>{timeline[timeline.length - 1]?.date}</span>
            </div>
          </div>
        )}

        {/* Clinic List */}
        <div style={{ background: palette.card, border: `1px solid ${palette.border}`, borderRadius: 20, overflow: "hidden" }}>
          {/* Table header */}
          <div style={{ padding: "20px 24px", borderBottom: `1px solid ${palette.border}` }}>
            <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center", justifyContent: "space-between" }}>
              <div style={{ fontWeight: 700, fontSize: 17, fontFamily: "'Syne', sans-serif" }}>
                All Clinics
                <span style={{ marginLeft: 10, background: palette.border, color: palette.subtle, padding: "2px 10px", borderRadius: 20, fontSize: 12, fontWeight: 600 }}>
                  {data?.clinicsList?.total ?? 0}
                </span>
              </div>
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                <input
                  placeholder="Search clinic or email…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  style={{
                    background: palette.surface, border: `1px solid ${palette.border}`, borderRadius: 10,
                    padding: "8px 14px", color: palette.text, fontSize: 13, outline: "none", width: 220,
                  }}
                />
                <select
                  value={filterTier}
                  onChange={(e) => setFilterTier(e.target.value)}
                  style={{ background: palette.surface, border: `1px solid ${palette.border}`, borderRadius: 10, padding: "8px 12px", color: palette.text, fontSize: 13, cursor: "pointer" }}
                >
                  <option value="ALL">All Tiers</option>
                  <option value="FREE_TRIAL">Free Trial</option>
                  <option value="BASIC">Basic</option>
                  <option value="PRO">Pro</option>
                </select>
                <select
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value)}
                  style={{ background: palette.surface, border: `1px solid ${palette.border}`, borderRadius: 10, padding: "8px 12px", color: palette.text, fontSize: 13, cursor: "pointer" }}
                >
                  <option value="ALL">All Status</option>
                  <option value="ACTIVE">Active</option>
                  <option value="SUSPENDED">Suspended</option>
                </select>
              </div>
            </div>
          </div>

          {/* Table */}
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr style={{ background: palette.surface }}>
                  {["Clinic", "Owner", "Tier", "Status", "Tokens Used", "Joined", "Actions"].map((h) => (
                    <th key={h} style={{ padding: "12px 16px", textAlign: "left", fontSize: 11, fontWeight: 700, color: palette.muted, letterSpacing: 0.8, textTransform: "uppercase" }}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={7} style={{ padding: "48px 0", textAlign: "center", color: palette.muted }}>
                      No clinics found
                    </td>
                  </tr>
                ) : (
                  filtered.map((clinic, i) => (
                    <tr
                      key={clinic._id}
                      style={{
                        borderTop: `1px solid ${palette.border}`,
                        transition: "background 0.15s",
                        cursor: "pointer",
                      }}
                      onMouseEnter={(e) => (e.currentTarget.style.background = "rgba(99,102,241,0.05)")}
                      onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
                      onClick={() => navigate(`/admin/clinics/${clinic._id}`)}
                    >
                      <td style={{ padding: "14px 16px" }}>
                        <div style={{ fontWeight: 600, fontSize: 14 }}>{clinic.name}</div>
                        <div style={{ color: palette.muted, fontSize: 12, marginTop: 2 }}>{clinic.contact?.email}</div>
                      </td>
                      <td style={{ padding: "14px 16px" }}>
                        <div style={{ fontSize: 13 }}>{clinic.owner?.username || "—"}</div>
                        <div style={{ color: palette.muted, fontSize: 12 }}>{clinic.owner?.email}</div>
                      </td>
                      <td style={{ padding: "14px 16px" }}>
                        <TierBadge tier={clinic.subscription?.tier} />
                      </td>
                      <td style={{ padding: "14px 16px" }}>
                        <StatusBadge isActive={clinic.isActive} isVerified={clinic.isVerified} />
                      </td>
                      <td style={{ padding: "14px 16px" }}>
                        <div style={{ fontSize: 13 }}>
                          <span style={{ color: palette.accent3, fontWeight: 700 }}>{clinic.usage?.tokensThisMonth ?? 0}</span>
                          <span style={{ color: palette.muted }}> / {clinic.subscription?.limits?.maxTokensPerMonth ?? "∞"}</span>
                        </div>
                      </td>
                      <td style={{ padding: "14px 16px", color: palette.subtle, fontSize: 12 }}>
                        {clinic.createdAt ? new Date(clinic.createdAt).toLocaleDateString() : "—"}
                      </td>
                      <td style={{ padding: "14px 16px" }}>
                        <button
                          onClick={(e) => { e.stopPropagation(); navigate(`/admin/clinics/${clinic._id}`); }}
                          style={{
                            background: "linear-gradient(135deg, #6366f1, #06b6d4)",
                            border: "none", borderRadius: 8, padding: "6px 14px",
                            color: "#fff", fontSize: 12, fontWeight: 700, cursor: "pointer",
                          }}
                        >
                          View Details
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div style={{ padding: "16px 24px", borderTop: `1px solid ${palette.border}` }}>
            <Pagination page={page} totalPages={data?.clinicsList?.totalPages ?? 1} onPage={(p) => { setPage(p); fetchData(p); }} />
          </div>
        </div>
      </div>
    </div>
  );
}