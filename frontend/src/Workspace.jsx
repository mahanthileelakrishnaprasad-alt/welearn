import { useCallback, useEffect, useState } from "react";
import { Plus, Search } from "lucide-react";
import { api } from "./api";
import { Modal, STATUS, TopicForm } from "./ui.jsx";
import Roadmap from "./Roadmap.jsx";

function TopicList({ techId, status, onChange }) {
  const [topics, setTopics] = useState([]);
  const [q, setQ] = useState("");
  const [modal, setModal] = useState(null);
  const base = `/technologies/${techId}/topics/`;
  const load = useCallback(() => api.get(base).then(setTopics), [base]);
  useEffect(() => { load(); }, [load]);
  const done = () => { setModal(null); load(); onChange?.(); };
  const rows = topics.filter((t) => t.status === status && t.title.toLowerCase().includes(q.toLowerCase()));
  return (
    <div>
      <div className="mb-3 flex gap-2">
        <div className="relative flex-1">
          <Search size={15} className="absolute left-3 top-3 text-[var(--mute)]" />
          <input className="input !pl-9" placeholder="Search topics" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <button className="btn btn-primary flex items-center gap-1" onClick={() => setModal({})}><Plus size={16} /> Add topic</button>
      </div>
      {rows.length === 0 && <p className="py-8 text-center text-[var(--mute)]">Nothing here yet. Add a topic to get started.</p>}
      <ul className="space-y-2">
        {rows.map((t) => (
          <li key={t.id} className="card flex flex-wrap items-center gap-2 p-3">
            <div className="min-w-0 flex-1">
              <div className="font-semibold">{t.title}</div>
              {t.short_definition && <div className="text-sm text-[var(--mute)]">{t.short_definition}</div>}
            </div>
            {Object.entries(STATUS).filter(([k]) => k !== status).map(([k, v]) => (
              <button key={k} className="btn !px-2 !py-1 text-xs" style={{ color: v.color }}
                onClick={async () => { await api.patch(`${base}${t.id}/`, { status: k }); done(); }}>Move to {v.label}</button>
            ))}
            <button className="btn !px-2 !py-1 text-xs" onClick={() => setModal(t)}>Edit</button>
          </li>
        ))}
      </ul>
      {modal && (
        <Modal title={modal.id ? "Edit topic" : "Add topic"} onClose={() => setModal(null)}>
          <TopicForm initial={modal.id ? modal : { status }}
            onSave={async (f) => { modal.id ? await api.patch(`${base}${modal.id}/`, f) : await api.post(base, f); done(); }}
            onDelete={modal.id && (async () => { await api.del(`${base}${modal.id}/`); done(); })} />
        </Modal>
      )}
    </div>
  );
}

export default function Workspace({ techId, compact, onChange }) {
  const tabs = [...Object.keys(STATUS), "ROADMAP"];
  const [tab, setTab] = useState("TO_LEARN");
  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-1 border-b border-[var(--edge)]">
        {tabs.map((k) => (
          <button key={k} onClick={() => setTab(k)} className="-mb-px px-3 py-2 text-sm font-semibold"
            style={{ borderBottom: `2px solid ${tab === k ? (STATUS[k]?.color ?? "#38bdf8") : "transparent"}`,
                     color: tab === k ? "var(--ink)" : "var(--mute)" }}>
            {k === "ROADMAP" ? "Roadmap" : STATUS[k].label}
          </button>
        ))}
      </div>
      {tab === "ROADMAP" ? <Roadmap techId={techId} /> : <TopicList key={tab} techId={techId} status={tab} onChange={onChange} />}
    </div>
  );
}
