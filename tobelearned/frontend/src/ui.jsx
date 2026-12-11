import { X, Code2, Database, Atom, Server, Terminal, BookOpen } from "lucide-react";
export const ICONS = { Code2, Database, Atom, Server, Terminal, BookOpen };
export const STATUS = {
  TO_LEARN: { label: "To Learn", color: "var(--TO_LEARN)" },
  TO_MASTER: { label: "To Master", color: "var(--TO_MASTER)" },
  ALREADY_LEARNED: { label: "Already Learned", color: "var(--ALREADY_LEARNED)" },
};
export function Modal({ title, onClose, children }) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4" onMouseDown={onClose}>
      <div className="card w-full max-w-md p-5" onMouseDown={(e) => e.stopPropagation()}>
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
