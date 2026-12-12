import { useCallback, useEffect, useState } from "react";
import { Link, Navigate, Route, Routes, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { BookOpen, GripVertical, CloudUpload, Expand, LayoutGrid, LogOut, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import { api, tok } from "./api";
import { Field, ICONS, Modal, Sortable, SortableList, STATUS, useOverlayParam, useToast } from "./ui.jsx";
import Workspace from "./Workspace.jsx";

const Guard = ({ children }) => (tok.get() ? children : <Navigate to="/login" replace />);

function Auth() {
  const nav = useNavigate();
  const [mode, setMode] = useState("login");
  const [f, setF] = useState({ username: "", password: "", email: "" });
  const [err, setErr] = useState("");
  const submit = async (e) => {
    e.preventDefault(); setErr("");
    try {
      if (mode === "register") await api.post("/auth/register/", f);
      const t = await api.post("/auth/login/", { username: f.username, password: f.password });
      tok.set(t.access, t.refresh); nav("/");
    } catch (x) { setErr(x.message); }
  };
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return (
    <div className="grid min-h-screen place-items-center p-4">
      <form onSubmit={submit} className="card w-full max-w-sm p-6">
        <h1 className="shine-text mb-1 text-3xl font-extrabold">WeLearn</h1>
        <p className="mb-5 text-[var(--mute)]">{mode === "login" ? "Sign in to pick up where you left off." : "Create your learning space."}</p>
        <Field label="Username"><input className="input" value={f.username} onChange={set("username")} required /></Field>
        {mode === "register" && <Field label="Email"><input className="input" type="email" value={f.email} onChange={set("email")} /></Field>}
        <Field label="Password"><input className="input" type="password" minLength={8} value={f.password} onChange={set("password")} required /></Field>
        {err && <p className="mb-3 text-sm text-red-400">{err}</p>}
        <button className="btn btn-primary w-full">{mode === "login" ? "Sign in" : "Create account"}</button>
        <button type="button" className="mt-3 w-full text-sm text-[var(--mute)]" onClick={() => setMode(mode === "login" ? "register" : "login")}>
          {mode === "login" ? "No account? Register" : "Have an account? Sign in"}
        </button>
      </form>
    </div>
  );
}

function Welcome() {
  const [techs, setTechs] = useState([]);
  const [me, setMe] = useState(null);
  useEffect(() => { api.get("/technologies/").then(setTechs); api.get("/auth/me/").then(setMe); }, []);
  const sum = (k) => techs.reduce((n, t) => n + t.counts[k], 0);
  const stats = [["technologies", techs.length], ["topics learned", sum("ALREADY_LEARNED")], ["marked for mastery", sum("TO_MASTER")]];
  return (
    <div className="grid min-h-screen place-items-center p-4 text-center">
      <div>
        <h1 className="shine-text text-5xl font-extrabold">Welcome back{me ? `, ${me.username}` : ""}.</h1>
        <div className="my-8 flex flex-wrap justify-center gap-4">
          {stats.map(([l, n], i) => <div key={l} className="neon-card rise min-w-40 p-4" style={{ "--c": ["#38BDF8", "#34D399", "#A78BFA"][i], animationDelay: `${i * 90}ms` }}><div className="text-4xl font-extrabold">{n}</div><div className="text-sm text-[var(--mute)]">{l}</div></div>)}
        </div>
        <Link to="/dashboard" className="btn btn-primary inline-block !px-8 !py-3 text-lg">Move to Learn</Link>
      </div>
    </div>
  );
}

function BackupBar() {
  const toast = useToast();
  const [s, setS] = useState({}); const [busy, setBusy] = useState(false); const [msg, setMsg] = useState("");
  const load = () => api.get("/backup/status/").then(setS);
  useEffect(() => { load(); }, []);
  const run = async () => {
    setBusy(true); setMsg("");
    try { const r = await api.post("/backup/trigger/"); setMsg(r.message); toast(r.skipped ? r.message : "Backup pushed to GitHub", r.ok ? "ok" : "err"); } catch (e) { setMsg(e.message); toast(e.message, "err"); }
    setBusy(false); load();
  };
  return (
    <div className="flex items-center gap-3 text-sm text-[var(--mute)]">
      <span className="hidden lg:inline" title={msg}>{msg || (s.last_backup ? `Last backup ${new Date(s.last_backup).toLocaleString()}` : s.configured ? "No backup yet" : "GitHub backup not configured")}</span>
      <button className="btn flex items-center gap-1 text-[var(--ink)]" disabled={busy} onClick={run}><CloudUpload size={15} />{busy ? "Backing up…" : "Backup Now"}</button>
    </div>
  );
}

const COLORS = ["#22D3EE", "#A78BFA", "#34D399", "#F472B6", "#FBBF24", "#60A5FA"];
function TechForm({ initial, onDone }) {
  const [f, setF] = useState({ name: "", description: "", icon_name: "Code2", accent_color: COLORS[0], ...initial });
  const save = async () => { f.id ? await api.patch(`/technologies/${f.id}/`, f) : await api.post("/technologies/", f); onDone(); };
  return (
    <div>
      <Field label="Name"><input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoFocus /></Field>
      <Field label="Description"><textarea className="input" rows={2} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
      <Field label="Icon">
        <div className="flex gap-2">{Object.entries(ICONS).map(([k, I]) => (
          <button key={k} type="button" aria-label={k} className={"btn !p-2 " + (f.icon_name === k ? "!border-cyan-400 !bg-cyan-500/15 text-cyan-300" : "")}
            onClick={() => setF({ ...f, icon_name: k })}><I size={18} /></button>))}</div>
      </Field>
      <Field label="Accent color">
        <div className="flex gap-2">{COLORS.map((c) => (
          <button key={c} type="button" aria-label={c} className="h-7 w-7 rounded-full" style={{ background: c, outline: f.accent_color === c ? "2px solid white" : "none" }}
            onClick={() => setF({ ...f, accent_color: c })} />))}</div>
      </Field>
      <div className="mt-2 border-t border-white/10 pt-4"><button className="btn btn-primary w-full" disabled={!f.name.trim()} onClick={save}>Save technology</button></div>
    </div>
  );
}

function Ring({ pct, color }) {
  const r = 38, c = 2 * Math.PI * r;
  return (
    <div className="relative mx-auto h-28 w-28">
      <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90" style={{ filter: `drop-shadow(0 0 10px ${color})` }}>
        <circle cx="50" cy="50" r={r} fill="none" stroke="#ffffff14" strokeWidth="8" />
        <circle cx="50" cy="50" r={r} fill="none" stroke={color} strokeWidth="8" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - pct / 100)} style={{ transition: "stroke-dashoffset .6s" }} />
      </svg>
      <span className="absolute inset-0 grid place-items-center text-2xl font-extrabold">{pct}%</span>
    </div>
  );
}

function Shell({ children, search, setSearch, right }) {
  const nav = useNavigate();
  const items = [[LayoutGrid, "/dashboard", "Dashboard"], [BookOpen, "/", "Home"]];
  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 hidden h-screen w-16 flex-col items-center gap-3 border-r border-[var(--edge)] bg-[#0B0E15] py-4 sm:flex">
        {items.map(([I, to, l], i) => (
          <Link key={l} to={to} aria-label={l} className={"grid h-10 w-10 place-items-center rounded-xl " + (i === 0 ? "bg-[#22D3EE] text-[#04121f] shadow-[0_0_16px_#22D3EE66]" : "text-[var(--mute)] hover:text-white")}><I size={18} /></Link>
        ))}
        <button className="mt-auto text-[var(--mute)] hover:text-white" aria-label="Sign out" onClick={() => { tok.clear(); nav("/login"); }}><LogOut size={18} /></button>
      </aside>
      <div className="min-w-0 flex-1 pb-20 sm:pb-0">
        <header className="flex items-center gap-3 border-b border-white/[0.06] px-4 py-3 sm:px-5">
          <Link to="/dashboard" className="flex items-center gap-2 text-xl font-extrabold"><span className="shine-text">We</span>Learn</Link>
          {setSearch && (
            <div className="relative mx-auto w-full max-w-md flex-1">
              <Search size={15} className="absolute left-3 top-3 text-[var(--mute)]" />
              <input className="input !pl-9" placeholder="Search technologies" value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
          )}
          {right}
        </header>
        {children}
      </div>
      <nav className="fixed inset-x-0 bottom-0 z-30 flex justify-around border-t border-[var(--edge)] bg-[#0B0E15] py-2 sm:hidden">
        {items.map(([I, to, l]) => <Link key={l} to={to} className="flex flex-col items-center text-[11px] text-[var(--mute)]"><I size={20} />{l}</Link>)}
        <button className="flex flex-col items-center text-[11px] text-[var(--mute)]" onClick={() => { tok.clear(); nav("/login"); }}><LogOut size={20} />Sign out</button>
      </nav>
    </div>
  );
}

function Panels({ techs }) {
  const [a, setA] = useState({ recent: [], next: [] });
  useEffect(() => { api.get("/activity/").then(setA); }, [techs]);
  const xp = techs.reduce((n, t) => n + t.counts.ALREADY_LEARNED * 50 + t.counts.TO_MASTER * 20, 0);
  const level = Math.floor(xp / 200) + 1, inLevel = xp % 200;
  const Row = ({ t }) => (
    <li>
      <Link to={`/tech/${t.tech_id}?topic=${t.id}&status=${t.status}`} className="-mx-2 flex items-center justify-between gap-2 rounded-md px-2 py-2 text-sm transition hover:bg-white/5">
        <span className="min-w-0 truncate"><b>{t.tech}</b> <span className="text-[var(--mute)]">· {t.title}</span></span>
        <span className="shrink-0 rounded px-1.5 font-mono text-[10px] font-semibold" style={{ color: STATUS[t.status].color, background: STATUS[t.status].color + "1a" }}>{STATUS[t.status].label}</span>
      </Link>
    </li>
  );
  return (
    <div className="mt-6 grid gap-4 md:grid-cols-3">
      <section className="card p-4"><h3 className="mb-2 font-semibold">Recent Activity</h3><ul className="divide-y divide-white/5">{a.recent.map((t) => <Row key={t.id} t={t} />)}</ul>{!a.recent.length && <p className="text-sm text-[var(--mute)]">Add topics to see activity.</p>}</section>
      <section className="card p-4"><h3 className="mb-2 font-semibold">Up Next</h3><ul className="divide-y divide-white/5">{a.next.map((t) => <Row key={t.id} t={t} />)}</ul>{!a.next.length && <p className="text-sm text-[var(--mute)]">Nothing queued.</p>}</section>
      <section className="card p-4"><h3 className="mb-2 font-semibold">Skill Score</h3>
        <div className="font-mono text-4xl font-semibold text-[#34D399]">{xp} XP</div>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-emerald-400" style={{ width: (inLevel / 200) * 100 + "%" }} /></div>
        <p className="mt-1.5 font-mono text-[11px] text-[var(--mute)]">Level {level} • {inLevel} / 200 XP</p>
        <p className="mt-2 text-xs text-[var(--mute)]">50 XP per learned topic, 20 per topic in mastery.</p></section>
    </div>
  );
}

function Dashboard() {
  const nav = useNavigate();
  const [techs, setTechs] = useState([]);
  const [modal, setModal] = useState(null);
  const [dId, openDrawer, closeDrawer] = useOverlayParam("t");
  const drawer = techs.find((t) => String(t.id) === dId);
  const [search, setSearch] = useState("");
  const toast = useToast();
  const load = useCallback(() => api.get("/technologies/").then(setTechs), []);
  useEffect(() => { load(); }, []);
  const reorderTechs = async (ids) => {
    const m = new Map(techs.map((t) => [t.id, t])); setTechs(ids.map((i) => m.get(i)));
    try { await api.post("/technologies/reorder/", { ids }); } catch (e) { toast(e.message, "err"); load(); }
  };
  const shown = techs.filter((t) => t.name.toLowerCase().includes(search.toLowerCase()));
  return (
    <Shell search={search} setSearch={setSearch} right={<BackupBar />}>
      <div className="p-5">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-extrabold">Dashboard</h1>
          <div className="flex flex-wrap items-center gap-4">
            <button className="btn btn-primary flex items-center gap-1" onClick={() => setModal({})}><Plus size={16} /> Add Technology / Course</button>
          </div>
        </div>
        <SortableList ids={shown.map((t) => t.id)} onReorder={reorderTechs} strategy="grid">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {shown.map((t, idx) => {
            const Icon = ICONS[t.icon_name] || ICONS.Code2;
            const { TO_LEARN: a, TO_MASTER: b, ALREADY_LEARNED: c } = t.counts;
            const total = a + b + c, pct = total ? Math.round((c / total) * 100) : 0;
            const state = total && pct === 100 ? "DONE" : b > 0 || c > 0 ? "ACTIVE" : "NOT STARTED";
            const sc = state === "NOT STARTED" ? "#64748B" : t.accent_color;
            const ib = "btn !min-h-0 !p-1.5 border-transparent bg-white/5 hover:bg-white/10";
            return (
              <Sortable key={t.id} id={t.id} disabled={!!search} className="neon-card rise group relative cursor-pointer p-4" style={{ "--c": t.accent_color, animationDelay: `${idx * 60}ms` }} onClick={() => openDrawer(t.id)}>
                <GripVertical size={14} className="absolute left-1 top-1.5 text-slate-500 opacity-60 sm:opacity-0 sm:group-hover:opacity-100" />
                <div className="mb-3 flex items-center gap-2">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg" style={{ background: t.accent_color + "1f", color: t.accent_color }}><Icon size={16} /></span>
                  <h2 className="line-clamp-2 min-w-0 flex-1 break-words font-semibold leading-tight" title={t.name}>{t.name}</h2>
                  <div className="flex shrink-0 gap-1 transition sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100">
                    <button className={ib} aria-label="Open full screen" title="Open full screen" onClick={(e) => { e.stopPropagation(); nav(`/tech/${t.id}`); }}><Expand size={14} /></button>
                    <button className={ib} aria-label="Edit" title="Edit" onClick={(e) => { e.stopPropagation(); setModal(t); }}><Pencil size={14} /></button>
                    <button className={ib + " hover:!text-red-400"} aria-label="Delete" title="Delete" onClick={async (e) => { e.stopPropagation(); if (confirm(`Delete ${t.name} and all its topics?`)) { await api.del(`/technologies/${t.id}/`); toast("Technology deleted"); load(); } }}><Trash2 size={14} /></button>
                  </div>
                </div>
                <Ring pct={pct} color={t.accent_color} />
                <div className="mt-3 flex items-center justify-between font-mono text-xs">
                  <span className="text-[var(--mute)]">{total} nodes</span>
                  <span className="rounded px-2 py-0.5 font-semibold" style={{ color: sc, background: sc + "1a" }}>{state}</span>
                </div>
                <div className="mt-2 font-mono text-[11px] text-[var(--mute)]">{a} Learn • {b} Master • {c} Done</div>
              </Sortable>
            );
          })}
        </div>
        </SortableList>
        {shown.length === 0 && <p className="py-16 text-center text-[var(--mute)]">No technologies found. Add one to start a roadmap.</p>}
        <Panels techs={techs} />
      </div>
      {modal && <Modal title={modal.id ? "Edit technology" : "Add technology / course"} onClose={() => setModal(null)}><TechForm initial={modal} onDone={() => { setModal(null); toast("Technology saved"); load(); }} /></Modal>}
      {drawer && (
        <div className="fade-in fixed inset-0 z-40 bg-black/60 backdrop-blur-sm" onClick={() => { closeDrawer(); load(); }}>
          <aside className="panel slide-in absolute right-0 top-0 h-full w-full max-w-2xl overflow-y-auto !rounded-none sm:!rounded-l-2xl p-5" style={{ "--c": drawer.accent_color }} onClick={(e) => e.stopPropagation()}>
            <div className="mb-4 flex items-center gap-2">
              <div className="min-w-0 flex-1"><p className="font-mono text-[10px] uppercase tracking-[.2em] text-[var(--mute)]">Learning Roadmap</p><h2 className="truncate text-xl font-extrabold">{drawer.name}</h2></div>
              <button className="btn !p-1.5" aria-label="Open full screen" onClick={() => nav(`/tech/${drawer.id}`)}><Expand size={16} /></button>
              <button className="btn !p-1.5" aria-label="Close" onClick={() => { closeDrawer(); load(); }}><X size={16} /></button>
            </div>
            <Workspace techId={drawer.id} title={drawer.name} onChange={load} />
          </aside>
        </div>
      )}
    </Shell>
  );
}

function TechPage() {
  const { id } = useParams();
  const [sp] = useSearchParams();
  const [tech, setTech] = useState(null);
  useEffect(() => { api.get(`/technologies/${id}/`).then(setTech); }, [id]);
  return (
    <Shell>
      <div className="mx-auto max-w-6xl p-5">
        <nav className="mb-4 font-mono text-xs uppercase tracking-wider text-[var(--mute)]"><Link to="/dashboard" className="hover:text-white">Dashboard</Link> &gt; <span className="text-white">{tech?.name}</span></nav>
        <h1 className="mb-5 text-4xl font-extrabold">{tech?.name}</h1>
        <Workspace techId={id} title={tech?.name} initialStatus={sp.get("status") || undefined} highlightId={sp.get("topic")} />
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
