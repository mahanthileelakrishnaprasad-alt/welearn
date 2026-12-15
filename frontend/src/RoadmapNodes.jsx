import { memo, useEffect, useRef, useState } from "react";
import {
  EdgeLabelRenderer,
  Handle,
  Position,
  getBezierPath,
  getSmoothStepPath,
  getStraightPath,
} from "reactflow";
import { ArrowLeftRight, Check, ChevronDown, FileText, Link2, Minus, Plus, X } from "lucide-react";

const STATUS_META = {
  TO_LEARN: { label: "To Learn", pill: "Pending", color: "#A78BFA" },
  TO_MASTER: { label: "In Progress", pill: "In Progress", color: "#38BDF8" },
  ALREADY_LEARNED: { label: "Completed", pill: "Completed", color: "#34D399" },
};

const PCT = { TO_LEARN: 0, TO_MASTER: 55, ALREADY_LEARNED: 100 };

function TopicNodeImpl({ id, data, selected }) {
  const meta = STATUS_META[data.status] || STATUS_META.TO_LEARN;
  const c = meta.color;
  const pct = PCT[data.status] ?? 0;
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(data.label);
  const inputRef = useRef(null);

  useEffect(() => {
    setDraft(data.label);
  }, [data.label]);

  useEffect(() => {
    if (data.autoRenameId === id) {
      setEditing(true);
      setTimeout(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
      }, 30);
    }
  }, [data.autoRenameId, id]);

  const commitRename = () => {
    setEditing(false);
    const clean = draft.trim();
    if (clean && clean !== data.label) {
      data.onRename?.(id, clean);
    } else {
      setDraft(data.label);
    }
    data.onClearAutoRename?.();
  };

  const isSpineRight = data.nodeStyle === "spine";
  const isSpineLeft = data.nodeStyle === "spine-left";
  const isSpine = isSpineRight || isSpineLeft;
  const isHub = data.nodeStyle === "hub";
  const hasNotes = Boolean(data.notes && data.notes.trim());
  const childCount = data.childCount || 0;
  const parentCount = data.parentCount || 0;
  const hiddenCount = data.hiddenCount || 0;
  const isCollapsed = Boolean(data.collapsed);
  const stats = data.branchStats;

  return (
    <div
      className={`group relative transition-opacity duration-200 ${data.dimmed ? "opacity-25" : "opacity-100"}`}
      style={{ "--g": c }}
    >
      {/* Interactive Timeline Milestone Badge — Left side (for right-side card) OR Right side (for left-side card) */}
      {isSpine && (
        <div
          className={`nodrag absolute top-1/2 z-10 flex -translate-y-1/2 items-center ${
            isSpineLeft ? "-right-[44px] flex-row-reverse" : "-left-[44px] flex-row"
          } w-[44px]`}
        >
          {/* Clickable Milestone Dot (hover reveals flip / remove micro-controls) */}
          <div className="group/spine relative flex items-center justify-center">
            <button
              type="button"
              title="Click to flip timeline side (Left ↔ Right)"
              aria-label="Flip timeline side"
              onClick={(e) => {
                e.stopPropagation();
                data.onChangeStyle?.(id, isSpineLeft ? "spine" : "spine-left");
              }}
              className="grid h-6 w-6 place-items-center rounded-full border-2 bg-[#07090F] transition hover:scale-110"
              style={{ borderColor: c, boxShadow: `0 0 12px ${c}99` }}
            >
              {data.status === "ALREADY_LEARNED" ? (
                <Check size={12} style={{ color: c }} />
              ) : (
                <span className="h-2 w-2 rounded-full" style={{ background: c }} />
              )}
            </button>

            {/* Quick Hover Actions on Milestone Dot: Flip Side & Remove Timeline */}
            <div className="pointer-events-auto absolute -top-7 left-1/2 flex -translate-x-1/2 items-center gap-0.5 rounded-full border border-white/15 bg-[#0F131D] p-0.5 opacity-0 shadow-lg transition group-hover/spine:opacity-100 group-hover:opacity-100">
              <button
                type="button"
                title="Flip Left ↔ Right"
                aria-label="Flip timeline side"
                onClick={(e) => {
                  e.stopPropagation();
                  data.onChangeStyle?.(id, isSpineLeft ? "spine" : "spine-left");
                }}
                className="grid h-4 w-4 place-items-center rounded-full text-cyan-300 hover:bg-cyan-500/20"
              >
                <ArrowLeftRight size={10} />
              </button>
              <button
                type="button"
                title="Remove timeline marker"
                aria-label="Remove timeline marker"
                onClick={(e) => {
                  e.stopPropagation();
                  data.onChangeStyle?.(id, "default");
                }}
                className="grid h-4 w-4 place-items-center rounded-full text-red-400 hover:bg-red-500/20"
              >
                <X size={10} />
              </button>
            </div>
          </div>

          {/* Short luminous arm into card edge (no double overlapping full-height bar) */}
          <div
            className="h-[2px] flex-1"
            style={{
              background: isSpineLeft
                ? `linear-gradient(270deg, ${c}, ${c}55)`
                : `linear-gradient(90deg, ${c}, ${c}55)`,
            }}
          />
        </div>
      )}

      {/* Main Studio Node Card */}
      <div
        style={{
          borderColor: selected ? "#22D3EE" : isHub ? c : `${c}88`,
          background: isHub
            ? `radial-gradient(120% 90% at 50% 0%, ${c}22, #111521 68%)`
            : `linear-gradient(175deg, ${c}10, #111521 48%, #0E121B)`,
          boxShadow: data.highlighted
            ? "0 0 0 2px #22D3EE, 0 0 36px -2px #22D3EE"
            : selected
              ? `0 0 0 1px #22D3EE88, 0 0 28px -5px ${c}`
              : isHub
                ? `0 0 0 1px ${c}55, 0 0 34px -4px ${c}88`
                : `0 12px 26px -14px rgba(0,0,0,0.9), 0 0 20px -10px ${c}aa`,
        }}
        className={`relative min-w-[190px] max-w-[238px] rounded-xl border px-3.5 py-2.5 text-sm transition-shadow ${
          data.status === "TO_MASTER" ? "node-live" : ""
        } ${isHub ? "rounded-2xl px-4 py-3" : ""}`}
      >
        {/* 4-Side Loose Handles (8px visible dot + outward-only touch target via CSS) */}
        <Handle type="source" position={Position.Top} id="top" />
        <Handle type="source" position={Position.Right} id="right" />
        <Handle type="source" position={Position.Bottom} id="bottom" />
        <Handle type="source" position={Position.Left} id="left" />

        {/* Header Row: Status cycle dot + Title + Notes button */}
        <div className="mb-1.5 flex items-start gap-2">
          <button
            type="button"
            title="Click to cycle status"
            aria-label="Cycle topic status"
            onClick={(e) => {
              e.stopPropagation();
              data.onCycleStatus?.(id);
            }}
            className="nodrag mt-1 h-3 w-3 shrink-0 rounded-full border transition hover:scale-125"
            style={{
              background: data.status === "TO_LEARN" ? "transparent" : c,
              borderColor: c,
              boxShadow: `0 0 8px ${c}99`,
            }}
          />

          <div className="min-w-0 flex-1">
            {editing ? (
              <input
                ref={inputRef}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onBlur={commitRename}
                onKeyDown={(e) => {
                  e.stopPropagation();
                  if (e.key === "Enter") commitRename();
                  if (e.key === "Escape") {
                    setDraft(data.label);
                    setEditing(false);
                    data.onClearAutoRename?.();
                  }
                }}
                onClick={(e) => e.stopPropagation()}
                className="nodrag nopan w-full rounded bg-[#161A25] px-1.5 py-0.5 text-sm font-semibold text-white outline-none ring-1 ring-cyan-400"
              />
            ) : (
              <div
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  setEditing(true);
                  setTimeout(() => {
                    inputRef.current?.focus();
                    inputRef.current?.select();
                  }, 20);
                }}
                title="Double-click to rename"
                className="line-clamp-2 cursor-text break-words font-semibold leading-snug text-slate-100"
              >
                {data.label}
              </div>
            )}
          </div>

          <button
            type="button"
            title={hasNotes ? "Open notes (documented)" : "Open notes"}
            aria-label="Open notes"
            onClick={(e) => {
              e.stopPropagation();
              data.onOpenNotes?.(id);
            }}
            className={`nodrag shrink-0 rounded-md p-1 transition ${
              hasNotes
                ? "bg-cyan-500/15 text-cyan-300 hover:bg-cyan-500/25"
                : "text-slate-500 opacity-70 hover:bg-white/10 hover:text-slate-200"
            }`}
          >
            <FileText size={13} />
          </button>
        </div>

        {/* Progress Bar (hidden when 0% pending) */}
        {pct > 0 && (
          <div className="mb-2 h-1 overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full transition-all"
              style={{ width: `${pct}%`, background: `linear-gradient(90deg, ${c}, #ffffffcc)` }}
            />
          </div>
        )}

        {/* Footer Row: Status Pill + Hub/Multi-Parent/Branch Stats + Collapse Toggle */}
        <div className="flex items-center justify-between gap-1.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className="rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold"
              style={{ color: c, background: `${c}1f` }}
            >
              {meta.pill}
            </span>
            {isHub && (
              <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wider text-slate-200">
                Hub
              </span>
            )}
            {parentCount > 1 && (
              <span
                title={`Linked from ${parentCount} parent topics`}
                className="inline-flex items-center gap-0.5 rounded bg-cyan-500/10 px-1 py-0.5 font-mono text-[9px] text-cyan-300"
              >
                <Link2 size={9} />{parentCount}
              </span>
            )}
            {stats && stats.total > 0 && !isCollapsed && (
              <span className="font-mono text-[10px] text-[var(--mute)]">
                {stats.done}/{stats.total}
              </span>
            )}
          </div>

          {childCount > 0 && (
            <button
              type="button"
              title={isCollapsed ? `Expand ${hiddenCount} hidden topics` : "Collapse branch"}
              aria-label={isCollapsed ? "Expand branch" : "Collapse branch"}
              onClick={(e) => {
                e.stopPropagation();
                data.onToggleCollapse?.(id);
              }}
              className={`nodrag flex items-center gap-0.5 rounded-md border px-1.5 py-0.5 font-mono text-[10px] font-semibold transition ${
                isCollapsed
                  ? "border-cyan-400/50 bg-cyan-500/15 text-cyan-300 hover:bg-cyan-500/25"
                  : "border-white/10 bg-white/5 text-slate-400 hover:border-white/25 hover:text-white"
              }`}
            >
              {isCollapsed ? (
                <>
                  <ChevronDown size={11} />+{hiddenCount}
                </>
              ) : (
                <Minus size={10} />
              )}
            </button>
          )}
        </div>

        {/* Hover '+' Quick Spawn & Arrange Trigger (placed on opposite side of spine-left dot so they never overlap) */}
        <button
          type="button"
          title="Add child, timeline step, multi-branch, or arrange"
          aria-label="Spawn or arrange branch"
          onClick={(e) => {
            e.stopPropagation();
            data.onOpenSpawnMenu?.(id, e);
          }}
          className={`nodrag absolute top-1/2 z-10 grid h-6 w-6 -translate-y-1/2 place-items-center rounded-full border border-cyan-400/70 bg-[#0F131D] text-cyan-300 opacity-90 shadow-[0_0_12px_rgba(34,211,238,0.45)] transition hover:scale-110 hover:bg-cyan-400 hover:text-[#07090F] sm:opacity-0 sm:group-hover:opacity-100 ${
            isSpineLeft ? "-left-3" : "-right-3"
          }`}
        >
          <Plus size={13} />
        </button>
      </div>
    </div>
  );
}

function HybridEdgeImpl({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  data = {},
  selected,
  markerEnd,
}) {
  const effectiveType =
    data.edgeType && data.edgeType !== "default" ? data.edgeType : (data.defaultEdgeType || "bezier");
  const isAnimated =
    !data.lite && (data.animated !== null && data.animated !== undefined ? data.animated : Boolean(data.defaultAnimated));
  const srcColor = data.sourceColor || "#38BDF8";
  const tgtColor = data.targetColor || data.strokeColor || "#38BDF8";
  const gradId = `wl-edge-grad-${String(id).replace(/[^a-zA-Z0-9_-]/g, "")}`;

  const params = { sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition };
  let edgePath = "";
  let labelX = 0;
  let labelY = 0;

  if (effectiveType === "smoothstep" || effectiveType === "spine") {
    [edgePath, labelX, labelY] = getSmoothStepPath({ ...params, borderRadius: 18 });
  } else if (effectiveType === "straight") {
    [edgePath, labelX, labelY] = getStraightPath(params);
  } else {
    [edgePath, labelX, labelY] = getBezierPath({ ...params, curvature: 0.36 });
  }

  const strokeRef = selected ? "#F472B6" : data.lite ? tgtColor : `url(#${gradId})`;
  const dimmed = Boolean(data.dimmed);

  return (
    <g className="react-flow__edge">
      {!data.lite && (
        <defs>
          <linearGradient
            id={gradId}
            gradientUnits="userSpaceOnUse"
            x1={sourceX}
            y1={sourceY}
            x2={targetX}
            y2={targetY}
          >
            <stop offset="0%" stopColor={srcColor} stopOpacity="0.95" />
            <stop offset="50%" stopColor={tgtColor} stopOpacity="1" />
            <stop offset="100%" stopColor={tgtColor} stopOpacity="0.98" />
          </linearGradient>
        </defs>
      )}

      {/* Wide invisible hit target for easy click / double-click */}
      <path
        d={edgePath}
        fill="none"
        stroke="transparent"
        strokeWidth={18}
        className="react-flow__edge-interaction"
      />

      {/* Outer Ambient Neon Glow Halo */}
      <path
        d={edgePath}
        fill="none"
        stroke={strokeRef}
        strokeWidth={selected ? 10 : 7}
        strokeLinecap="round"
        className="edge-halo"
        style={{
          display: data.lite && !selected ? "none" : undefined,
          opacity: dimmed ? 0.03 : selected ? 0.36 : 0.16,
          pointerEvents: "none",
        }}
      />

      {/* Crisp Luminous Inner Core Cable */}
      <path
        id={id}
        d={edgePath}
        fill="none"
        markerEnd={markerEnd}
        className="react-flow__edge-path"
        style={{
          stroke: strokeRef,
          strokeWidth: selected ? 2.8 : 2.2,
          strokeLinecap: "round",
          strokeDasharray: isAnimated ? "8 6" : "none",
          animation: isAnimated ? "dashFlow 1s linear infinite" : "none",
          opacity: dimmed ? 0.14 : 0.94,
        }}
      />

      {/* Traveling Glowing Energy Pulse Bead on selected animated connection */}
      {isAnimated && selected && !dimmed && edgePath && (
        <g style={{ pointerEvents: "none" }}>
          <circle r={4.2} fill="#F472B6" opacity="0.85">
            <animateMotion dur="2.2s" repeatCount="indefinite" path={edgePath} />
          </circle>
          <circle r="1.4" fill="#FFFFFF" opacity="0.95">
            <animateMotion dur="2.2s" repeatCount="indefinite" path={edgePath} />
          </circle>
        </g>
      )}

      {/* Anchor Terminal Dots */}
      {!dimmed && (selected || !data.lite) && (
        <>
          <circle cx={sourceX} cy={sourceY} r="2.6" fill={selected ? "#F472B6" : srcColor} opacity="0.8" style={{ pointerEvents: "none" }} />
          <circle cx={targetX} cy={targetY} r="2.6" fill={selected ? "#F472B6" : tgtColor} opacity="0.9" style={{ pointerEvents: "none" }} />
        </>
      )}

      {/* Editable Pill Edge Label */}
      {data.label && (
        <EdgeLabelRenderer>
          <div
            style={{
              position: "absolute",
              transform: `translate(-50%, -50%) translate(${labelX}px,${labelY}px)`,
              pointerEvents: "all",
            }}
            onDoubleClick={(e) => {
              e.stopPropagation();
              data.onEditLabel?.(id, e);
            }}
            onClick={(e) => {
              e.stopPropagation();
              data.onSelectEdge?.(id, e);
            }}
            title="Double-click to edit label"
            className={`nodrag nopan cursor-pointer rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold shadow-lg transition ${
              selected
                ? "border-pink-400 bg-pink-500/20 text-pink-200"
                : "border-white/15 bg-[#0F131D]/92 text-slate-100 hover:border-cyan-400/70"
            }`}
          >
            {data.label}
          </div>
        </EdgeLabelRenderer>
      )}
    </g>
  );
}

export const TopicNode = memo(TopicNodeImpl);
export const HybridEdge = memo(HybridEdgeImpl);
