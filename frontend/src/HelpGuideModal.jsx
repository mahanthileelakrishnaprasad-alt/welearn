import { useState } from "react";
import {
  BookOpen,
  Box,
  Compass,
  GitBranch,
  Keyboard,
  PenTool,
  Rocket,
  Sparkles,
  X,
} from "lucide-react";
import { NODE_SHAPES, ShapeGlyph } from "./nodeShapes.jsx";

const TABS = [
  { id: "start", label: "1. Start Here", Icon: Rocket },
  { id: "shapes", label: "2. Shapes & Blocks", Icon: Box },
  { id: "layouts", label: "3. Flows & Timelines", Icon: GitBranch },
  { id: "mastery", label: "4. Shortcuts & Mastery", Icon: Keyboard },
];

export default function HelpGuideModal({ onClose }) {
  const [tab, setTab] = useState("start");

  return (
    <div
      className="fade-in fixed inset-0 z-[80] grid place-items-center bg-black/70 p-3 sm:p-5"
      onMouseDown={onClose}
    >
      <div
        className="panel pop flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-white/[0.08] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-xl border border-cyan-400/35 bg-cyan-500/15 text-cyan-300">
              <Compass size={18} />
            </span>
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[.2em] text-cyan-400/80">
                WeLearn Studio Guide
              </p>
              <h3 className="text-lg font-extrabold text-white">From First Node to Map Mastery</h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close guide"
            className="btn !min-h-[34px] !p-1.5 text-slate-300"
          >
            <X size={16} />
          </button>
        </div>

        <div className="scrollbar-none flex gap-1.5 overflow-x-auto border-b border-white/[0.07] bg-[#0B0E16] px-4 py-2.5">
          {TABS.map(({ id, label, Icon }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? "border-cyan-400/60 bg-cyan-500/15 text-cyan-200"
                    : "border-white/[0.07] bg-[#111521] text-[var(--mute)] hover:text-white"
                }`}
              >
                <Icon size={13} />
                {label}
              </button>
            );
          })}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4 text-xs leading-relaxed text-slate-300">
          {tab === "start" && (
            <div className="space-y-4">
              <div className="rounded-xl border border-cyan-400/25 bg-cyan-500/[0.07] p-3.5">
                <div className="mb-1 flex items-center gap-1.5 font-bold text-cyan-200">
                  <Sparkles size={14} /> Your 60-Second Quick Start
                </div>
                <p className="text-slate-300">
                  WeLearn turns any big subject (System Design, Python, Django, DSA) into a visual knowledge map synced with Markdown notes. Every edit auto-saves to your database immediately.
                </p>
              </div>

              <div className="space-y-2.5">
                {[
                  [
                    "Step 1 · Create Your Root Topic",
                    "Click '+ Add Node' (top-left) to create your starting topic (e.g. 'How Internet Works' or 'Python'). Add a 1-line Quick Definition so hovering the card reminds you instantly.",
                  ],
                  [
                    "Step 2 · Grow Sub-Topics Fast",
                    "Select any node and press Tab (or click '+ Add Child' / the hover '+' circle on the node edge) to spawn connected children. You can link a single topic to MULTIPLE parents right inside the Add Topic dialog.",
                  ],
                  [
                    "Step 3 · Drag-to-Link or Drag-to-Spawn",
                    "Hover any node to reveal 4 connection dots (top, right, bottom, left). Drag from one dot to another node to connect them, OR drag onto empty canvas space to spawn a brand-new linked topic right where you drop.",
                  ],
                  [
                    "Step 4 · Write Deep Notes, Code & Links",
                    "Click the small document icon on any card (or single-click a node → 'Open Notes') to open the docked Markdown editor. Use ```python fenced blocks for syntax-highlighted code and add links under Resources.",
                  ],
                  [
                    "Step 5 · Track Progress & Back Up",
                    "Click the small status circle on any node to cycle Pending → In Progress → Completed (+50 XP). On phones, Outline mode opens by default for effortless reading; on Render free tier, click 'Backup' on the Dashboard after big edits.",
                  ],
                ].map(([heading, body]) => (
                  <div key={heading} className="rounded-xl border border-white/[0.07] bg-[#111521] p-3">
                    <div className="font-bold text-white">{heading}</div>
                    <p className="mt-1 text-slate-300">{body}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === "shapes" && (
            <div className="space-y-4">
              <div>
                <h4 className="mb-2 font-mono text-[11px] font-bold uppercase tracking-wider text-cyan-300">
                  7 Node Shapes — Give Every Concept Its Own Visual Identity
                </h4>
                <p className="mb-3 text-slate-300">
                  Use different shapes across branches so your brain recognizes roles at a glance—for example, <b className="text-white">Rectangles</b> for Topic 1 fundamentals, <b className="text-white">Hexagons</b> for Topic 2 servers/proxies, and <b className="text-white">Circles</b> for <code className="rounded bg-white/10 px-1 text-cyan-300">EX</code> real-world examples.
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {NODE_SHAPES.map((s) => (
                    <div
                      key={s.id}
                      className="flex items-center gap-2.5 rounded-xl border border-white/[0.07] bg-[#111521] px-3 py-2"
                    >
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-cyan-400/30 bg-cyan-500/10 text-cyan-300">
                        <ShapeGlyph shape={s.id} size={17} />
                      </span>
                      <div className="min-w-0">
                        <div className="font-bold text-white">{s.label}</div>
                        <div className="text-[11px] text-[var(--mute)]">{s.hint}</div>
                      </div>
                    </div>
                  ))}
                </div>
                <p className="mt-2.5 rounded-lg border border-white/[0.07] bg-[#0B0E16] px-3 py-2 text-[11px] text-slate-300">
                  <b className="text-cyan-300">1-Click Branch Styling:</b> Click the hover <b className="text-white">+</b> button on any parent topic → under <b className="text-white">Apply Shape to Branch</b>, tap any shape or accent color to restyle that entire branch in one click!
                </p>
              </div>

              <div className="border-t border-white/[0.07] pt-3.5">
                <h4 className="mb-2 flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                  <PenTool size={13} /> Group Blocks &amp; Straight-Line Custom Shapes
                </h4>
                <div className="space-y-2">
                  <div className="rounded-xl border border-white/[0.07] bg-[#111521] p-3">
                    <div className="font-bold text-white">Group Multiple Nodes into a Labeled Block (e.g. PROXY)</div>
                    <p className="mt-1 text-slate-300">
                      Click <b className="text-cyan-300">Block / Draw</b> in the canvas bar → choose <b className="text-white">Add Group Box</b>, <b className="text-white">Add Circle Zone</b>, or <b className="text-white">Wrap Branch in Block</b> (via a node's <b className="text-white">+</b> menu). Double-click the top label to name it (e.g. <code className="text-cyan-300">PROXY</code>), drag the bottom-right corner to resize, and drag the block to move all enclosed nodes together!
                    </p>
                  </div>
                  <div className="rounded-xl border border-white/[0.07] bg-[#111521] p-3">
                    <div className="font-bold text-white">Draw Custom Straight-Line Shapes (Polygons &amp; Dividers)</div>
                    <p className="mt-1 text-slate-300">
                      Click <b className="text-cyan-300">Block / Draw → Draw Straight-Line Shape</b>. Click points on the map to draw crisp straight lines around any cluster of nodes (L-shapes, triangles, custom enclosures). Click the glowing first dot (or press <b className="text-white">Enter / Close Shape</b>) to close the shape, or choose <b className="text-white">Finish as Line</b> for an open straight-line divider.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === "layouts" && (
            <div className="space-y-3.5">
              <div className="rounded-xl border border-white/[0.07] bg-[#111521] p-3.5">
                <div className="font-bold text-white">Mix Any Structure Inside ONE Roadmap</div>
                <p className="mt-1 text-slate-300">
                  You don't have to lock your whole map to one layout. Use the hover <b className="text-white">+</b> menu on any parent node → <b className="text-cyan-300">Arrange This Branch As</b> to mix a Top-Down Tree on the left, a Timeline Spine in the middle, a Horizontal Flow on the right, and a Radial Hub for your core topic!
                </p>
              </div>

              <div className="grid gap-2 sm:grid-cols-2">
                {[
                  ["Top-Down Tree (TB)", "Best for conceptual hierarchies (e.g., Data Types → Strings / Lists / Dicts)."],
                  ["Left-to-Right Flow (LR)", "Best for pipelines & request flows (Client → Proxy → Server → DB)."],
                  ["Timeline (R / L / L&R / Upward)", "Draws a unified glowing trunk passing dead-center through milestone circles."],
                  ["Radial Mind-Map Hub", "Places a central concept in the middle with sub-topics radiating out from all 4 sides."],
                ].map(([t, d]) => (
                  <div key={t} className="rounded-xl border border-white/[0.07] bg-[#111521] p-3">
                    <div className="font-bold text-cyan-200">{t}</div>
                    <p className="mt-1 text-[11px] text-slate-300">{d}</p>
                  </div>
                ))}
              </div>

              <div className="rounded-xl border border-emerald-400/25 bg-emerald-500/[0.06] p-3.5">
                <div className="font-bold text-emerald-200">Click ANY Connection Line for Superpowers</div>
                <ul className="mt-1.5 list-disc space-y-1 pl-4 text-slate-300">
                  <li><b className="text-white">Add / Remove Timeline:</b> Turn any line into a milestone timeline line (or revert it) in 1 click.</li>
                  <li><b className="text-white">Insert Step:</b> Split an existing connection <code className="text-cyan-300">A → B</code> into <code className="text-cyan-300">A → New Topic → B</code> automatically.</li>
                  <li><b className="text-white">Style, Label &amp; Energy:</b> Switch shape (<code className="text-cyan-300">Curve / Step / Line / Spine</code>), double-click to add labels (<code className="text-cyan-300">forwards to</code>, <code className="text-cyan-300">uses</code>), or toggle animated energy pulses.</li>
                </ul>
              </div>
            </div>
          )}

          {tab === "mastery" && (
            <div className="space-y-4">
              <div className="rounded-xl border border-violet-400/25 bg-violet-500/[0.08] p-3.5">
                <div className="mb-1.5 flex items-center gap-1.5 font-bold text-violet-200">
                  <BookOpen size={14} /> 5-Step System to Master Any Topic Using Maps
                </div>
                <ol className="list-decimal space-y-1 pl-4 text-slate-200">
                  <li><b className="text-white">Dump the Skeleton First:</b> Use <b className="text-cyan-300">Import .md</b> to paste a bullet syllabus and auto-generate the full map in 2 seconds.</li>
                  <li><b className="text-white">Color &amp; Shape by Mental Model:</b> Give each major module its own shape/color and wrap tightly coupled concepts in labeled <b className="text-white">Blocks</b> (e.g. <code className="text-cyan-300">PROXY</code>, <code className="text-cyan-300">CACHE</code>).</li>
                  <li><b className="text-white">Attach Circle <code className="text-cyan-300">EX</code> Nodes:</b> Hang a compact <b className="text-white">Circle</b> node off tricky theory topics for a 1-line real-world example.</li>
                  <li><b className="text-white">Study in Cycles:</b> Filter by <b className="text-sky-300">In Progress</b>, write code snippets in your own words in the Notes Panel, then flip the dot to <b className="text-emerald-300">Completed</b>.</li>
                  <li><b className="text-white">Review on Mobile:</b> Use <b className="text-white">Outline Mode</b> on your phone to revise collapsed branches and Definitions before interviews.</li>
                </ol>
              </div>

              <div>
                <h4 className="mb-2 font-mono text-[11px] font-bold uppercase tracking-wider text-cyan-300">
                  Keyboard Shortcuts &amp; Touch Gestures
                </h4>
                <div className="space-y-1.5">
                  {[
                    ["Drag parent / Block", "Moves parent + all children (or block + enclosed nodes)"],
                    ["Alt + Drag", "Move ONLY that single node or block independently"],
                    ["2-Finger Swipe", "Pan freely across the canvas (touchpad)"],
                    ["2-Finger Pinch", "Zoom smoothly in and out"],
                    ["Tab (node selected)", "Open Add Child dialog linked to selected node"],
                    ["Enter (node selected)", "Open Add Sibling dialog"],
                    ["Double-click title / block", "Inline rename directly on canvas"],
                    ["Click any line", "Add/Remove Timeline, Insert Step, Label, Style"],
                    ["Delete / Backspace", "Delete selected topic, block, or connection"],
                    ["Ctrl / Cmd + K", "Quick search & sonar-jump to any topic"],
                    ["Ctrl / Cmd + Z / Y", "Undo & Redo layout, drag, and link changes"],
                    ["Draw Mode · Enter / Esc", "Close straight-line polygon / Cancel drawing"],
                    ["Mobile Tap-to-Connect", "Tap source dot, then tap target dot to link"],
                    ["Import .md Syntax", "- Title :: definition · [x] done · [~] in progress"],
                  ].map(([k, desc]) => (
                    <div key={k} className="flex items-center justify-between gap-3 border-b border-white/[0.05] pb-1.5">
                      <kbd className="shrink-0 rounded bg-[#151A27] px-2 py-0.5 font-mono text-[11px] text-cyan-300">{k}</kbd>
                      <span className="text-right text-slate-300">{desc}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-white/[0.08] bg-[#0B0E16] px-5 py-3 text-xs">
          <span className="font-mono text-[10px] text-[var(--mute)]">
            Press <kbd className="rounded bg-white/10 px-1.5 py-0.5 text-slate-200">?</kbd> anytime to open this guide
          </span>
          <button type="button" onClick={onClose} className="btn btn-primary !min-h-[34px] !px-4 text-xs">
            Got It
          </button>
        </div>
      </div>
    </div>
  );
}
