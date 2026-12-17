import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, Navigate, Route, Routes, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  CloudUpload,
  Expand,
  Eye,
  EyeOff,
  Flame,
  GitBranch,
  GripVertical,
  Layers,
  LayoutGrid,
  Loader2,
  Lock,
  LogOut,
  Mail,
  Map as MapIcon,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  TrendingUp,
  User,
  X,
  Zap,
} from "lucide-react";
import { api, tok } from "./api";
import { Field, ICONS, Modal, Sortable, SortableList, STATUS, useOverlayParam, useToast } from "./ui.jsx";
import Workspace from "./Workspace.jsx";

const Guard = ({ children }) => (tok.get() ? children : <Navigate to="/login" replace />);

function BrandMark({ size = 34 }) {
  return (
    <span
      style={{ width: size, height: size }}
      className="relative grid shrink-0 place-items-center rounded-xl border border-cyan-400/35 bg-gradient-to-br from-cyan-400/20 via-sky-500/15 to-violet-500/25 shadow-[0_0_24px_-4px_rgba(56,189,248,0.55)]"
    >
      <svg viewBox="0 0 24 24" className="h-[58%] w-[58%]" fill="none">
        <path
          d="M4 7.5L8.2 17.5L12 9.5L15.8 17.5L20 7.5"
          stroke="url(#wlBrandGrad)"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="12" cy="5" r="1.8" fill="#34D399" />
        <defs>
          <linearGradient id="wlBrandGrad" x1="4" y1="7" x2="20" y2="18" gradientUnits="userSpaceOnUse">
            <stop stopColor="#22D3EE" />
            <stop offset="0.55" stopColor="#A78BFA" />
            <stop offset="1" stopColor="#34D399" />
          </linearGradient>
        </defs>
      </svg>
    </span>
  );
}

function timeAgo(iso) {
  if (!iso) return "";
  const diff = Math.max(0, Date.now() - new Date(iso).getTime());
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

function getRank(xp) {
  if (xp >= 2000) return { title: "Architect", next: 3000, color: "#F472B6" };
  if (xp >= 1000) return { title: "Specialist", next: 2000, color: "#A78BFA" };
  if (xp >= 400) return { title: "Builder", next: 1000, color: "#38BDF8" };
  return { title: "Apprentice", next: 400, color: "#34D399" };
}

/* ==================== LOGIN / REGISTER ==================== */
function Auth() {
  const nav = useNavigate();
  const [mode, setMode] = useState("login");
  const [f, setF] = useState({ username: "", password: "", email: "" });
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    setErr("");
    setBusy(true);
    try {
      if (mode === "register") await api.post("/auth/register/", f);
      const t = await api.post("/auth/login/", { username: f.username, password: f.password });
      tok.set(t.access, t.refresh);
      nav("/");
    } catch (x) {
      setErr(x.message);
    } finally {
      setBusy(false);
    }
  };

  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  return (
    <div className="studio-bg relative flex min-h-screen items-center justify-center p-4 sm:p-8">
      <div className="studio-grid" />
      <div className="hero-orb -left-24 top-12 h-80 w-80 bg-cyan-500/30" />
      <div className="hero-orb -right-24 bottom-12 h-96 w-96 bg-violet-500/30" style={{ animationDelay: "-6s" }} />

      <div className="relative z-10 grid w-full max-w-5xl items-center gap-8 lg:grid-cols-12">
        {/* Left Studio Showcase */}
        <div className="rise hidden space-y-6 lg:col-span-7 lg:block">
          <div className="inline-flex items-center gap-2.5 rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-1.5 text-xs font-medium text-cyan-200">
            <span className="beacon-dot h-2 w-2 rounded-full bg-emerald-400 text-emerald-400 shadow-[0_0_8px_#34D399]" />
            <span>WeLearn Studio · Hybrid Learning Workspace</span>
          </div>

          <div>
            <h1 className="text-4xl font-extrabold leading-[1.08] tracking-tight text-white xl:text-5xl">
              Map what you learn.{" "}
              <span className="shine-text block">Master how it connects.</span>
            </h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-400">
              Build interactive hybrid roadmaps that mix trees, timelines, radial hubs, and rich Markdown notes—synced cleanly across laptop and phone.
            </p>
          </div>

          {/* Decorative Live-Style Mini Node Graph Preview */}
          <div className="float-slow relative overflow-hidden rounded-2xl border border-white/10 bg-[#0B0F1A]/90 p-5 shadow-2xl">
            <div className="mb-3 flex items-center justify-between text-[11px] font-mono text-slate-400">
              <span className="flex items-center gap-1.5 text-cyan-300">
                <Sparkles size={12} /> PYTHON HYBRID MAP
              </span>
              <span>3/4 Mastered · 75%</span>
            </div>
            <svg viewBox="0 0 460 138" className="w-full" fill="none">
              <defs>
                <linearGradient id="authG1" x1="110" y1="68" x2="215" y2="28" gradientUnits="userSpaceOnUse">
                  <stop stopColor="#38BDF8" />
                  <stop offset="1" stopColor="#34D399" />
                </linearGradient>
                <linearGradient id="authG2" x1="110" y1="68" x2="215" y2="108" gradientUnits="userSpaceOnUse">
                  <stop stopColor="#38BDF8" />
                  <stop offset="1" stopColor="#A78BFA" />
                </linearGradient>
                <linearGradient id="authG3" x1="322" y1="28" x2="368" y2="68" gradientUnits="userSpaceOnUse">
                  <stop stopColor="#34D399" />
                  <stop offset="1" stopColor="#38BDF8" />
                </linearGradient>
              </defs>
              {/* Animated Luminous Cables */}
              <path d="M116 68 C 165 68, 165 28, 214 28" stroke="url(#authG1)" strokeWidth="6" opacity="0.2" strokeLinecap="round" />
              <path className="edge-flow-anim" d="M116 68 C 165 68, 165 28, 214 28" stroke="url(#authG1)" strokeWidth="2.3" strokeLinecap="round" />
              <circle r="3.2" fill="#34D399" opacity="0.92"><animateMotion dur="2.2s" repeatCount="indefinite" path="M116 68 C 165 68, 165 28, 214 28" /></circle>
              <circle r="1.3" fill="#FFFFFF"><animateMotion dur="2.2s" repeatCount="indefinite" path="M116 68 C 165 68, 165 28, 214 28" /></circle>

              <path d="M116 68 C 165 68, 165 108, 214 108" stroke="url(#authG2)" strokeWidth="6" opacity="0.2" strokeLinecap="round" />
              <path className="edge-flow-anim" d="M116 68 C 165 68, 165 108, 214 108" stroke="url(#authG2)" strokeWidth="2.3" strokeLinecap="round" />
              <circle r="3.2" fill="#A78BFA" opacity="0.92"><animateMotion dur="2.6s" repeatCount="indefinite" path="M116 68 C 165 68, 165 108, 214 108" /></circle>

              <path d="M322 28 C 348 28, 348 68, 368 68" stroke="url(#authG3)" strokeWidth="5" opacity="0.2" strokeLinecap="round" />
              <path className="edge-flow-anim" d="M322 28 C 348 28, 348 68, 368 68" stroke="url(#authG3)" strokeWidth="2.1" strokeLinecap="round" />
              <circle r="2.8" fill="#38BDF8" opacity="0.95"><animateMotion dur="1.9s" repeatCount="indefinite" path="M322 28 C 348 28, 348 68, 368 68" /></circle>

              <path className="edge-flow-anim" d="M322 108 C 348 108, 348 68, 368 68" stroke="url(#authG2)" strokeWidth="2.1" strokeLinecap="round" />

              {/* Nodes */}
              <rect x="8" y="46" width="108" height="44" rx="11" fill="#121826" stroke="#38BDF8" strokeWidth="1.5" />
              <text x="24" y="65" fill="#EDF1FA" fontSize="12" fontWeight="700">Python</text>
              <text x="24" y="80" fill="#38BDF8" fontSize="9.5" fontFamily="monospace">HUB · ACTIVE</text>

              <rect x="214" y="8" width="108" height="40" rx="10" fill="#121826" stroke="#34D399" strokeWidth="1.3" />
              <text x="228" y="25" fill="#EDF1FA" fontSize="11.5" fontWeight="600">Data Types</text>
              <text x="228" y="39" fill="#34D399" fontSize="9" fontFamily="monospace">COMPLETED</text>

              <rect x="214" y="88" width="108" height="40" rx="10" fill="#121826" stroke="#A78BFA" strokeWidth="1.3" />
              <text x="228" y="105" fill="#EDF1FA" fontSize="11.5" fontWeight="600">Asyncio</text>
              <text x="228" y="119" fill="#A78BFA" fontSize="9" fontFamily="monospace">TO LEARN</text>

              <rect x="368" y="48" width="84" height="40" rx="10" fill="#121826" stroke="#38BDF8" strokeWidth="1.3" />
              <text x="380" y="65" fill="#EDF1FA" fontSize="11" fontWeight="600">FastAPI</text>
              <text x="380" y="79" fill="#38BDF8" fontSize="8.5" fontFamily="monospace">2 PARENTS</text>
            </svg>
          </div>

          <div className="grid grid-cols-3 gap-3">
            {[
              [GitBranch, "Hybrid Canvases", "Trees, timelines & radial hubs on one map."],
              [Layers, "Markdown Studio", "Code blocks, auto-save & linked resources."],
              [ShieldCheck, "GitHub Sync", "SQLite backups you fully own & control."],
            ].map(([Icon, heading, desc]) => (
              <div key={heading} className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3">
                <Icon size={16} className="mb-1.5 text-cyan-400" />
                <div className="text-xs font-bold text-slate-100">{heading}</div>
                <p className="mt-0.5 text-[11px] leading-snug text-slate-400">{desc}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Right Glass Auth Form */}
        <div className="rise mx-auto w-full max-w-md lg:col-span-5" style={{ animationDelay: "90ms" }}>
          <form onSubmit={submit} className="panel relative overflow-hidden p-6 sm:p-7">
            <div className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-cyan-400 via-violet-400 to-emerald-400" />

            <div className="mb-5 flex items-center gap-3">
              <BrandMark size={40} />
              <div>
                <h2 className="text-2xl font-extrabold tracking-tight">
                  <span className="shine-text">We</span>Learn
                </h2>
                <p className="text-xs text-[var(--mute)]">
                  {mode === "login" ? "Sign in to your study studio" : "Create your personal studio"}
                </p>
              </div>
            </div>

            {/* Segmented Mode Switcher */}
            <div className="mb-5 grid grid-cols-2 gap-1 rounded-xl border border-white/[0.08] bg-[#080B12] p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => { setMode("login"); setErr(""); }}
                className={`rounded-lg py-2 transition ${
                  mode === "login"
                    ? "bg-white/10 text-white shadow-sm"
                    : "text-[var(--mute)] hover:text-white"
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => { setMode("register"); setErr(""); }}
                className={`rounded-lg py-2 transition ${
                  mode === "register"
                    ? "bg-white/10 text-white shadow-sm"
                    : "text-[var(--mute)] hover:text-white"
                }`}
              >
                Create Account
              </button>
            </div>

            <Field label="Username">
              <div className="relative">
                <User size={15} className="pointer-events-none absolute left-3 top-3.5 text-[var(--mute)]" />
                <input
                  className="input !pl-9"
                  placeholder="Enter your username"
                  value={f.username}
                  onChange={set("username")}
                  autoFocus
                  required
                />
              </div>
            </Field>

            {mode === "register" && (
              <Field label="Email (optional)">
                <div className="relative">
                  <Mail size={15} className="pointer-events-none absolute left-3 top-3.5 text-[var(--mute)]" />
                  <input
                    className="input !pl-9"
                    type="email"
                    placeholder="you@example.com"
                    value={f.email}
                    onChange={set("email")}
                  />
                </div>
              </Field>
            )}

            <Field label="Password">
              <div className="relative">
                <Lock size={15} className="pointer-events-none absolute left-3 top-3.5 text-[var(--mute)]" />
                <input
                  className="input !pl-9 !pr-10"
                  type={showPw ? "text" : "password"}
                  minLength={8}
                  placeholder="Minimum 8 characters"
                  value={f.password}
                  onChange={set("password")}
                  required
                />
                <button
                  type="button"
                  aria-label={showPw ? "Hide password" : "Show password"}
                  onClick={() => setShowPw((v) => !v)}
                  className="absolute right-2.5 top-2.5 rounded-md p-1 text-[var(--mute)] hover:bg-white/10 hover:text-white"
                >
                  {showPw ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </Field>

            {err && (
              <div className="mb-4 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
                {err}
              </div>
            )}

            <button
              disabled={busy}
              className="btn btn-primary mt-1 flex w-full items-center justify-center gap-2 !py-2.5 text-sm"
            >
              {busy ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  <span>{mode === "login" ? "Signing in…" : "Creating account…"}</span>
                </>
              ) : (
                <>
                  <span>{mode === "login" ? "Sign in to Studio" : "Launch My Studio"}</span>
                  <ArrowRight size={15} />
                </>
              )}
            </button>

            <p className="mt-4 text-center font-mono text-[10px] text-[var(--mute)]">
              JWT-authenticated · Private SQLite + GitHub Backup
            </p>
          </form>
        </div>
      </div>
    </div>
  );
}

/* ==================== WELCOME BACK LAUNCHPAD ==================== */
function Welcome() {
  const nav = useNavigate();
  const [techs, setTechs] = useState([]);
  const [me, setMe] = useState(null);

  useEffect(() => {
    api.get("/technologies/").then(setTechs).catch(() => {});
    api.get("/auth/me/").then(setMe).catch(() => {});
  }, []);

  const sum = (k) => techs.reduce((n, t) => n + (t.counts?.[k] || 0), 0);
  const learned = sum("ALREADY_LEARNED");
  const mastery = sum("TO_MASTER");
  const toLearn = sum("TO_LEARN");
  const totalTopics = learned + mastery + toLearn;
  const overallPct = totalTopics ? Math.round((learned / totalTopics) * 100) : 0;
  const xp = learned * 50 + mastery * 20;
  const rank = getRank(xp);

  const stats = [
    { label: "Active Roadmaps", value: techs.length, color: "#38BDF8", Icon: Layers, sub: "Tracked domains" },
    { label: "Topics Mastered", value: learned, color: "#34D399", Icon: CheckCircle2, sub: `${overallPct}% overall mastery` },
    { label: "In Mastery", value: mastery, color: "#A78BFA", Icon: Flame, sub: `${xp} XP · ${rank.title}` },
  ];

  return (
    <div className="studio-bg relative flex min-h-screen flex-col">
      <div className="studio-grid" />
      <div className="hero-orb left-1/4 top-10 h-96 w-96 bg-cyan-500/25" />
      <div className="hero-orb bottom-8 right-1/4 h-96 w-96 bg-violet-500/25" style={{ animationDelay: "-8s" }} />
      <div className="hero-orb left-1/2 top-1/2 h-72 w-72 -translate-x-1/2 bg-emerald-500/15" style={{ animationDelay: "-4s" }} />

      {/* Top Bar */}
      <header className="relative z-10 flex items-center justify-between px-5 py-4 sm:px-8">
        <Link to="/dashboard" className="flex items-center gap-2.5 text-lg font-extrabold">
          <BrandMark size={34} />
          <span><span className="shine-text">We</span>Learn</span>
        </Link>
        <div className="flex items-center gap-2.5">
          {me && (
            <span className="hidden items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-xs text-slate-300 backdrop-blur sm:inline-flex">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              {me.username}
            </span>
          )}
          <button
            type="button"
            onClick={() => { tok.clear(); nav("/login"); }}
            className="btn !min-h-[34px] flex items-center gap-1.5 !px-3 text-xs text-[var(--mute)] hover:text-white"
          >
            <LogOut size={14} /> Sign out
          </button>
        </div>
      </header>

      {/* Center Hero */}
      <main className="relative z-10 mx-auto flex w-full max-w-4xl flex-1 flex-col items-center justify-center px-5 pb-12 pt-4 text-center">
        <div className="rise mb-4 inline-flex items-center gap-2 rounded-full border border-cyan-400/30 bg-cyan-500/10 px-3.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-widest text-cyan-300 backdrop-blur">
          <Sparkles size={12} /> Personal Learning Studio · v2.4
        </div>

        <h1 className="rise text-4xl font-extrabold tracking-tight text-white sm:text-6xl" style={{ animationDelay: "50ms" }}>
          Welcome back{me ? ", " : ""}
          {me ? <span className="shine-text">{me.username}</span> : <span className="shine-text">builder</span>}.
        </h1>

        <p className="rise mt-3 max-w-xl text-sm leading-relaxed text-slate-400 sm:text-base" style={{ animationDelay: "100ms" }}>
          {totalTopics > 0
            ? `You have mastered ${learned} of ${totalTopics} topics across ${techs.length} roadmaps. Pick up right where you left off.`
            : "Create your first technology roadmap, map concepts visually, and build your permanent knowledge base."}
        </p>

        {/* Overall Mastery Progress Bar */}
        {totalTopics > 0 && (
          <div className="rise mt-5 w-full max-w-md" style={{ animationDelay: "130ms" }}>
            <div className="mb-1.5 flex items-center justify-between font-mono text-[11px] text-slate-400">
              <span>STUDIO MASTERY</span>
              <span className="text-emerald-300">{overallPct}% Complete</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full border border-white/10 bg-[#0D121F]">
              <div
                className="bar-shimmer h-full rounded-full bg-gradient-to-r from-cyan-400 via-sky-400 to-emerald-400 transition-all duration-700"
                style={{ width: `${overallPct}%` }}
              />
            </div>
          </div>
        )}

        {/* 3 Elevated Glass Stat Cards */}
        <div className="mt-8 grid w-full max-w-3xl grid-cols-1 gap-4 sm:grid-cols-3">
          {stats.map(({ label, value, color, Icon, sub }, i) => (
            <div
              key={label}
              className="neon-card rise p-5 text-left"
              style={{ "--c": color, animationDelay: `${160 + i * 75}ms` }}
            >
              <div className="mb-3 flex items-center justify-between">
                <span
                  className="grid h-9 w-9 place-items-center rounded-xl border"
                  style={{ borderColor: `${color}44`, background: `${color}18`, color }}
                >
                  <Icon size={18} />
                </span>
                <span className="font-mono text-[10px] uppercase tracking-wider text-slate-400">{sub}</span>
              </div>
              <div className="font-mono text-4xl font-extrabold text-white">{value}</div>
              <div className="mt-1 text-xs font-medium text-slate-400">{label}</div>
            </div>
          ))}
        </div>

        {/* Quick-Jump Roadmaps */}
        {techs.length > 0 && (
          <div className="rise mt-7 flex flex-wrap items-center justify-center gap-2" style={{ animationDelay: "360ms" }}>
            <span className="mr-1 font-mono text-[11px] uppercase tracking-wider text-slate-500">Quick jump:</span>
            {techs.slice(0, 4).map((t) => {
              const tot = t.counts.TO_LEARN + t.counts.TO_MASTER + t.counts.ALREADY_LEARNED;
              const pct = tot ? Math.round((t.counts.ALREADY_LEARNED / tot) * 100) : 0;
              return (
                <Link
                  key={t.id}
                  to={`/dashboard?t=${t.id}&map=1`}
                  className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-[#101522]/85 px-3.5 py-1.5 text-xs font-semibold text-slate-200 backdrop-blur transition hover:border-cyan-400/50 hover:bg-cyan-500/10 hover:text-cyan-200"
                >
                  <span className="h-2 w-2 rounded-full" style={{ background: t.accent_color }} />
                  <span>{t.name}</span>
                  <span className="font-mono text-[10px] text-slate-400">{pct}%</span>
                </Link>
              );
            })}
          </div>
        )}

        {/* Primary CTA */}
        <div className="rise mt-8 flex flex-wrap items-center justify-center gap-3" style={{ animationDelay: "420ms" }}>
          <Link
            to="/dashboard"
            className="group btn btn-primary inline-flex items-center gap-2.5 !rounded-xl !px-8 !py-3.5 text-base"
          >
            <span>Enter Studio Dashboard</span>
            <ArrowRight size={18} className="transition-transform duration-200 group-hover:translate-x-1" />
          </Link>
        </div>
      </main>
    </div>
  );
}

/* ==================== BACKUP BAR ==================== */
function BackupBar() {
  const toast = useToast();
  const [s, setS] = useState({});
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const load = () => api.get("/backup/status/").then(setS).catch(() => {});
  useEffect(() => { load(); }, []);

  const run = async () => {
    setBusy(true);
    setMsg("");
    try {
      const r = await api.post("/backup/trigger/");
      setMsg(r.message);
      toast(r.skipped ? r.message : "Backup pushed to GitHub", r.ok ? "ok" : "err");
    } catch (e) {
      setMsg(e.message);
      toast(e.message, "err");
    }
    setBusy(false);
    load();
  };

  return (
    <div className="flex items-center gap-2.5 text-xs text-[var(--mute)]">
      <span
        className="hidden items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1.5 lg:inline-flex"
        title={msg || (s.last_backup ? new Date(s.last_backup).toLocaleString() : "")}
      >
        <span
          className={`h-1.5 w-1.5 rounded-full ${
            s.last_backup ? "beacon-dot bg-emerald-400 text-emerald-400 shadow-[0_0_6px_#34D399]" : s.configured ? "bg-amber-400" : "bg-slate-500"
          }`}
        />
        <span className="max-w-[200px] truncate">
          {msg || (s.last_backup ? `Backed up ${timeAgo(s.last_backup)}` : s.configured ? "Backup ready" : "Local only")}
        </span>
      </span>
      <button
        className="btn !min-h-[36px] flex items-center gap-1.5 !px-3 text-xs font-semibold text-slate-100"
        disabled={busy}
        onClick={run}
      >
        {busy ? <Loader2 size={14} className="animate-spin text-cyan-400" /> : <CloudUpload size={14} className="text-cyan-400" />}
        <span className="hidden sm:inline">{busy ? "Backing up…" : "Backup"}</span>
      </button>
    </div>
  );
}

/* ==================== TECH FORM MODAL ==================== */
const COLORS = ["#22D3EE", "#A78BFA", "#34D399", "#F472B6", "#FBBF24", "#60A5FA"];
function TechForm({ initial, onDone }) {
  const [f, setF] = useState({ name: "", description: "", icon_name: "Code2", accent_color: COLORS[0], ...initial });
  const save = async () => {
    f.id ? await api.patch(`/technologies/${f.id}/`, f) : await api.post("/technologies/", f);
    onDone();
  };
  return (
    <div>
      <Field label="Technology / Course Name">
        <input className="input" placeholder="e.g. Python, Django, System Design" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoFocus />
      </Field>
      <Field label="Description">
        <textarea className="input" rows={2} placeholder="Short learning goal or scope..." value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
      </Field>
      <Field label="Icon">
        <div className="flex flex-wrap gap-2">
          {Object.entries(ICONS).map(([k, I]) => (
            <button
              key={k}
              type="button"
              aria-label={k}
              className={"btn !p-2.5 " + (f.icon_name === k ? "!border-cyan-400 !bg-cyan-500/15 text-cyan-300" : "")}
              onClick={() => setF({ ...f, icon_name: k })}
            >
              <I size={18} />
            </button>
          ))}
        </div>
      </Field>
      <Field label="Accent Color">
        <div className="flex gap-2.5">
          {COLORS.map((c) => (
            <button
              key={c}
              type="button"
              aria-label={c}
              className="h-7 w-7 rounded-full transition hover:scale-110"
              style={{ background: c, outline: f.accent_color === c ? "2px solid white" : "none", outlineOffset: 2 }}
              onClick={() => setF({ ...f, accent_color: c })}
            />
          ))}
        </div>
      </Field>
      <div className="mt-3 border-t border-white/10 pt-4">
        <button className="btn btn-primary w-full" disabled={!f.name.trim()} onClick={save}>
          Save Technology
        </button>
      </div>
    </div>
  );
}

/* ==================== PROGRESS RING ==================== */
function Ring({ pct, color }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const id = requestAnimationFrame(() => setShown(pct));
    return () => cancelAnimationFrame(id);
  }, [pct]);
  const r = 40;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative mx-auto h-28 w-28">
      <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
        <circle cx="50" cy="50" r={r} fill="none" stroke="rgba(255,255,255,0.07)" strokeWidth="7" />
        <circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - shown / 100)}
          style={{ transition: "stroke-dashoffset .7s cubic-bezier(.2,.8,.2,1)", filter: pct > 0 ? `drop-shadow(0 0 8px ${color}bb)` : "none" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-mono text-2xl font-extrabold text-white">{pct}%</span>
        <span className="font-mono text-[9px] uppercase tracking-widest text-slate-400">mastered</span>
      </div>
    </div>
  );
}

/* ==================== SHELL NAVIGATION ==================== */
function Shell({ children, search, setSearch, right }) {
  const nav = useNavigate();
  const loc = useLocation();
  const items = [
    [LayoutGrid, "/dashboard", "Dashboard"],
    [BookOpen, "/", "Launchpad"],
  ];

  return (
    <div className="flex min-h-screen">
      {/* Desktop Left Studio Rail */}
      <aside className="sticky top-0 hidden h-screen w-[68px] flex-col items-center gap-3 border-r border-white/[0.06] bg-[#080B12]/95 py-4 sm:flex">
        <Link to="/dashboard" aria-label="WeLearn Home" className="mb-2">
          <BrandMark size={38} />
        </Link>
        <div className="h-px w-8 bg-white/[0.07]" />
        {items.map(([I, to, l]) => {
          const active = to === "/dashboard" ? loc.pathname.startsWith("/dashboard") || loc.pathname.startsWith("/tech") : loc.pathname === "/";
          return (
            <Link
              key={l}
              to={to}
              title={l}
              aria-label={l}
              className={`grid h-10 w-10 place-items-center rounded-xl transition ${
                active
                  ? "border border-cyan-400/50 bg-cyan-500/15 text-cyan-300 shadow-[0_0_20px_-4px_rgba(34,211,238,0.65)]"
                  : "text-[var(--mute)] hover:bg-white/[0.06] hover:text-white"
              }`}
            >
              <I size={18} />
            </Link>
          );
        })}
        <button
          className="mt-auto grid h-10 w-10 place-items-center rounded-xl text-[var(--mute)] transition hover:bg-red-500/10 hover:text-red-300"
          title="Sign out"
          aria-label="Sign out"
          onClick={() => { tok.clear(); nav("/login"); }}
        >
          <LogOut size={18} />
        </button>
      </aside>

      {/* Main Column */}
      <div className="min-w-0 flex-1 pb-20 sm:pb-0">
        <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-white/[0.06] bg-[#070A12]/85 px-4 py-3 sm:px-6">
          <Link to="/dashboard" className="flex items-center gap-2 text-lg font-extrabold sm:text-xl">
            <span className="sm:hidden"><BrandMark size={30} /></span>
            <span><span className="shine-text">We</span>Learn</span>
          </Link>
          {setSearch && (
            <div className="relative mx-auto w-full max-w-md flex-1">
              <Search size={15} className="pointer-events-none absolute left-3.5 top-3 text-[var(--mute)]" />
              <input
                className="input !rounded-xl !bg-[#0E1320]/90 !py-2 !pl-9 !text-sm max-sm:!text-[16px]"
                placeholder="Search roadmaps & courses..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          )}
          <div className="ml-auto">{right}</div>
        </header>
        {children}
      </div>

      {/* Mobile Bottom Dock */}
      <nav className="fixed inset-x-0 bottom-0 z-30 flex justify-around border-t border-white/[0.08] bg-[#080B12]/95 py-2 sm:hidden">
        {items.map(([I, to, l]) => {
          const active = to === "/dashboard" ? loc.pathname.startsWith("/dashboard") : loc.pathname === "/";
          return (
            <Link
              key={l}
              to={to}
              className={`flex flex-col items-center gap-0.5 text-[11px] font-medium ${active ? "text-cyan-300" : "text-[var(--mute)]"}`}
            >
              <I size={19} />
              {l}
            </Link>
          );
        })}
        <button
          className="flex flex-col items-center gap-0.5 text-[11px] font-medium text-[var(--mute)]"
          onClick={() => { tok.clear(); nav("/login"); }}
        >
          <LogOut size={19} />
          Sign out
        </button>
      </nav>
    </div>
  );
}

/* ==================== BOTTOM BENTO PANELS ==================== */
function Panels({ techs }) {
  const [a, setA] = useState({ recent: [], next: [] });
  useEffect(() => { api.get("/activity/").then(setA).catch(() => {}); }, [techs]);

  const learned = techs.reduce((n, t) => n + t.counts.ALREADY_LEARNED, 0);
  const master = techs.reduce((n, t) => n + t.counts.TO_MASTER, 0);
  const xp = learned * 50 + master * 20;
  const level = Math.floor(xp / 200) + 1;
  const inLevel = xp % 200;
  const rank = getRank(xp);

  const Row = ({ t, showTime }) => (
    <li>
      <Link
        to={`/tech/${t.tech_id}?topic=${t.id}&status=${t.status}`}
        className="-mx-2 flex items-center justify-between gap-2.5 rounded-xl px-2.5 py-2.5 text-sm transition hover:bg-white/[0.05]"
      >
        <div className="min-w-0 flex-1">
          <div className="truncate font-semibold text-slate-100">{t.title}</div>
          <div className="mt-0.5 flex items-center gap-1.5 text-xs text-[var(--mute)]">
            <span className="truncate">{t.tech}</span>
            {showTime && t.updated_at && <span>· {timeAgo(t.updated_at)}</span>}
          </div>
        </div>
        <span
          className="shrink-0 rounded-md px-2 py-0.5 font-mono text-[10px] font-semibold"
          style={{ color: STATUS[t.status].color, background: STATUS[t.status].color + "1c" }}
        >
          {STATUS[t.status].label}
        </span>
      </Link>
    </li>
  );

  return (
    <div className="mt-7 grid gap-4 lg:grid-cols-3">
      <section className="card p-5">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-sm font-bold text-white">
            <Clock size={15} className="text-cyan-400" /> Recent Activity
          </h3>
          <span className="font-mono text-[10px] uppercase tracking-wider text-slate-500">Latest</span>
        </div>
        <ul className="divide-y divide-white/[0.05]">
          {a.recent.map((t) => <Row key={t.id} t={t} showTime />)}
        </ul>
        {!a.recent.length && <p className="py-6 text-center text-xs text-[var(--mute)]">Add or update topics to see recent activity.</p>}
      </section>

      <section className="card p-5">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-sm font-bold text-white">
            <Zap size={15} className="text-violet-400" /> Up Next Queue
          </h3>
          <span className="font-mono text-[10px] uppercase tracking-wider text-slate-500">Focus</span>
        </div>
        <ul className="divide-y divide-white/[0.05]">
          {a.next.map((t) => <Row key={t.id} t={t} />)}
        </ul>
        {!a.next.length && <p className="py-6 text-center text-xs text-[var(--mute)]">All queued topics are mastered or in progress.</p>}
      </section>

      <section className="card relative overflow-hidden p-5">
        <div
          className="pointer-events-none absolute -right-12 -top-12 h-36 w-36 rounded-full opacity-20 blur-3xl"
          style={{ background: rank.color }}
        />
        <div className="mb-3 flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-sm font-bold text-white">
            <Award size={15} style={{ color: rank.color }} /> Skill Score
          </h3>
          <span
            className="rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider"
            style={{ color: rank.color, borderColor: `${rank.color}44`, background: `${rank.color}18` }}
          >
            {rank.title}
          </span>
        </div>
        <div className="flex items-baseline gap-2">
          <span className="font-mono text-4xl font-extrabold text-emerald-300">{xp}</span>
          <span className="font-mono text-sm font-semibold text-emerald-400/70">XP</span>
        </div>
        <div className="mt-3.5 h-2 overflow-hidden rounded-full bg-white/10">
          <div
            className="bar-shimmer h-full rounded-full bg-gradient-to-r from-cyan-400 via-sky-400 to-emerald-400 transition-all duration-700"
            style={{ width: `${(inLevel / 200) * 100}%` }}
          />
        </div>
        <div className="mt-2 flex items-center justify-between font-mono text-[11px] text-[var(--mute)]">
          <span>Level {level}</span>
          <span>{inLevel} / 200 XP to Lv.{level + 1}</span>
        </div>
        <p className="mt-3 border-t border-white/[0.06] pt-2.5 text-xs text-[var(--mute)]">
          +50 XP per completed topic · +20 XP per topic in mastery.
        </p>
      </section>
    </div>
  );
}

/* ==================== STUDIO DASHBOARD ==================== */
function Dashboard() {
  const nav = useNavigate();
  const [techs, setTechs] = useState([]);
  const [modal, setModal] = useState(null);
  const [dId, openDrawer, closeDrawer] = useOverlayParam("t");
  const drawer = techs.find((t) => String(t.id) === dId);
  const [search, setSearch] = useState("");
  const toast = useToast();

  const load = useCallback(() => api.get("/technologies/").then(setTechs), []);
  useEffect(() => { load(); }, [load]);

  const reorderTechs = async (ids) => {
    const m = new Map(techs.map((t) => [t.id, t]));
    setTechs(ids.map((i) => m.get(i)));
    try {
      await api.post("/technologies/reorder/", { ids });
    } catch (e) {
      toast(e.message, "err");
      load();
    }
  };

  const shown = techs.filter((t) => t.name.toLowerCase().includes(search.toLowerCase()));

  const kpi = useMemo(() => {
    const learned = techs.reduce((n, t) => n + t.counts.ALREADY_LEARNED, 0);
    const master = techs.reduce((n, t) => n + t.counts.TO_MASTER, 0);
    const learn = techs.reduce((n, t) => n + t.counts.TO_LEARN, 0);
    const total = learned + master + learn;
    const pct = total ? Math.round((learned / total) * 100) : 0;
    const xp = learned * 50 + master * 20;
    return { learned, master, learn, total, pct, xp, level: Math.floor(xp / 200) + 1, rank: getRank(xp) };
  }, [techs]);

  return (
    <Shell search={search} setSearch={setSearch} right={<BackupBar />}>
      <div className="mx-auto max-w-[1440px] p-4 sm:p-6">
        {/* Studio Hero Bar */}
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[.22em] text-cyan-400/80">
              Studio Workspace
            </p>
            <h1 className="mt-0.5 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
              Learning Roadmaps
            </h1>
            <p className="mt-1 text-sm text-[var(--mute)]">
              Track progress, map topic connections, and keep Markdown notes in one place.
            </p>
          </div>
          <button
            className="btn btn-primary flex items-center gap-1.5 !rounded-xl !px-4 !py-2.5 text-sm"
            onClick={() => setModal({})}
          >
            <Plus size={16} /> Add Technology / Course
          </button>
        </div>

        {/* 4-Column Executive KPI Strip */}
        <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="card kpi-card rise p-4" style={{ animationDelay: "40ms" }}>
            <div className="flex items-center justify-between text-xs text-[var(--mute)]">
              <span>Overall Mastery</span>
              <TrendingUp size={14} className="text-cyan-400" />
            </div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="font-mono text-2xl font-extrabold text-white">{kpi.pct}%</span>
              <span className="font-mono text-[11px] text-slate-400">{kpi.total} topics</span>
            </div>
            <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-white/10">
              <div className="bar-shimmer h-full rounded-full bg-gradient-to-r from-cyan-400 to-emerald-400 transition-all duration-700" style={{ width: `${kpi.pct}%` }} />
            </div>
          </div>

          <div className="card kpi-card rise p-4" style={{ animationDelay: "95ms" }}>
            <div className="flex items-center justify-between text-xs text-[var(--mute)]">
              <span>Completed</span>
              <CheckCircle2 size={14} className="text-emerald-400" />
            </div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="font-mono text-2xl font-extrabold text-emerald-300">{kpi.learned}</span>
              <span className="text-xs text-slate-400">topics done</span>
            </div>
            <p className="mt-2 font-mono text-[10px] text-slate-500">Across {techs.length} active tracks</p>
          </div>

          <div className="card kpi-card rise p-4" style={{ animationDelay: "150ms" }}>
            <div className="flex items-center justify-between text-xs text-[var(--mute)]">
              <span>In Mastery</span>
              <Flame size={14} className="text-sky-400" />
            </div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="font-mono text-2xl font-extrabold text-sky-300">{kpi.master}</span>
              <span className="text-xs text-slate-400">active focus</span>
            </div>
            <p className="mt-2 font-mono text-[10px] text-slate-500">{kpi.learn} queued to learn</p>
          </div>

          <div className="card kpi-card rise p-4" style={{ animationDelay: "205ms" }}>
            <div className="flex items-center justify-between text-xs text-[var(--mute)]">
              <span>Studio Rank</span>
              <Award size={14} style={{ color: kpi.rank.color }} />
            </div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="font-mono text-2xl font-extrabold text-white">Lv.{kpi.level}</span>
              <span className="font-mono text-xs font-semibold" style={{ color: kpi.rank.color }}>
                {kpi.rank.title}
              </span>
            </div>
            <p className="mt-2 font-mono text-[10px] text-slate-500">{kpi.xp} XP earned</p>
          </div>
        </div>

        {/* Technology Cards Grid */}
        <SortableList ids={shown.map((t) => t.id)} onReorder={reorderTechs} strategy="grid">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {shown.map((t, idx) => {
              const Icon = ICONS[t.icon_name] || ICONS.Code2;
              const { TO_LEARN: a, TO_MASTER: b, ALREADY_LEARNED: c } = t.counts;
              const total = a + b + c;
              const pct = total ? Math.round((c / total) * 100) : 0;
              const state = total && pct === 100 ? "DONE" : b > 0 || c > 0 ? "ACTIVE" : "NOT STARTED";
              const sc = state === "NOT STARTED" ? "#64748B" : state === "DONE" ? "#34D399" : t.accent_color;
              const ib = "btn !min-h-0 !p-1.5 border-transparent bg-white/[0.06] hover:bg-white/15";

              return (
                <Sortable
                  key={t.id}
                  id={t.id}
                  disabled={!!search}
                  className="neon-card rise group relative cursor-pointer p-4 pt-5"
                  style={{ "--c": t.accent_color, animationDelay: `${idx * 55}ms` }}
                  onClick={() => openDrawer(t.id)}
                >
                  {/* Top Hairline Accent Bar */}
                  <div
                    className="pointer-events-none absolute inset-x-0 top-0 h-[2px] opacity-80"
                    style={{ background: `linear-gradient(90deg, transparent, ${t.accent_color}, transparent)` }}
                  />

                  <GripVertical
                    size={14}
                    className="absolute left-1.5 top-3 text-slate-500 opacity-60 sm:opacity-0 sm:group-hover:opacity-100"
                  />

                  <div className="mb-3 flex items-start gap-2.5 pl-1">
                    <span
                      className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border"
                      style={{
                        background: `${t.accent_color}18`,
                        borderColor: `${t.accent_color}40`,
                        color: t.accent_color,
                      }}
                    >
                      <Icon size={17} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <h2 className="line-clamp-2 break-words text-[15px] font-bold leading-snug text-white" title={t.name}>
                        {t.name}
                      </h2>
                      {t.description && (
                        <p className="mt-0.5 truncate text-[11px] text-slate-400" title={t.description}>
                          {t.description}
                        </p>
                      )}
                    </div>
                    <div className="flex shrink-0 gap-1 transition sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100">
                      <button
                        className={ib + " !text-cyan-300"}
                        aria-label="Open visual roadmap"
                        title="Open Visual Map"
                        onClick={(e) => {
                          e.stopPropagation();
                          nav(`/dashboard?t=${t.id}&map=1`);
                        }}
                      >
                        <MapIcon size={14} />
                      </button>
                      <button
                        className={ib}
                        aria-label="Open full screen"
                        title="Open full workspace"
                        onClick={(e) => {
                          e.stopPropagation();
                          nav(`/tech/${t.id}`);
                        }}
                      >
                        <Expand size={14} />
                      </button>
                      <button
                        className={ib}
                        aria-label="Edit"
                        title="Edit"
                        onClick={(e) => {
                          e.stopPropagation();
                          setModal(t);
                        }}
                      >
                        <Pencil size={14} />
                      </button>
                      <button
                        className={ib + " hover:!text-red-400"}
                        aria-label="Delete"
                        title="Delete"
                        onClick={async (e) => {
                          e.stopPropagation();
                          if (confirm(`Delete ${t.name} and all its topics?`)) {
                            await api.del(`/technologies/${t.id}/`);
                            toast("Technology deleted");
                            load();
                          }
                        }}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>

                  <Ring pct={pct} color={t.accent_color} />

                  {/* Proportional 3-Stage Micro Bar */}
                  <div className="mt-4 flex h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                    {total > 0 && (
                      <>
                        <div style={{ width: `${(c / total) * 100}%`, background: "#34D399" }} />
                        <div style={{ width: `${(b / total) * 100}%`, background: "#38BDF8" }} />
                        <div style={{ width: `${(a / total) * 100}%`, background: "#A78BFA66" }} />
                      </>
                    )}
                  </div>

                  <div className="mt-3 flex items-center justify-between font-mono text-xs">
                    <span className="text-[var(--mute)]">{total} nodes</span>
                    <span
                      className="rounded-md px-2 py-0.5 text-[10px] font-bold tracking-wider"
                      style={{ color: sc, background: `${sc}1a` }}
                    >
                      {state}
                    </span>
                  </div>
                  <div className="mt-1.5 font-mono text-[11px] text-slate-400">
                    {a} Learn · {b} Master · {c} Done
                  </div>
                </Sortable>
              );
            })}
          </div>
        </SortableList>

        {shown.length === 0 && (
          <div className="card flex flex-col items-center justify-center gap-3 py-16 text-center">
            <Layers size={32} className="text-slate-600" />
            <p className="text-sm text-[var(--mute)]">
              {search ? `No roadmaps matching "${search}".` : "No technologies yet. Add one to launch your first hybrid roadmap."}
            </p>
            {!search && (
              <button className="btn btn-primary text-xs" onClick={() => setModal({})}>
                + Add First Technology
              </button>
            )}
          </div>
        )}

        <Panels techs={techs} />
      </div>

      {modal && (
        <Modal title={modal.id ? "Edit Technology" : "Add Technology / Course"} onClose={() => setModal(null)}>
          <TechForm
            initial={modal}
            onDone={() => {
              setModal(null);
              toast("Technology saved");
              load();
            }}
          />
        </Modal>
      )}

      {drawer && (
        <div
          className="fade-in fixed inset-0 z-40 bg-black/65"
          onClick={() => { closeDrawer(); load(); }}
        >
          <aside
            className="panel slide-in absolute right-0 top-0 h-full w-full max-w-2xl overflow-y-auto !rounded-none p-5 sm:!rounded-l-2xl"
            style={{ "--c": drawer.accent_color }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center gap-2">
              <div className="min-w-0 flex-1">
                <p className="font-mono text-[10px] uppercase tracking-[.2em] text-cyan-400/80">Learning Roadmap</p>
                <h2 className="truncate text-xl font-extrabold">{drawer.name}</h2>
              </div>
              <button className="btn !p-1.5" aria-label="Open full screen" onClick={() => nav(`/tech/${drawer.id}`)}>
                <Expand size={16} />
              </button>
              <button className="btn !p-1.5" aria-label="Close" onClick={() => { closeDrawer(); load(); }}>
                <X size={16} />
              </button>
            </div>
            <Workspace techId={drawer.id} title={drawer.name} onChange={load} />
          </aside>
        </div>
      )}
    </Shell>
  );
}

/* ==================== FULL WORKSPACE PAGE ==================== */
function TechPage() {
  const { id } = useParams();
  const [sp] = useSearchParams();
  const [tech, setTech] = useState(null);
  useEffect(() => { api.get(`/technologies/${id}/`).then(setTech); }, [id]);
  return (
    <Shell>
      <div className="mx-auto max-w-6xl p-5">
        <nav className="mb-4 font-mono text-xs uppercase tracking-wider text-[var(--mute)]">
          <Link to="/dashboard" className="hover:text-white">Dashboard</Link> &gt;{" "}
          <span className="text-white">{tech?.name}</span>
        </nav>
        <h1 className="mb-5 text-4xl font-extrabold">{tech?.name}</h1>
        <Workspace
          techId={id}
          title={tech?.name}
          initialStatus={sp.get("status") || undefined}
          highlightId={sp.get("topic")}
        />
      </div>
    </Shell>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Auth />} />
      <Route path="/" element={<Guard><Welcome /></Guard>} />
      <Route path="/dashboard" element={<Guard><Dashboard /></Guard>} />
      <Route path="/tech/:id" element={<Guard><TechPage /></Guard>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
