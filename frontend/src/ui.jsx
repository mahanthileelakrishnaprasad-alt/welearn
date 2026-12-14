import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { createContext, useCallback, useContext, useEffect, useRef } from "react";
import { DndContext, MouseSensor, TouchSensor, closestCenter, useSensor, useSensors } from "@dnd-kit/core";
import { SortableContext, arrayMove, rectSortingStrategy, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { X, Code2, Database, Atom, Server, Terminal, BookOpen } from "lucide-react";
export const ICONS = { Code2, Database, Atom, Server, Terminal, BookOpen };
export const STATUS = {
  TO_LEARN: { label: "To Learn", color: "var(--TO_LEARN)" },
  TO_MASTER: { label: "To Master", color: "var(--TO_MASTER)" },
  ALREADY_LEARNED: { label: "Already Learned", color: "var(--ALREADY_LEARNED)" },
};
export function Modal({ title, onClose, children }) {
  useBackClose(onClose);
  return (
    <div className="fixed inset-0 z-[80] grid place-items-center fade-in bg-black/60 p-4 backdrop-blur-sm" onMouseDown={onClose}>
      <div className="panel pop max-h-[90vh] w-full max-w-md overflow-y-auto p-5" onMouseDown={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-semibold">{title}</h3>
          <button className="btn !p-1" onClick={onClose} aria-label="Close"><X size={16} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}
export const Field = ({ label, children }) => (
  <label className="mb-3 block text-sm"><span className="mb-1 block text-[var(--mute)]">{label}</span>{children}</label>
);
export function StatusSelect({ value, onChange }) {
  return (
    <select className="input" value={value} onChange={(e) => onChange(e.target.value)}>
      {Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
    </select>
  );
}
// Shared create/edit form for a topic (list view + roadmap inspector).
import { useState } from "react";
export function TopicForm({ initial, onSave, onDelete, saveLabel = "Save topic" }) {
  const [f, setF] = useState({ title: "", status: "TO_LEARN", short_definition: "", detailed_notes: "", ...initial });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return (
    <div>
      <Field label="Title"><input className="input" value={f.title} onChange={set("title")} autoFocus /></Field>
      <Field label="Status"><StatusSelect value={f.status} onChange={(v) => setF({ ...f, status: v })} /></Field>
      <Field label="Hover definition"><input className="input" maxLength={300} value={f.short_definition} onChange={set("short_definition")} /></Field>
      <Field label="Detailed notes"><textarea className="input" rows={4} value={f.detailed_notes} onChange={set("detailed_notes")} /></Field>
      <div className="flex justify-between gap-2">
        {onDelete ? <button className="btn text-red-400" onClick={onDelete}>Delete</button> : <span />}
        <button className="btn btn-primary" disabled={!f.title.trim()} onClick={() => onSave(f)}>{saveLabel}</button>
      </div>
    </div>
  );
}

// ---- toasts ----
const ToastCtx = createContext(() => {});
export const useToast = () => useContext(ToastCtx);
export function ToastProvider({ children }) {
  const [list, setList] = useState([]);
  const push = useCallback((msg, kind = "ok") => {
    const id = Math.random();
    setList((l) => [...l, { id, msg, kind }]);
    setTimeout(() => setList((l) => l.filter((x) => x.id !== id)), 3200);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed bottom-20 right-4 z-[90] flex flex-col gap-2 sm:bottom-4" role="status">
        {list.map((t) => (
          <div key={t.id} className="glass pop px-4 py-2.5 text-sm" style={{ borderColor: t.kind === "err" ? "#F87171" : "#34D399", boxShadow: `0 0 18px -8px ${t.kind === "err" ? "#F87171" : "#34D399"}` }}>
            {t.msg}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

// ---- touch-and-hold / click-and-drag reordering ----
export function SortableList({ ids, onReorder, strategy = "list", children }) {
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }));
  const end = ({ active, over }) => {
    if (!over || active.id === over.id) return;
    onReorder(arrayMove(ids, ids.indexOf(active.id), ids.indexOf(over.id)));
  };
  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={end}>
      <SortableContext items={ids} strategy={strategy === "grid" ? rectSortingStrategy : verticalListSortingStrategy}>{children}</SortableContext>
    </DndContext>
  );
}
export function Sortable({ id, as: Tag = "div", disabled, className = "", style, onClick, children }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id, disabled });
  const dragged = useRef(false), endAt = useRef(0);
  useEffect(() => {
    if (isDragging) dragged.current = true;
    else if (dragged.current) { dragged.current = false; endAt.current = Date.now(); }
  }, [isDragging]);
  return (
    <Tag ref={setNodeRef} data-sid={id} {...attributes} {...listeners} role={Tag === "li" ? "listitem" : attributes.role}
      className={`select-none ${className} ${isDragging ? "ring-2 ring-[#22D3EE]/60" : ""}`}
      style={{ ...style, transform: CSS.Transform.toString(transform), transition, zIndex: isDragging ? 30 : undefined, opacity: isDragging ? 0.9 : 1, WebkitTouchCallout: "none" }}
      onClick={(e) => { if (Date.now() - endAt.current < 300) return; onClick?.(e); }}>
      {children}
    </Tag>
  );
}

// ---- back button: overlays become real history steps ----
// Drawer / roadmap live in the URL (?t=3, ?map=1): back closes them one step at a time.
export function useOverlayParam(key) {
  const [sp, setSp] = useSearchParams();
  const loc = useLocation();
  const nav = useNavigate();
  const edit = (fn) => setSp((p) => { const n = new URLSearchParams(p); fn(n); return n; }, { state: { ov: key } });
  const open = (v) => edit((n) => n.set(key, v));
  const close = () => {
    if (loc.state?.ov === key) nav(-1);
    else setSp((p) => { const n = new URLSearchParams(p); n.delete(key); return n; }, { replace: true });
  };
  return [sp.get(key), open, close];
}
// Modals: push a history entry while open; back closes only the top-most modal.
const stack = [];
let skip = 0;
if (typeof window !== "undefined") {
  window.addEventListener("popstate", () => {
    if (skip > 0) { skip--; return; }
    const h = stack.pop(); if (h) h();
  });
}
function useBackClose(onClose) {
  const ref = useRef(onClose); ref.current = onClose;
  useEffect(() => {
    const h = () => ref.current();
    window.history.pushState({ ...window.history.state, __ov: 1 }, "");
    stack.push(h);
    return () => {
      const i = stack.indexOf(h);
      if (i < 0) return;
      stack.splice(i, 1);
      if (window.history.state?.__ov) { skip++; window.history.back(); }
    };
  }, []);
}
