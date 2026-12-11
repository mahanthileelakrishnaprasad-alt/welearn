import { useCallback, useEffect, useState } from "react";
import { Link, Navigate, Route, Routes, useNavigate, useParams } from "react-router-dom";
import { BookOpen, CloudUpload, Expand, LayoutGrid, LogOut, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import { api, tok } from "./api";
import { Field, ICONS, Modal, STATUS } from "./ui.jsx";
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
        <h1 className="mb-1 text-3xl font-extrabold">WeLearn</h1>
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
        <h1 className="text-5xl font-extrabold">Welcome back{me ? `, ${me.username}` : ""}.</h1>
        <div className="my-8 flex flex-wrap justify-center gap-4">
          {stats.map(([l, n]) => <div key={l} className="card min-w-40 p-4"><div className="text-4xl font-extrabold">{n}</div><div className="text-sm text-[var(--mute)]">{l}</div></div>)}
        </div>
        <Link to="/dashboard" className="btn btn-primary inline-block !px-8 !py-3 text-lg">Move to Learn</Link>
      </div>
    </div>
  );
}

function BackupBar() {
  const [s, setS] = useState({}); const [busy, setBusy] = useState(false); const [msg, setMsg] = useState("");
  const load = () => api.get("/backup/status/").then(setS);
  useEffect(() => { load(); }, []);
  const run = async () => {
    setBusy(true); setMsg("");
    try { const r = await api.post("/backup/trigger/"); setMsg(r.message); } catch (e) { setMsg(e.message); }
    setBusy(false); load();
  };
  return (
    <div className="flex items-center gap-3 text-sm text-[var(--mute)]">
      <span title={msg}>{msg || (s.last_backup ? `Last backup ${new Date(s.last_backup).toLocaleString()}` : s.configured ? "No backup yet" : "GitHub backup not configured")}</span>
      <button className="btn flex items-center gap-1 text-[var(--ink)]" disabled={busy} onClick={run}><CloudUpload size={15} />{busy ? "Backing up…" : "Backup Now"}</button>
    </div>
  );
}

const COLORS = ["#2f9bff", "#22e6a0", "#b45cff", "#ff9f43", "#ff4f81", "#22d3ee"];
function TechForm({ initial, onDone }) {
  const [f, setF] = useState({ name: "", description: "", icon_name: "Code2", accent_color: COLORS[0], ...initial });
  const save = async () => { f.id ? await api.patch(`/technologies/${f.id}/`, f) : await api.post("/technologies/", f); onDone(); };
  return (
    <div>
      <Field label="Name"><input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoFocus /></Field>
      <Field label="Description"><textarea className="input" rows={2} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
      <Field label="Icon">
        <div className="flex gap-2">{Object.entries(ICONS).map(([k, I]) => (
          <button key={k} type="button" aria-label={k} className="btn !p-2" style={{ borderColor: f.icon_name === k ? f.accent_color : undefined }}
            onClick={() => setF({ ...f, icon_name: k })}><I size={18} /></button>))}</div>
      </Field>
      <Field label="Accent color">
        <div className="flex gap-2">{COLORS.map((c) => (
          <button key={c} type="button" aria-label={c} className="h-7 w-7 rounded-full" style={{ background: c, outline: f.accent_color === c ? "2px solid white" : "none" }}
            onClick={() => setF({ ...f, accent_color: c })} />))}</div>
      </Field>
      <button className="btn btn-primary w-full" disabled={!f.name.trim()} onClick={save}>Save technology</button>
    </div>
  );
}

function Ring({ pct, color }) {
  const r = 38, c = 2 * Math.PI * r;
  return (
    <div className="relative mx-auto h-28 w-28">
      <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90" style={{ filter: `drop-shadow(0 0 6px ${color})` }}>
        <circle cx="50" cy="50" r={r} fill="none" stroke="#ffffff14" strokeWidth="8" />
        <circle cx="50" cy="50" r={r} fill="none" stroke={color} strokeWidth="8" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - pct / 100)} style={{ transition: "stroke-dashoffset .6s" }} />
      </svg>
      <span className="absolute inset-0 grid place-items-center text-2xl font-extrabold">{pct}%</span>
    </div>
  );
}

function Shell({ children, search, setSearch }) {
  const nav = useNavigate();
  const items = [[LayoutGrid, "/dashboard", "Dashboard"], [BookOpen, "/", "Home"]];
  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 hidden h-screen w-16 flex-col items-center gap-3 border-r border-[var(--edge)] bg-[#060b18] py-4 sm:flex">
        {items.map(([I, to, l], i) => (
          <Link key={l} to={to} aria-label={l} className={"grid h-10 w-10 place-items-center rounded-xl " + (i === 0 ? "bg-[#2f6bff] shadow-[0_0_18px_#2f6bff99]" : "text-[var(--mute)] hover:text-white")}><I size={18} /></Link>
        ))}
        <button className="mt-auto text-[var(--mute)] hover:text-white" aria-label="Sign out" onClick={() => { tok.clear(); nav("/login"); }}><LogOut size={18} /></button>
      </aside>
      <div className="min-w-0 flex-1">
        <header className="flex items-center gap-4 border-b border-[var(--edge)] px-5 py-3">
          <Link to="/dashboard" className="text-xl font-extrabold"><span className="text-[#38bdf8]">We</span>Learn</Link>
          {setSearch && (
            <div className="relative max-w-md flex-1">
              <Search size={15} className="absolute left-3 top-3 text-[var(--mute)]" />
              <input className="input !pl-9" placeholder="Search technologies" value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
          )}
        </header>
        {children}
      </div>
    </div>
  );
}

function Panels({ techs }) {
  const [a, setA] = useState({ recent: [], next: [] });
  useEffect(() => { api.get("/activity/").then(setA); }, [techs]);
  const xp = techs.reduce((n, t) => n + t.counts.ALREADY_LEARNED * 50 + t.counts.TO_MASTER * 20, 0);
  const Row = ({ t }) => (
    <li className="flex items-center justify-between gap-2 py-1.5 text-sm">
      <span className="truncate"><b>{t.tech}</b> · {t.title}</span>
      <span className="rounded px-1.5 text-[10px] font-bold" style={{ color: STATUS[t.status].color, border: `1px solid ${STATUS[t.status].color}` }}>{STATUS[t.status].label}</span>
    </li>
  );
  return (
    <div className="mt-6 grid gap-4 md:grid-cols-3">
      <section className="card p-4"><h3 className="mb-2 font-semibold">Recent Activity</h3><ul>{a.recent.map((t) => <Row key={t.id} t={t} />)}</ul>{!a.recent.length && <p className="text-sm text-[var(--mute)]">Add topics to see activity.</p>}</section>
      <section className="card p-4"><h3 className="mb-2 font-semibold">Up Next</h3><ul>{a.next.map((t) => <Row key={t.id} t={t} />)}</ul>{!a.next.length && <p className="text-sm text-[var(--mute)]">Nothing queued.</p>}</section>
      <section className="card p-4"><h3 className="mb-2 font-semibold">Skill Score</h3>
        <div className="text-4xl font-extrabold text-[#22e6a0]" style={{ textShadow: "0 0 14px #22e6a0aa" }}>{xp} XP</div>
        <p className="text-sm text-[var(--mute)]">50 XP per learned topic, 20 per topic in mastery.</p></section>
    </div>
  );
}

function Dashboard() {
  const nav = useNavigate();
  const [techs, setTechs] = useState([]);
  const [modal, setModal] = useState(null);
  const [drawer, setDrawer] = useState(null);
  const [search, setSearch] = useState("");
  const load = useCallback(() => api.get("/technologies/").then(setTechs), []);
  useEffect(() => { load(); }, []);
  const shown = techs.filter((t) => t.name.toLowerCase().includes(search.toLowerCase()));
  return (
    <Shell search={search} setSearch={setSearch}>
      <div className="p-5">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-extrabold">Dashboard</h1>
          <div className="flex flex-wrap items-center gap-4">
            <BackupBar />
            <button className="btn btn-primary flex items-center gap-1" onClick={() => setModal({})}><Plus size={16} /> Add Technology / Course</button>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {shown.map((t) => {
            const Icon = ICONS[t.icon_name] || ICONS.Code2;
            const { TO_LEARN: a, TO_MASTER: b, ALREADY_LEARNED: c } = t.counts;
            const total = a + b + c, pct = total ? Math.round((c / total) * 100) : 0;
            return (
              <div key={t.id} className="neon-card cursor-pointer p-4" style={{ "--c": t.accent_color }} onClick={() => setDrawer(t)}>
                <div className="mb-3 flex items-center gap-2">
                  <h2 className="flex-1 truncate font-semibold">{t.name}</h2>
                  <Icon size={18} style={{ color: t.accent_color }} />
                  <button className="btn !p-1" aria-label="Open full screen" onClick={(e) => { e.stopPropagation(); nav(`/tech/${t.id}`); }}><Expand size={13} /></button>
                  <button className="btn !p-1" aria-label="Edit" onClick={(e) => { e.stopPropagation(); setModal(t); }}><Pencil size={13} /></button>
                  <button className="btn !p-1 text-red-400" aria-label="Delete" onClick={async (e) => { e.stopPropagation(); if (confirm(`Delete ${t.name} and all its topics?`)) { await api.del(`/technologies/${t.id}/`); load(); } }}><Trash2 size={13} /></button>
                </div>
                <Ring pct={pct} color={t.accent_color} />
                <div className="mt-3 flex items-center justify-between text-xs">
                  <span className="text-[var(--mute)]">{total} nodes</span>
                  <span className="rounded px-2 py-0.5 font-bold" style={{ color: t.accent_color, border: `1px solid ${t.accent_color}`, background: t.accent_color + "1a" }}>{pct === 100 ? "DONE" : "ACTIVE"}</span>
                </div>
                <div className="mt-2 flex justify-between text-[11px]">
                  <span style={{ color: "var(--TO_LEARN)" }}>{a} learn</span><span style={{ color: "var(--TO_MASTER)" }}>{b} master</span><span style={{ color: "var(--ALREADY_LEARNED)" }}>{c} done</span>
                </div>
              </div>
            );
          })}
        </div>
        {shown.length === 0 && <p className="py-16 text-center text-[var(--mute)]">No technologies found. Add one to start a roadmap.</p>}
        <Panels techs={techs} />
      </div>
      {modal && <Modal title={modal.id ? "Edit technology" : "Add technology / course"} onClose={() => setModal(null)}><TechForm initial={modal} onDone={() => { setModal(null); load(); }} /></Modal>}
      {drawer && (
        <div className="fixed inset-0 z-40 bg-black/60 backdrop-blur-[2px]" onClick={() => { setDrawer(null); load(); }}>
          <aside className="neon-card absolute right-0 top-0 h-full w-full max-w-2xl overflow-y-auto !rounded-none p-5" style={{ "--c": drawer.accent_color }} onClick={(e) => e.stopPropagation()}>
            <div className="mb-4 flex items-center gap-2">
              <h2 className="flex-1 text-xl font-extrabold">Learning Roadmap: <span className="font-normal text-[var(--mute)]">{drawer.name}</span></h2>
              <button className="btn !p-1.5" aria-label="Open full screen" onClick={() => nav(`/tech/${drawer.id}`)}><Expand size={16} /></button>
              <button className="btn !p-1.5" aria-label="Close" onClick={() => { setDrawer(null); load(); }}><X size={16} /></button>
            </div>
            <Workspace techId={drawer.id} compact onChange={load} />
          </aside>
        </div>
      )}
    </Shell>
  );
}

function TechPage() {
  const { id } = useParams();
  const [tech, setTech] = useState(null);
  useEffect(() => { api.get(`/technologies/${id}/`).then(setTech); }, [id]);
  return (
    <Shell>
      <div className="mx-auto max-w-6xl p-5">
        <nav className="mb-4 text-sm text-[var(--mute)]"><Link to="/dashboard" className="hover:text-white">Dashboard</Link> &gt; <span className="text-white">{tech?.name}</span></nav>
        <h1 className="mb-5 text-4xl font-extrabold">{tech?.name}</h1>
        <Workspace techId={id} />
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
