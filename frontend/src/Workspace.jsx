import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2, FileText, GripVertical, Inbox, Pencil, Plus, Search } from "lucide-react";
import { api } from "./api";
import { Modal, Sortable, SortableList, STATUS, TopicForm, useOverlayParam, useToast } from "./ui.jsx";
const Roadmap = lazy(() => import("./Roadmap.jsx"));

const MOVE = {
  TO_LEARN: [ArrowLeft, "Move to To Learn"],
  TO_MASTER: [ArrowRight, "Move to To Master"],
  ALREADY_LEARNED: [CheckCircle2, "Mark as Already Learned"],
};
const ib = "touch-target btn !min-h-[34px] !min-w-[34px] !p-1.5 border-transparent bg-white/5 hover:bg-white/10 grid place-items-center";

function TopicList({ techId, status, onChange, highlightId, reloadKey }) {
  const [topics, setTopics] = useState([]);
  const [q, setQ] = useState("");
  const [modal, setModal] = useState(null);
  const [hl, setHl] = useState(null);
  const seen = useRef(false);
  const toast = useToast();
  const base = `/technologies/${techId}/topics/`;
  const load = useCallback(() => api.get(base).then(setTopics), [base]);

  useEffect(() => { load(); }, [load, reloadKey]);

  useEffect(() => {
    if (seen.current || !highlightId || !topics.some((t) => String(t.id) === String(highlightId) && t.status === status)) return;
    seen.current = true;
    setHl(highlightId);
    setTimeout(() => document.querySelector(`[data-sid="${highlightId}"]`)?.scrollIntoView({ block: "center", behavior: "smooth" }), 80);
    setTimeout(() => setHl(null), 2600);
  }, [topics, highlightId, status]);

  const reorder = async (ids) => {
    setTopics((prev) => {
      const m = new Map(prev.map((t) => [t.id, t]));
      const it = ids.values();
      return prev.map((t) => (t.status === status ? m.get(it.next().value) : t));
    });
    try {
      await api.post(`${base}reorder/`, { ids });
    } catch (e) {
      toast(e.message, "err");
      load();
    }
  };

  const done = () => {
    setModal(null);
    load();
    onChange?.();
  };

  const rows = topics.filter((t) => t.status === status && t.title.toLowerCase().includes(q.toLowerCase()));

  return (
    <div>
      <div className="mb-3 flex gap-2">
        <div className="relative flex-1">
          <Search size={15} className="absolute left-3 top-3 text-[var(--mute)]" />
          <input className="input !pl-9" placeholder="Search topics" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <button className="btn btn-primary flex shrink-0 items-center gap-1" onClick={() => setModal({})}>
          <Plus size={16} /> Add topic
        </button>
      </div>
      {rows.length === 0 && (
        <div className="grid place-items-center gap-2 rounded-xl border border-dashed border-white/10 py-10 text-center text-[var(--mute)]">
          <Inbox size={28} />
          <span>Nothing here yet. Add a topic to get started.</span>
        </div>
      )}
      <SortableList ids={rows.map((r) => r.id)} onReorder={reorder}>
        <ul className="space-y-2">
          {rows.map((t) => (
            <Sortable
              as="li"
              key={t.id}
              id={t.id}
              disabled={!!q}
              className={`card group relative flex items-center gap-2 p-3 pl-6 transition ${
                String(hl) === String(t.id) ? "!border-cyan-400/70" : "hover:border-white/15"
              }`}
            >
              <GripVertical size={14} className="absolute left-1.5 top-1/2 -translate-y-1/2 text-slate-500 opacity-60 sm:opacity-0 sm:group-hover:opacity-100" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <div className="line-clamp-2 break-words font-semibold leading-snug" title={t.title}>{t.title}</div>
                  {t.detailed_notes && t.detailed_notes.trim() && (
                    <FileText size={12} className="shrink-0 text-cyan-400/80" title="Has notes" />
                  )}
                </div>
                {t.short_definition && (
                  <div className="truncate text-sm text-[var(--mute)]" title={t.short_definition}>{t.short_definition}</div>
                )}
              </div>
              <div className="flex shrink-0 gap-1">
                {Object.entries(STATUS)
                  .filter(([k]) => k !== status)
                  .map(([k, v]) => {
                    const [I, label] = MOVE[k];
                    return (
                      <button
                        key={k}
                        className={ib}
                        title={label}
                        aria-label={label}
                        style={{ color: v.color }}
                        onClick={async () => {
                          await api.patch(`${base}${t.id}/`, { status: k });
                          toast(`Moved to ${v.label}`);
                          done();
                        }}
                      >
                        <I size={15} />
                      </button>
                    );
                  })}
                <button className={ib} title="Edit topic" aria-label="Edit topic" onClick={() => setModal(t)}>
                  <Pencil size={15} />
                </button>
              </div>
            </Sortable>
          ))}
        </ul>
      </SortableList>
      {modal && (
        <Modal title={modal.id ? "Edit topic" : "Add topic"} onClose={() => setModal(null)}>
          <TopicForm
            initial={modal.id ? modal : { status }}
            onSave={async (f) => {
              modal.id ? await api.patch(`${base}${modal.id}/`, f) : await api.post(base, f);
              toast(modal.id ? "Topic updated" : "Topic added");
              done();
            }}
            onDelete={
              modal.id &&
              (async () => {
                await api.del(`${base}${modal.id}/`);
                toast("Topic deleted");
                done();
              })
            }
          />
        </Modal>
      )}
    </div>
  );
}

export default function Workspace({ techId, title, onChange, initialStatus, highlightId }) {
  const tabs = [...Object.keys(STATUS), "ROADMAP"];
  const [tab, setTab] = useState(STATUS[initialStatus] ? initialStatus : "TO_LEARN");
  const [mapV, openMap, closeMap] = useOverlayParam("map");
  const [reloadKey, setReloadKey] = useState(0);
  const map = !!mapV;

  const handleRoadmapChange = () => {
    setReloadKey((k) => k + 1);
    onChange?.();
  };

  return (
    <div>
      <div className="scrollbar-none mb-4 flex gap-1 overflow-x-auto overflow-y-hidden whitespace-nowrap border-b border-white/10">
        {tabs.map((k) => {
          const on = k === "ROADMAP" ? map : tab === k;
          const col = STATUS[k]?.color ?? "#38BDF8";
          return (
            <button
              key={k}
              onClick={() => (k === "ROADMAP" ? openMap("1") : setTab(k))}
              className="-mb-px px-3 py-2 text-sm font-semibold transition-colors"
              style={{
                borderBottom: `2px solid ${on ? col : "transparent"}`,
                textShadow: on ? `0 0 14px ${col}88` : "none",
                color: on ? "var(--ink)" : "var(--mute)",
              }}
            >
              {k === "ROADMAP" ? "Roadmap" : STATUS[k].label}
            </button>
          );
        })}
      </div>
      <TopicList key={tab} techId={techId} status={tab} onChange={onChange} highlightId={highlightId} reloadKey={reloadKey} />
      {map && (
        <Suspense fallback={<div className="fixed inset-0 z-[55] grid place-items-center bg-[#090B10] font-mono text-sm text-[var(--mute)]">Loading roadmap…</div>}>
          <Roadmap techId={techId} title={title} onClose={closeMap} onChange={handleRoadmapChange} />
        </Suspense>
      )}
    </div>
  );
}
