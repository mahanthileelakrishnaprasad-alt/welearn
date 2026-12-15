import { useMemo, useState } from "react";
import { Check, ChevronDown, ChevronRight, FileText, Plus } from "lucide-react";
import { buildTreeFromGraph } from "./roadmapLayout";

const STATUS_META = {
  TO_LEARN: { label: "To Learn", color: "#A78BFA" },
  TO_MASTER: { label: "In Progress", color: "#38BDF8" },
  ALREADY_LEARNED: { label: "Completed", color: "#34D399" },
};

export default function OutlineView({
  nodes,
  edges,
  statusFilter,
  selectedId,
  highlightId,
  onSelectNode,
  onCycleStatus,
  onAddChild,
  onAddRoot,
}) {
  const { roots, childrenMap, branchStats, nodeMap } = useMemo(
    () => buildTreeFromGraph(nodes, edges),
    [nodes, edges]
  );
  const [collapsed, setCollapsed] = useState({});

  const toggle = (id) => setCollapsed((prev) => ({ ...prev, [id]: !prev[id] }));
  const expandAll = () => setCollapsed({});
  const collapseAll = () => {
    const next = {};
    for (const [id, kids] of childrenMap.entries()) {
      if (kids.length) next[id] = true;
    }
    setCollapsed(next);
  };

  const matchesFilter = (id, seen = new Set()) => {
    if (statusFilter === "ALL") return true;
    if (seen.has(id)) return false;
    seen.add(id);
    const n = nodeMap.get(id);
    if (n && n.data.status === statusFilter) return true;
    return (childrenMap.get(id) || []).some((cid) => matchesFilter(cid, seen));
  };

  const renderBranch = (id, depth = 0, seen = new Set()) => {
    if (seen.has(id)) return null;
    const nextSeen = new Set(seen);
    nextSeen.add(id);
    const n = nodeMap.get(id);
    if (!n || !matchesFilter(id)) return null;

    const kids = (childrenMap.get(id) || []).filter((cid) => !nextSeen.has(cid));
    const isCollapsed = Boolean(collapsed[id]);
    const meta = STATUS_META[n.data.status] || STATUS_META.TO_LEARN;
    const stats = branchStats.get(id);
    const isSelected = String(selectedId) === String(id);
    const isHighlighted = String(highlightId) === String(id);
    const hasNotes = Boolean(n.data.notes && n.data.notes.trim());
    const directMatch = statusFilter === "ALL" || n.data.status === statusFilter;

    return (
      <div key={id} data-outline-id={id}>
        <div
          style={{ paddingLeft: `${Math.min(depth, 5) * 20 + 10}px` }}
          onClick={() => onSelectNode(id)}
          className={`group relative mb-1.5 flex min-h-[52px] cursor-pointer items-center gap-2 rounded-xl border px-3 py-2.5 transition ${
            isHighlighted
              ? "border-cyan-400 bg-cyan-500/15 shadow-[0_0_20px_-6px_#22D3EE]"
              : isSelected
                ? "border-cyan-400/70 bg-cyan-500/10"
                : "border-white/[0.06] bg-[#11141D] hover:border-white/15 hover:bg-[#151924]"
          } ${directMatch ? "" : "opacity-55"}`}
        >
          {kids.length > 0 ? (
            <button
              type="button"
              aria-label={isCollapsed ? "Expand" : "Collapse"}
              onClick={(e) => {
                e.stopPropagation();
                toggle(id);
              }}
              className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-[var(--mute)] hover:bg-white/10 hover:text-white"
            >
              {isCollapsed ? <ChevronRight size={16} /> : <ChevronDown size={16} />}
            </button>
          ) : (
            <span className="w-4 shrink-0" />
          )}

          <button
            type="button"
            title="Tap to cycle status"
            aria-label="Cycle status"
            onClick={(e) => {
              e.stopPropagation();
              onCycleStatus(id);
            }}
            className="grid h-6 w-6 shrink-0 place-items-center rounded-full border transition hover:scale-110"
            style={{
              borderColor: meta.color,
              background:
                n.data.status === "ALREADY_LEARNED"
                  ? `${meta.color}28`
                  : n.data.status === "TO_MASTER"
                    ? `${meta.color}22`
                    : "transparent",
            }}
          >
            {n.data.status === "ALREADY_LEARNED" ? (
              <Check size={12} style={{ color: meta.color }} />
            ) : (
              <span className="h-2 w-2 rounded-full" style={{ background: meta.color }} />
            )}
          </button>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="truncate text-sm font-semibold text-slate-100">{n.data.label}</span>
              {hasNotes && <FileText size={13} className="shrink-0 text-cyan-400/80" title="Has notes" />}
            </div>
            <div className="mt-0.5 flex items-center gap-2 text-xs">
              <span className="font-medium" style={{ color: meta.color }}>{meta.label}</span>
              {n.data.definition && (
                <span className="hidden truncate text-[var(--mute)] sm:inline">· {n.data.definition}</span>
              )}
            </div>
          </div>

          {stats && stats.total > 0 && (
            <span
              className={`shrink-0 rounded-full border px-2 py-0.5 font-mono text-[11px] font-semibold ${
                stats.done === stats.total
                  ? "border-emerald-400/35 bg-emerald-400/10 text-emerald-300"
                  : "border-white/10 bg-white/5 text-slate-300"
              }`}
            >
              {stats.done}/{stats.total}{stats.done === stats.total ? " done" : ""}
            </span>
          )}

          <button
            type="button"
            title="Add child topic"
            aria-label={`Add child to ${n.data.label}`}
            onClick={(e) => {
              e.stopPropagation();
              onAddChild(id);
            }}
            className="touch-target grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-white/10 bg-white/[0.03] text-slate-300 transition hover:border-cyan-400/50 hover:bg-cyan-500/15 hover:text-cyan-300"
          >
            <Plus size={15} />
          </button>
        </div>

        {kids.length > 0 && !isCollapsed && (
          <div className="relative">
            {kids.map((cid) => renderBranch(cid, depth + 1, nextSeen))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="flex h-full flex-col overflow-hidden bg-[#090B10]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] px-4 py-2.5">
        <div className="flex items-center gap-2">
          <button type="button" onClick={expandAll} className="btn !min-h-[36px] !px-2.5 !py-1 text-xs text-slate-300">
            Expand All
          </button>
          <button type="button" onClick={collapseAll} className="btn !min-h-[36px] !px-2.5 !py-1 text-xs text-slate-300">
            Collapse All
          </button>
        </div>
        <button type="button" onClick={onAddRoot} className="btn btn-primary !min-h-[38px] flex items-center gap-1.5 !px-3.5 !py-1.5 text-xs">
          <Plus size={14} /> Add Topic
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3 sm:px-5">
        {nodes.length === 0 ? (
          <div className="mx-auto mt-12 max-w-sm rounded-2xl border border-dashed border-white/10 p-8 text-center text-sm text-[var(--mute)]">
            <p className="mb-3">No topics in this roadmap yet.</p>
            <button type="button" onClick={onAddRoot} className="btn btn-primary text-xs">
              + Add First Topic
            </button>
          </div>
        ) : (
          <div className="mx-auto max-w-3xl pb-20">
            {roots.map((rid) => renderBranch(rid, 0))}
          </div>
        )}
      </div>
    </div>
  );
}
