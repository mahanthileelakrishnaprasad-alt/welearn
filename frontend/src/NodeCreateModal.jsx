import { useMemo, useState } from "react";
import { Check, GitBranch, Link2, ListTree, Search, Share2, X } from "lucide-react";
import { Modal, STATUS } from "./ui.jsx";

const STYLES = [
  ["default", "Tree / Standard", GitBranch],
  ["spine", "Timeline Step", ListTree],
  ["hub", "Radial Hub", Share2],
];

export default function NodeCreateModal({
  nodes,
  initialParentIds = [],
  initialStyle = "default",
  onSubmit,
  onClose,
}) {
  const [title, setTitle] = useState("");
  const [status, setStatus] = useState("TO_LEARN");
  const [nodeStyle, setNodeStyle] = useState(initialStyle || "default");
  const [definition, setDefinition] = useState("");
  const [notes, setNotes] = useState("");
  const [parentIds, setParentIds] = useState(() =>
    Array.from(new Set((initialParentIds || []).filter(Boolean).map(String)))
  );
  const [parentQuery, setParentQuery] = useState("");
  const [busy, setBusy] = useState(false);

  const nodeMap = useMemo(() => new Map(nodes.map((n) => [String(n.id), n])), [nodes]);

  const filteredParents = useMemo(() => {
    const q = parentQuery.trim().toLowerCase();
    return nodes.filter((n) => !q || n.data.label.toLowerCase().includes(q));
  }, [nodes, parentQuery]);

  const toggleParent = (id) => {
    const sid = String(id);
    setParentIds((prev) => (prev.includes(sid) ? prev.filter((x) => x !== sid) : [...prev, sid]));
  };

  const handleSave = async (e) => {
    e?.preventDefault?.();
    if (!title.trim() || busy) return;
    setBusy(true);
    try {
      await onSubmit({
        title: title.trim(),
        status,
        node_style: nodeStyle,
        short_definition: definition.trim(),
        detailed_notes: notes,
        parentIds,
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={parentIds.length ? "Add Connected Topic" : "Add New Topic"} onClose={onClose}>
      <form onSubmit={handleSave} className="space-y-3.5">
        {/* Title */}
        <label className="block">
          <span className="mb-1 block font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--mute)]">
            Topic Title *
          </span>
          <input
            autoFocus
            required
            className="input"
            placeholder="e.g. Decorators, List Comprehension, JWT Auth..."
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </label>

        {/* Status Pills */}
        <div>
          <span className="mb-1.5 block font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--mute)]">
            Status
          </span>
          <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-white/[0.08] bg-[#0B0E16] p-1">
            {Object.entries(STATUS).map(([k, v]) => {
              const active = status === k;
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => setStatus(k)}
                  style={active ? { borderColor: v.color, background: `${v.color}1f`, color: v.color } : undefined}
                  className={`rounded-lg border px-2 py-1.5 text-xs font-semibold transition ${
                    active ? "" : "border-transparent text-[var(--mute)] hover:text-white"
                  }`}
                >
                  {v.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Node Placement Style */}
        <div>
          <span className="mb-1.5 block font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--mute)]">
            Node Style
          </span>
          <div className="grid grid-cols-3 gap-1.5">
            {STYLES.map(([k, lbl, Icon]) => {
              const active = nodeStyle === k;
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => setNodeStyle(k)}
                  className={`flex items-center justify-center gap-1.5 rounded-xl border px-2 py-2 text-[11px] font-semibold transition ${
                    active
                      ? "border-cyan-400 bg-cyan-500/15 text-cyan-300"
                      : "border-white/10 bg-[#131824] text-slate-300 hover:border-white/25"
                  }`}
                >
                  <Icon size={13} />
                  <span className="truncate">{lbl}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Multi-Parent Selector */}
        {nodes.length > 0 && (
          <div className="rounded-xl border border-white/[0.08] bg-[#0B0E16] p-3">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--mute)]">
                <Link2 size={12} className="text-cyan-400" /> Parent Nodes ({parentIds.length})
              </span>
              {parentIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => setParentIds([])}
                  className="text-[11px] text-[var(--mute)] hover:text-white"
                >
                  Clear all
                </button>
              )}
            </div>

            {parentIds.length > 0 && (
              <div className="mb-2 flex flex-wrap gap-1.5">
                {parentIds.map((pid) => {
                  const pn = nodeMap.get(pid);
                  if (!pn) return null;
                  return (
                    <span
                      key={pid}
                      className="inline-flex items-center gap-1 rounded-full border border-cyan-400/40 bg-cyan-500/15 px-2.5 py-0.5 text-xs font-medium text-cyan-200"
                    >
                      <span className="max-w-[140px] truncate">{pn.data.label}</span>
                      <button type="button" onClick={() => toggleParent(pid)} aria-label="Remove parent" className="hover:text-white">
                        <X size={11} />
                      </button>
                    </span>
                  );
                })}
              </div>
            )}

            <div className="relative mb-2">
              <Search size={13} className="absolute left-2.5 top-2.5 text-[var(--mute)]" />
              <input
                className="input !py-1.5 !pl-8 !text-xs max-sm:!text-[16px]"
                placeholder="Search to link 1 or multiple parent topics..."
                value={parentQuery}
                onChange={(e) => setParentQuery(e.target.value)}
              />
            </div>

            <div className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto pr-1">
              {filteredParents.map((n) => {
                const sid = String(n.id);
                const on = parentIds.includes(sid);
                return (
                  <button
                    key={sid}
                    type="button"
                    onClick={() => toggleParent(sid)}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs transition ${
                      on
                        ? "border-cyan-400/60 bg-cyan-500/15 text-cyan-200"
                        : "border-white/10 bg-[#131824] text-slate-300 hover:border-white/25 hover:text-white"
                    }`}
                  >
                    {on && <Check size={11} className="text-cyan-300" />}
                    <span className="max-w-[160px] truncate">{n.data.label}</span>
                  </button>
                );
              })}
              {filteredParents.length === 0 && (
                <span className="text-xs text-[var(--mute)]">No matching topics.</span>
              )}
            </div>
          </div>
        )}

        {/* Short Definition */}
        <label className="block">
          <span className="mb-1 block font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--mute)]">
            Quick Definition (Optional)
          </span>
          <input
            className="input !text-sm max-sm:!text-[16px]"
            maxLength={300}
            placeholder="One-line summary shown on hover & popup"
            value={definition}
            onChange={(e) => setDefinition(e.target.value)}
          />
        </label>

        {/* Initial Notes */}
        <label className="block">
          <span className="mb-1 block font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--mute)]">
            Notes / Code Snippet (Optional Markdown)
          </span>
          <textarea
            rows={3}
            className="input font-mono !text-xs max-sm:!text-[16px]"
            placeholder="Key points or ```python snippet..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </label>

        {/* Submit */}
        <div className="flex items-center justify-end gap-2 border-t border-white/10 pt-3">
          <button type="button" onClick={onClose} className="btn text-xs text-slate-300">
            Cancel
          </button>
          <button type="submit" disabled={!title.trim() || busy} className="btn btn-primary text-xs">
            {busy ? "Creating…" : parentIds.length > 1 ? `Create & Link (${parentIds.length} Parents)` : "Create Topic"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
