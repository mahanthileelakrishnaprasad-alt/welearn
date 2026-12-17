import { memo, useEffect, useRef, useState } from "react";
import {
  EdgeLabelRenderer,
  Handle,
  Position,
  getBezierPath,
  getSmoothStepPath,
  getStraightPath,
  useReactFlow,
} from "reactflow";
import { Check, ChevronDown, FileText, Link2, Minus, Plus, Trash2, X } from "lucide-react";
import { BLOCK_COLORS } from "./nodeShapes.jsx";

const STATUS_META = {
  TO_LEARN: { label: "To Learn", pill: "Pending", color: "#A78BFA" },
  TO_MASTER: { label: "In Progress", pill: "In Progress", color: "#38BDF8" },
  ALREADY_LEARNED: { label: "Completed", pill: "Completed", color: "#34D399" },
};

const PCT = { TO_LEARN: 0, TO_MASTER: 55, ALREADY_LEARNED: 100 };

function buildSpineGeometry(sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition) {
  const isVerticalStart = sourcePosition === Position.Bottom || sourcePosition === Position.Top;

  if (isVerticalStart) {
    if (targetPosition === Position.Left && sourceX < targetX - 22) {
      const edgePath = `M ${sourceX} ${sourceY} L ${sourceX} ${targetY} L ${targetX} ${targetY}`;
      return { edgePath, dotX: sourceX, dotY: targetY, labelX: (sourceX + targetX) / 2, labelY: targetY - 14 };
    }
    if (targetPosition === Position.Right && sourceX > targetX + 22) {
      const edgePath = `M ${sourceX} ${sourceY} L ${sourceX} ${targetY} L ${targetX} ${targetY}`;
      return { edgePath, dotX: sourceX, dotY: targetY, labelX: (sourceX + targetX) / 2, labelY: targetY - 14 };
    }
    if (Math.abs(targetX - sourceX) <= 28) {
      const mx = (sourceX + targetX) / 2;
      const my = (sourceY + targetY) / 2;
      const edgePath = `M ${sourceX} ${sourceY} L ${targetX} ${targetY}`;
      return { edgePath, dotX: mx, dotY: my, labelX: mx + 34, labelY: my };
    }
    const midY = sourceY + (targetY - sourceY) * 0.5;
    const edgePath = `M ${sourceX} ${sourceY} L ${sourceX} ${midY} L ${targetX} ${midY} L ${targetX} ${targetY}`;
    const mx = (sourceX + targetX) / 2;
    return { edgePath, dotX: mx, dotY: midY, labelX: mx, labelY: midY - 22 };
  }

  if (Math.abs(targetY - sourceY) <= 24) {
    const mx = (sourceX + targetX) / 2;
    const my = (sourceY + targetY) / 2;
    const edgePath = `M ${sourceX} ${sourceY} L ${targetX} ${targetY}`;
    return { edgePath, dotX: mx, dotY: my, labelX: mx, labelY: my - 22 };
  }
  const midX = sourceX + (targetX - sourceX) * 0.45;
  const edgePath = `M ${sourceX} ${sourceY} L ${midX} ${sourceY} L ${midX} ${targetY} L ${targetX} ${targetY}`;
  return { edgePath, dotX: midX, dotY: targetY, labelX: (midX + targetX) / 2, labelY: targetY - 14 };
}

function TopicNodeImpl({ id, data, selected }) {
  const meta = STATUS_META[data.status] || STATUS_META.TO_LEARN;
  const statusColor = meta.color;
  const c = data.nodeColor || statusColor;
  const pct = PCT[data.status] ?? 0;
  const shape = data.nodeShape || "rect";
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

  const isSpineLeft = data.nodeStyle === "spine-left";
  const isSpine = data.nodeStyle === "spine" || isSpineLeft;
  const isHub = data.nodeStyle === "hub";
  const hasNotes = Boolean(data.notes && data.notes.trim());
  const childCount = data.childCount || 0;
  const parentCount = data.parentCount || 0;
  const hiddenCount = data.hiddenCount || 0;
  const isCollapsed = Boolean(data.collapsed);
  const stats = data.branchStats;
  const showFallbackSpineDot = isSpine && parentCount === 0;

  const isCircle = shape === "circle";
  const isDiamond = shape === "diamond";
  const isHex = shape === "hexagon";
  const isBevel = shape === "bevel";
  const isPill = shape === "pill";
  const isNote = shape === "note";
  const isSvgFramed = isHex || isDiamond || isBevel;

  const borderColor = selected ? "#22D3EE" : isHub ? c : `${c}aa`;
  const cardGlow = data.highlighted
    ? "0 0 0 2px #22D3EE, 0 0 36px -2px #22D3EE"
    : selected
      ? `0 0 0 1px #22D3EE88, 0 0 28px -5px ${c}`
      : isHub
        ? `0 0 0 1px ${c}55, 0 0 34px -4px ${c}88`
        : `0 12px 26px -14px rgba(0,0,0,0.9), 0 0 20px -10px ${c}aa`;

  const renderTitle = (centered = false) =>
    editing ? (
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
        className={`nodrag nopan w-full rounded bg-[#161A25] px-1.5 py-0.5 text-sm font-semibold text-white outline-none ring-1 ring-cyan-400 ${
          centered ? "text-center text-xs" : ""
        }`}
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
        className={`cursor-text break-words font-semibold leading-snug text-slate-100 ${
          centered ? "line-clamp-3 text-center text-xs" : "line-clamp-2"
        }`}
      >
        {data.label}
      </div>
    );

  const isCompactCentered = isCircle || isDiamond;

  return (
    <div
      className={`group relative transition-opacity duration-200 ${data.dimmed ? "opacity-25" : "opacity-100"} ${
        data.highlighted ? "node-ping" : ""
      } ${data.justCompleted ? "complete-pop" : ""}`}
      style={{ "--g": c }}
    >
      {showFallbackSpineDot && (
        <div
          className={`nodrag absolute top-1/2 z-10 flex w-[40px] -translate-y-1/2 items-center ${
            isSpineLeft ? "-right-[40px] flex-row-reverse" : "-left-[40px] flex-row"
          }`}
        >
          <button
            type="button"
            title="Click to remove timeline marker"
            onClick={(e) => {
              e.stopPropagation();
              data.onChangeStyle?.(id, "default");
            }}
            className="grid h-6 w-6 shrink-0 place-items-center rounded-full border-2 bg-[#07090F] transition hover:scale-110"
            style={{ borderColor: c, boxShadow: `0 0 12px ${c}99` }}
          >
            {data.status === "ALREADY_LEARNED" ? (
              <Check size={12} style={{ color: c }} />
            ) : (
              <span className="h-2 w-2 rounded-full" style={{ background: c }} />
            )}
          </button>
          <div className="h-[2px] flex-1" style={{ background: c, opacity: 0.75 }} />
        </div>
      )}

      <div
        style={
          isSvgFramed
            ? {
                filter: data.highlighted
                  ? "drop-shadow(0 0 10px rgba(34,211,238,0.85))"
                  : selected
                    ? `drop-shadow(0 0 10px ${c}aa)`
                    : "drop-shadow(0 8px 16px rgba(0,0,0,0.65))",
              }
            : {
                borderColor,
                borderLeftColor: isNote ? c : borderColor,
                background: isNote
                  ? `linear-gradient(155deg, ${c}1e, #151822 52%, #11131C)`
                  : isHub || isCircle
                    ? `radial-gradient(110% 95% at 50% 10%, ${c}28, #111521 68%)`
                    : `linear-gradient(175deg, ${c}14, #111521 48%, #0E121B)`,
                boxShadow: cardGlow,
              }
        }
        className={`relative text-sm transition-all duration-200 ${
          data.status === "TO_MASTER" && !isSvgFramed ? "node-live" : ""
        } ${
          isCircle
            ? "flex h-[118px] w-[118px] flex-col items-center justify-center rounded-full border-2 p-3 text-center"
            : isDiamond
              ? "flex h-[132px] w-[176px] flex-col items-center justify-center px-8 py-5 text-center"
              : isHex
                ? "min-w-[208px] max-w-[248px] px-7 py-3"
                : isBevel
                  ? "min-w-[196px] max-w-[240px] px-4 py-2.5"
                  : isPill
                    ? "min-w-[194px] max-w-[244px] rounded-full border px-5 py-2.5"
                    : isNote
                      ? "min-w-[192px] max-w-[240px] rounded-r-xl rounded-bl-xl border border-l-4 px-3.5 py-2.5"
                      : `min-w-[190px] max-w-[238px] border px-3.5 py-2.5 ${isHub ? "rounded-2xl px-4 py-3" : "rounded-xl"}`
        }`}
      >
        {isSvgFramed && (
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 h-full w-full"
          >
            <polygon
              points={
                isHex
                  ? "11,2 89,2 99,50 89,98 11,98 1,50"
                  : isDiamond
                    ? "50,2 98,50 50,98 2,50"
                    : "7,2 93,2 98,16 98,84 93,98 7,98 2,84 2,16"
              }
              fill="#111521"
              stroke={borderColor}
              strokeWidth={selected ? 2.4 : 1.7}
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
            <polygon
              points={
                isHex
                  ? "11,2 89,2 99,50 89,98 11,98 1,50"
                  : isDiamond
                    ? "50,2 98,50 50,98 2,50"
                    : "7,2 93,2 98,16 98,84 93,98 7,98 2,84 2,16"
              }
              fill={c}
              fillOpacity={isHub ? 0.14 : 0.08}
            />
          </svg>
        )}

        {isNote && (
          <svg viewBox="0 0 18 18" className="pointer-events-none absolute right-0 top-0 h-4 w-4">
            <path d="M0 0 L18 18 L0 18 Z" fill={c} fillOpacity="0.28" />
          </svg>
        )}

        <Handle type="source" position={Position.Top} id="top" />
        <Handle type="source" position={Position.Right} id="right" />
        <Handle type="source" position={Position.Bottom} id="bottom" />
        <Handle type="source" position={Position.Left} id="left" />

        {isCompactCentered ? (
          <div className="relative z-10 flex w-full flex-col items-center gap-1">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                title="Click to cycle status"
                aria-label="Cycle topic status"
                onClick={(e) => {
                  e.stopPropagation();
                  data.onCycleStatus?.(id);
                }}
                className="nodrag h-2.5 w-2.5 rounded-full border transition-transform hover:scale-125"
                style={{
                  background: data.status === "TO_LEARN" ? "transparent" : statusColor,
                  borderColor: statusColor,
                  boxShadow: `0 0 6px ${statusColor}99`,
                }}
              />
              <button
                type="button"
                title={hasNotes ? "Open notes (documented)" : "Open notes"}
                aria-label="Open notes"
                onClick={(e) => {
                  e.stopPropagation();
                  data.onOpenNotes?.(id);
                }}
                className={`nodrag rounded p-0.5 transition ${
                  hasNotes ? "text-cyan-300" : "text-slate-500 hover:text-slate-200"
                }`}
              >
                <FileText size={11} />
              </button>
            </div>
            <div className="w-full px-1">{renderTitle(true)}</div>
            <span
              className="rounded-full px-1.5 py-0.5 font-mono text-[9px] font-semibold"
              style={{ color: statusColor, background: `${statusColor}1f` }}
            >
              {meta.pill}
            </span>
            {childCount > 0 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  data.onToggleCollapse?.(id);
                }}
                className="nodrag rounded border border-white/15 bg-black/30 px-1 py-0 font-mono text-[9px] text-cyan-300"
              >
                {isCollapsed ? `+${hiddenCount}` : "−"}
              </button>
            )}
          </div>
        ) : (
          <div className="relative z-10">
            <div className="mb-1.5 flex items-start gap-2">
              <button
                type="button"
                title="Click to cycle status"
                aria-label="Cycle topic status"
                onClick={(e) => {
                  e.stopPropagation();
                  data.onCycleStatus?.(id);
                }}
                className="nodrag mt-1 h-3 w-3 shrink-0 rounded-full border transition-transform hover:scale-125 active:scale-95"
                style={{
                  background: data.status === "TO_LEARN" ? "transparent" : statusColor,
                  borderColor: statusColor,
                  boxShadow: `0 0 8px ${statusColor}99`,
                }}
              />

              <div className="min-w-0 flex-1">{renderTitle(false)}</div>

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

            {pct > 0 && (
              <div className="mb-2 h-1 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{ width: `${pct}%`, background: `linear-gradient(90deg, ${statusColor}, #ffffffcc)` }}
                />
              </div>
            )}

            <div className="flex items-center justify-between gap-1.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <span
                  className="rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold"
                  style={{ color: statusColor, background: `${statusColor}1f` }}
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
          </div>
        )}

        <button
          type="button"
          title="Add child, timeline step, apply shape to branch, or wrap in block"
          aria-label="Spawn or arrange branch"
          onClick={(e) => {
            e.stopPropagation();
            data.onOpenSpawnMenu?.(id, e);
          }}
          className={`nodrag absolute top-1/2 z-20 grid h-6 w-6 -translate-y-1/2 place-items-center rounded-full border border-cyan-400/70 bg-[#0F131D] text-cyan-300 opacity-90 shadow-[0_0_12px_rgba(34,211,238,0.45)] transition hover:scale-110 hover:bg-cyan-400 hover:text-[#07090F] sm:opacity-0 sm:group-hover:opacity-100 ${
            isSpineLeft ? "-left-3" : "-right-3"
          }`}
        >
          <Plus size={13} />
        </button>
      </div>
    </div>
  );
}

/* ==================== GROUP BLOCK & CUSTOM STRAIGHT-LINE POLYGON NODE ==================== */
function BlockNodeImpl({ data, selected }) {
  const rf = useReactFlow();
  const blockId = data.blockId;
  const kind = data.kind || "box";
  const color = data.color || "#38BDF8";
  const dashed = data.dashed !== false;
  const width = Math.max(90, data.width || 320);
  const height = Math.max(70, data.height || 240);
  const points = Array.isArray(data.points) ? data.points : [];

  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(data.label || "");
  const [resizing, setResizing] = useState(null);
  const inputRef = useRef(null);

  useEffect(() => {
    setDraft(data.label || "");
  }, [data.label]);

  const commitLabel = () => {
    setEditing(false);
    const clean = draft.trim();
    if (clean !== (data.label || "")) {
      data.onUpdateBlock?.(blockId, { label: clean });
    }
  };

  const startResize = (e) => {
    e.stopPropagation();
    e.preventDefault();
    const startFlow = rf.screenToFlowPosition
      ? rf.screenToFlowPosition({ x: e.clientX, y: e.clientY })
      : { x: e.clientX, y: e.clientY };
    const startW = width;
    const startH = height;
    const origPts = points.map((p) => [p[0], p[1]]);
    let latestW = startW;
    let latestH = startH;

    const onMove = (ev) => {
      const curFlow = rf.screenToFlowPosition
        ? rf.screenToFlowPosition({ x: ev.clientX, y: ev.clientY })
        : { x: ev.clientX, y: ev.clientY };
      latestW = Math.max(110, Math.round(startW + (curFlow.x - startFlow.x)));
      latestH = Math.max(80, Math.round(startH + (curFlow.y - startFlow.y)));
      setResizing({ w: latestW, h: latestH });
    };

    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      setResizing(null);
      if (latestW !== startW || latestH !== startH) {
        const patch = { width: latestW, height: latestH };
        if ((kind === "polygon" || kind === "polyline") && origPts.length >= 2) {
          const sx = latestW / (startW || 1);
          const sy = latestH / (startH || 1);
          patch.points = origPts.map(([px, py]) => [Math.round(px * sx), Math.round(py * sy)]);
        }
        data.onUpdateBlock?.(blockId, patch);
      }
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  const w = resizing ? resizing.w : width;
  const h = resizing ? resizing.h : height;
  const sx = resizing && width ? w / width : 1;
  const sy = resizing && height ? h / height : 1;
  const scaledPts = points.map(([px, py]) => `${Math.round(px * sx)},${Math.round(py * sy)}`).join(" ");
  const isPoly = kind === "polygon" || kind === "polyline";

  return (
    <div style={{ width: w, height: h }} className="group relative select-none">
      {/* Floating Top Label Badge (drag handle + double-click to rename, e.g. PROXY) */}
      <div
        className="absolute left-3 -top-3.5 z-20 flex items-center gap-1.5 rounded-lg border px-2.5 py-0.5 text-xs font-extrabold uppercase tracking-wider shadow-lg transition"
        style={{
          borderColor: selected ? "#22D3EE" : `${color}99`,
          background: "#0B0F1A",
          color,
        }}
        onDoubleClick={(e) => {
          e.stopPropagation();
          setEditing(true);
          setTimeout(() => {
            inputRef.current?.focus();
            inputRef.current?.select();
          }, 20);
        }}
        title="Drag to move block + enclosed nodes · Double-click to rename"
      >
        <span className="h-2 w-2 rounded-full" style={{ background: color }} />
        {editing ? (
          <input
            ref={inputRef}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commitLabel}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === "Enter") commitLabel();
              if (e.key === "Escape") {
                setDraft(data.label || "");
                setEditing(false);
              }
            }}
            onClick={(e) => e.stopPropagation()}
            placeholder="Block name..."
            className="nodrag nopan w-28 bg-transparent text-xs font-bold uppercase text-white outline-none"
          />
        ) : (
          <span>{data.label || (kind === "polyline" ? "Line" : "Group Block")}</span>
        )}
      </div>

      {/* Selected Mini Controls Bar */}
      {selected && (
        <div
          className="nodrag nopan pop absolute right-1 -top-11 z-30 flex items-center gap-1 rounded-xl border border-white/15 bg-[#0F131D] px-2 py-1 shadow-xl"
          onClick={(e) => e.stopPropagation()}
        >
          {BLOCK_COLORS.map((col) => (
            <button
              key={col}
              type="button"
              aria-label={`Color ${col}`}
              onClick={() => data.onUpdateBlock?.(blockId, { color: col })}
              className="h-4 w-4 rounded-full transition hover:scale-110"
              style={{
                background: col,
                outline: color === col ? "2px solid white" : "none",
                outlineOffset: 1,
              }}
            />
          ))}
          <span className="mx-0.5 h-4 w-px bg-white/15" />
          <button
            type="button"
            onClick={() => data.onUpdateBlock?.(blockId, { dashed: !dashed })}
            className="rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-200 hover:bg-white/10"
            title="Toggle dashed or solid border"
          >
            {dashed ? "Dashed" : "Solid"}
          </button>
          {(kind === "box" || kind === "ellipse") && (
            <button
              type="button"
              onClick={() => data.onUpdateBlock?.(blockId, { kind: kind === "box" ? "ellipse" : "box" })}
              className="rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold text-cyan-300 hover:bg-white/10"
              title="Switch Box ↔ Oval"
            >
              {kind === "box" ? "Oval" : "Box"}
            </button>
          )}
          <button
            type="button"
            onClick={() => data.onDeleteBlock?.(blockId)}
            aria-label="Delete block"
            title="Delete block (keeps all topics inside)"
            className="rounded p-1 text-red-400 hover:bg-red-500/15"
          >
            <Trash2 size={12} />
          </button>
        </div>
      )}

      {/* Visual Geometry */}
      {isPoly ? (
        <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="h-full w-full overflow-visible">
          {kind === "polygon" ? (
            <polygon
              points={scaledPts}
              fill={color}
              fillOpacity={selected ? 0.12 : 0.065}
              stroke={selected ? "#22D3EE" : color}
              strokeWidth={selected ? 2.6 : 2}
              strokeDasharray={dashed ? "8 6" : "none"}
              strokeLinejoin="round"
            />
          ) : (
            <>
              <polyline points={scaledPts} fill="none" stroke="transparent" strokeWidth={18} />
              <polyline
                points={scaledPts}
                fill="none"
                stroke={selected ? "#22D3EE" : color}
                strokeWidth={selected ? 3 : 2.3}
                strokeDasharray={dashed ? "8 6" : "none"}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </>
          )}
          {selected &&
            points.map(([px, py], i) => (
              <circle
                key={i}
                cx={Math.round(px * sx)}
                cy={Math.round(py * sy)}
                r="4"
                fill="#07090F"
                stroke="#22D3EE"
                strokeWidth="2"
              />
            ))}
        </svg>
      ) : (
        <div
          className={`h-full w-full transition-colors ${kind === "ellipse" ? "rounded-full" : "rounded-2xl"}`}
          style={{
            border: `${selected ? 2.4 : 1.9}px ${dashed ? "dashed" : "solid"} ${selected ? "#22D3EE" : color}`,
            background: `${color}${selected ? "1b" : "10"}`,
            boxShadow: selected ? `0 0 24px -8px ${color}` : `inset 0 0 40px -24px ${color}`,
          }}
        />
      )}

      {/* Bottom-Right Corner Resize Handle */}
      <button
        type="button"
        onPointerDown={startResize}
        title="Drag to resize block"
        aria-label="Resize block"
        className={`nodrag nopan absolute -bottom-2 -right-2 z-20 grid h-5 w-5 cursor-nwse-resize place-items-center rounded-md border bg-[#0F131D] shadow transition ${
          selected ? "opacity-100" : "opacity-0 group-hover:opacity-90"
        }`}
        style={{ borderColor: selected ? "#22D3EE" : color }}
      >
        <span className="h-2 w-2 rounded-xs" style={{ background: selected ? "#22D3EE" : color }} />
      </button>
    </div>
  );
}

/* ==================== HYBRID EDGE ==================== */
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
  const isTimelineEdge =
    data.edgeType === "spine" ||
    data.targetNodeStyle === "spine" ||
    data.targetNodeStyle === "spine-left";

  const effectiveType = isTimelineEdge
    ? "spine"
    : data.edgeType && data.edgeType !== "default"
      ? data.edgeType
      : (data.defaultEdgeType || "bezier");

  const isAnimated =
    data.animated !== null && data.animated !== undefined
      ? Boolean(data.animated)
      : Boolean(data.defaultAnimated);

  const srcColor = data.sourceColor || "#38BDF8";
  const tgtColor = data.targetColor || data.strokeColor || "#38BDF8";
  const gradId = `wl-edge-grad-${String(id).replace(/[^a-zA-Z0-9_-]/g, "")}`;

  const params = { sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition };
  let edgePath = "";
  let labelX = 0;
  let labelY = 0;
  let dotX = null;
  let dotY = null;

  if (effectiveType === "spine") {
    const geom = buildSpineGeometry(sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition);
    edgePath = geom.edgePath;
    dotX = geom.dotX;
    dotY = geom.dotY;
    labelX = geom.labelX;
    labelY = geom.labelY;
  } else if (effectiveType === "smoothstep") {
    [edgePath, labelX, labelY] = getSmoothStepPath({ ...params, borderRadius: 18 });
  } else if (effectiveType === "straight") {
    [edgePath, labelX, labelY] = getStraightPath(params);
  } else {
    [edgePath, labelX, labelY] = getBezierPath({ ...params, curvature: 0.36 });
  }

  const strokeRef = selected ? "#F472B6" : data.lite ? tgtColor : `url(#${gradId})`;
  const dimmed = Boolean(data.dimmed);
  const showEnergyBead = isAnimated && !dimmed && edgePath && (selected || data.showBeads);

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

      <path d={edgePath} fill="none" stroke="transparent" strokeWidth={18} className="react-flow__edge-interaction" />

      <path
        d={edgePath}
        fill="none"
        stroke={strokeRef}
        strokeWidth={selected ? 10 : isTimelineEdge ? 8 : 7}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="edge-halo"
        style={{
          display: data.lite && !selected ? "none" : undefined,
          opacity: dimmed ? 0.03 : selected ? 0.38 : isTimelineEdge ? 0.22 : 0.16,
          pointerEvents: "none",
        }}
      />

      <path
        id={id}
        d={edgePath}
        fill="none"
        markerEnd={markerEnd}
        className={`react-flow__edge-path ${isAnimated ? "edge-flow-anim" : ""}`}
        style={{
          stroke: strokeRef,
          strokeWidth: selected ? 2.8 : isTimelineEdge ? 2.5 : 2.2,
          strokeLinecap: "round",
          strokeLinejoin: "round",
          opacity: dimmed ? 0.14 : 0.95,
        }}
      />

      {showEnergyBead && (
        <g style={{ pointerEvents: "none" }}>
          <circle r={selected ? 4.4 : 3.4} fill={selected ? "#F472B6" : tgtColor} opacity="0.88">
            <animateMotion dur={isTimelineEdge ? "2.4s" : "2.1s"} repeatCount="indefinite" path={edgePath} />
          </circle>
          <circle r="1.4" fill="#FFFFFF" opacity="0.96">
            <animateMotion dur={isTimelineEdge ? "2.4s" : "2.1s"} repeatCount="indefinite" path={edgePath} />
          </circle>
        </g>
      )}

      {!dimmed && (selected || !data.lite) && (
        <>
          <circle cx={sourceX} cy={sourceY} r="2.6" fill={selected ? "#F472B6" : srcColor} opacity="0.85" style={{ pointerEvents: "none" }} />
          <circle cx={targetX} cy={targetY} r="2.6" fill={selected ? "#F472B6" : tgtColor} opacity="0.9" style={{ pointerEvents: "none" }} />
        </>
      )}

      {isTimelineEdge && dotX !== null && dotY !== null && !dimmed && (
        <EdgeLabelRenderer>
          <div
            style={{
              position: "absolute",
              transform: `translate(-50%, -50%) translate(${dotX}px,${dotY}px)`,
              pointerEvents: "all",
              "--dot-c": tgtColor,
            }}
            className="nodrag nopan group/dot z-20"
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                data.onSelectEdge?.(id, e);
              }}
              title="Timeline milestone · Click for options"
              aria-label="Timeline milestone"
              className={`grid h-6 w-6 place-items-center rounded-full border-2 bg-[#07090F] transition-transform duration-150 hover:scale-125 ${
                data.targetStatus === "TO_MASTER" ? "timeline-dot-live" : ""
              }`}
              style={{
                borderColor: selected ? "#F472B6" : tgtColor,
                boxShadow: selected ? "0 0 16px #F472B6cc" : `0 0 14px ${tgtColor}aa`,
              }}
            >
              {data.targetStatus === "ALREADY_LEARNED" ? (
                <Check size={12} style={{ color: selected ? "#F472B6" : tgtColor }} />
              ) : (
                <span className="h-2 w-2 rounded-full" style={{ background: selected ? "#F472B6" : tgtColor }} />
              )}
            </button>

            <div className="pointer-events-auto absolute -top-7 left-1/2 flex -translate-x-1/2 items-center gap-0.5 rounded-full border border-white/15 bg-[#0F131D] p-0.5 opacity-0 shadow-lg transition group-hover/dot:opacity-100">
              <button
                type="button"
                title="Insert a new timeline step on this line"
                aria-label="Insert step on timeline"
                onClick={(e) => {
                  e.stopPropagation();
                  data.onInsertStep?.(id);
                }}
                className="grid h-4 w-4 place-items-center rounded-full text-emerald-300 hover:bg-emerald-500/20"
              >
                <Plus size={10} />
              </button>
              <button
                type="button"
                title="Remove timeline style from this line"
                aria-label="Remove timeline style"
                onClick={(e) => {
                  e.stopPropagation();
                  data.onRemoveTimelineEdge?.(id);
                }}
                className="grid h-4 w-4 place-items-center rounded-full text-red-400 hover:bg-red-500/20"
              >
                <X size={10} />
              </button>
            </div>
          </div>
        </EdgeLabelRenderer>
      )}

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
export const BlockNode = memo(BlockNodeImpl);
export const HybridEdge = memo(HybridEdgeImpl);
