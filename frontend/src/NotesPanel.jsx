import { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  Code2,
  ExternalLink,
  Eye,
  FileText,
  GitBranch,
  Link2,
  List,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { STATUS } from "./ui.jsx";
import { NODE_COLORS, NODE_SHAPES, ShapeGlyph } from "./nodeShapes.jsx";
import {
  MarkdownPreview,
  joinNotesAndResources,
  safeHref,
  splitNotesAndResources,
} from "./markdown.jsx";

const NODE_STYLE_OPTIONS = [
  ["default", "Standard"],
  ["spine", "Timeline R"],
  ["spine-left", "Timeline L"],
  ["hub", "Radial Hub"],
];

export default function NotesPanel({
  node,
  allNodes = [],
  parentLinks = [],
  onAddParent,
  onRemoveParent,
  onChangeStyle,
  onChangeAppearance,
  isMobile,
  onSave,
  onDelete,
  onClose,
}) {
  const [title, setTitle] = useState("");
  const [status, setStatus] = useState("TO_LEARN");
  const [nodeStyle, setNodeStyle] = useState("default");
  const [nodeShape, setNodeShape] = useState("rect");
  const [nodeColor, setNodeColor] = useState("");
  const [definition, setDefinition] = useState("");
  const [body, setBody] = useState("");
  const [resources, setResources] = useState([]);
  const [mode, setMode] = useState("preview");
  const [saveState, setSaveState] = useState("saved");
  const [addingLink, setAddingLink] = useState(false);
  const [linkTitle, setLinkTitle] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [addingParent, setAddingParent] = useState(false);
  const timerRef = useRef(null);
  const textareaRef = useRef(null);
  const initializedFor = useRef(null);

  useEffect(() => {
    if (!node) return;
    if (initializedFor.current === node.id) return;
    initializedFor.current = node.id;
    const parsed = splitNotesAndResources(node.data.notes || "");
    setTitle(node.data.label || "");
    setStatus(node.data.status || "TO_LEARN");
    setNodeStyle(node.data.nodeStyle || "default");
    setNodeShape(node.data.nodeShape || "rect");
    setNodeColor(node.data.nodeColor || "");
    setDefinition(node.data.definition || "");
    setBody(parsed.body);
    setResources(parsed.resources);
    setMode(parsed.body.trim() ? "preview" : "write");
    setSaveState("saved");
    setAddingLink(false);
    setAddingParent(false);
  }, [node]);

  useEffect(() => {
    if (node && saveState === "saved" && node.data.status !== status) setStatus(node.data.status);
  }, [node?.data?.status]);

  useEffect(() => {
    if (node && (node.data.nodeStyle || "default") !== nodeStyle) setNodeStyle(node.data.nodeStyle || "default");
  }, [node?.data?.nodeStyle]);

  useEffect(() => {
    if (node && (node.data.nodeShape || "rect") !== nodeShape) setNodeShape(node.data.nodeShape || "rect");
  }, [node?.data?.nodeShape]);

  useEffect(() => {
    if (node && (node.data.nodeColor || "") !== nodeColor) setNodeColor(node.data.nodeColor || "");
  }, [node?.data?.nodeColor]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const availableParents = useMemo(() => {
    if (!node) return [];
    const existingIds = new Set(parentLinks.map((p) => String(p.parentId)));
    return allNodes.filter((n) => String(n.id) !== String(node.id) && !existingIds.has(String(n.id)));
  }, [allNodes, parentLinks, node]);

  if (!node) return null;

  const persistNow = async (override = {}) => {
    if (timerRef.current) clearTimeout(timerRef.current);
    const cleanTitle = (override.title ?? title).trim();
    if (!cleanTitle) return;
    setSaveState("saving");
    try {
      const detailed_notes = joinNotesAndResources(override.body ?? body, override.resources ?? resources);
      await onSave(node.id, {
        title: cleanTitle,
        status: override.status ?? status,
        short_definition: override.definition ?? definition,
        detailed_notes,
      });
      setSaveState("saved");
    } catch {
      setSaveState("err");
    }
  };

  const scheduleSave = (next) => {
    setSaveState("dirty");
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      persistNow(next);
    }, 600);
  };

  const handleClose = async () => {
    if (saveState === "dirty") {
      await persistNow();
    }
    onClose();
  };

  const insertSnippet = (before, after = "") => {
    const el = textareaRef.current;
    if (!el) {
      const nb = body + before + after;
      setBody(nb);
      scheduleSave({ body: nb });
      return;
    }
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const sel = body.slice(start, end);
    const nb = body.slice(0, start) + before + sel + after + body.slice(end);
    setBody(nb);
    scheduleSave({ body: nb });
    setTimeout(() => {
      el.focus();
      el.setSelectionRange(start + before.length, start + before.length + sel.length);
    }, 20);
  };

  const addResource = () => {
    const rawUrl = linkUrl.trim();
    if (!rawUrl) return;
    const fullUrl = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
    const nextRes = [
      ...resources,
      { id: `${Date.now()}`, title: linkTitle.trim() || fullUrl.replace(/^https?:\/\//, "").slice(0, 42), url: fullUrl },
    ];
    setResources(nextRes);
    setLinkTitle("");
    setLinkUrl("");
    setAddingLink(false);
    persistNow({ resources: nextRes });
  };

  const removeResource = (rid) => {
    const nextRes = resources.filter((r) => r.id !== rid);
    setResources(nextRes);
    persistNow({ resources: nextRes });
  };

  const content = (
    <div className="flex h-full flex-col bg-[#0F131D]">
      {isMobile && (
        <div className="flex justify-center pt-2.5 pb-1">
          <div className="h-1 w-11 rounded-full bg-white/20" />
        </div>
      )}

      <div className="flex items-start gap-2.5 border-b border-white/[0.06] px-4 py-3">
        <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-white/10 bg-[#151A27] text-cyan-300">
          <FileText size={16} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-mono text-[10px] uppercase tracking-[.18em] text-[var(--mute)]">Topic Notes</p>
          <input
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              scheduleSave({ title: e.target.value });
            }}
            placeholder="Topic title"
            className="mt-0.5 w-full bg-transparent text-base font-bold text-white outline-none focus:text-cyan-200"
          />
        </div>
        <button
          type="button"
          onClick={handleClose}
          aria-label="Close notes"
          className="touch-target grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-white/10 text-[var(--mute)] hover:bg-white/5 hover:text-white"
        >
          <X size={16} />
        </button>
      </div>

      <div className="border-b border-white/[0.06] px-4 py-2.5">
        <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-white/[0.07] bg-[#090C14] p-1">
          {Object.entries(STATUS).map(([k, v]) => {
            const active = status === k;
            return (
              <button
                key={k}
                type="button"
                onClick={() => {
                  setStatus(k);
                  persistNow({ status: k });
                }}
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

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
        {onChangeAppearance && (
          <div className="mb-3 rounded-xl border border-white/[0.07] bg-[#0A0D15] p-2.5">
            <span className="mb-1.5 block font-mono text-[10px] uppercase tracking-wider text-[var(--mute)]">
              Shape &amp; Accent Color
            </span>
            <div className="grid grid-cols-7 gap-1">
              {NODE_SHAPES.map((s) => {
                const active = nodeShape === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    title={`${s.label} — ${s.hint}`}
                    onClick={() => {
                      setNodeShape(s.id);
                      onChangeAppearance(String(node.id), { node_shape: s.id });
                    }}
                    className={`grid h-8 place-items-center rounded-lg border transition ${
                      active
                        ? "border-cyan-400 bg-cyan-500/15 text-cyan-200"
                        : "border-white/10 bg-[#151A27] text-slate-400 hover:text-white"
                    }`}
                  >
                    <ShapeGlyph shape={s.id} size={15} />
                  </button>
                );
              })}
            </div>
            <div className="mt-2 flex items-center justify-between gap-2 pt-1">
              <span className="font-mono text-[10px] text-[var(--mute)]">Color</span>
              <div className="flex items-center gap-1.5">
                {NODE_COLORS.map((col) => (
                  <button
                    key={col.id || "auto"}
                    type="button"
                    title={col.label}
                    onClick={() => {
                      setNodeColor(col.id);
                      onChangeAppearance(String(node.id), { node_color: col.id });
                    }}
                    className="h-4 w-4 rounded-full transition hover:scale-110"
                    style={{
                      background: col.swatch,
                      outline: nodeColor === col.id ? "2px solid white" : "none",
                      outlineOffset: 1,
                    }}
                  />
                ))}
              </div>
            </div>
          </div>
        )}

        {onChangeStyle && (
          <div className="mb-3">
            <span className="mb-1.5 block font-mono text-[10px] uppercase tracking-wider text-[var(--mute)]">
              Flow Style (Timeline / Hub)
            </span>
            <div className="grid grid-cols-4 gap-1 rounded-xl border border-white/[0.07] bg-[#090C14] p-1">
              {NODE_STYLE_OPTIONS.map(([k, lbl]) => {
                const active = nodeStyle === k;
                return (
                  <button
                    key={k}
                    type="button"
                    onClick={() => {
                      setNodeStyle(k);
                      onChangeStyle(String(node.id), k);
                    }}
                    className={`rounded-lg border px-1.5 py-1.5 text-[11px] font-semibold transition ${
                      active
                        ? "border-cyan-400/60 bg-cyan-500/15 text-cyan-300"
                        : "border-transparent text-[var(--mute)] hover:text-white"
                    }`}
                  >
                    {lbl}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <label className="mb-3 block">
          <span className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-[var(--mute)]">
            Quick Definition (hover &amp; popup)
          </span>
          <input
            className="input !py-2 !text-sm max-sm:!text-[16px]"
            maxLength={300}
            placeholder="One-line summary of this topic..."
            value={definition}
            onChange={(e) => {
              setDefinition(e.target.value);
              scheduleSave({ definition: e.target.value });
            }}
          />
        </label>

        {onAddParent && (
          <div className="mb-3.5 rounded-xl border border-white/[0.07] bg-[#0A0D15] p-2.5">
            <div className="mb-1.5 flex items-center justify-between">
              <span className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--mute)]">
                <GitBranch size={12} className="text-cyan-400" /> Parent Topics ({parentLinks.length})
              </span>
              {availableParents.length > 0 && (
                <button
                  type="button"
                  onClick={() => setAddingParent((v) => !v)}
                  className="flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[11px] font-medium text-cyan-300 hover:bg-cyan-500/10"
                >
                  <Plus size={12} /> Link Parent
                </button>
              )}
            </div>

            {parentLinks.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {parentLinks.map((pl) => (
                  <span
                    key={pl.edgeId}
                    className="inline-flex items-center gap-1 rounded-full border border-cyan-400/35 bg-cyan-500/10 px-2.5 py-0.5 text-xs text-cyan-200"
                  >
                    <span className="max-w-[150px] truncate">{pl.title}</span>
                    <button
                      type="button"
                      onClick={() => onRemoveParent?.(pl.edgeId)}
                      title="Unlink parent"
                      aria-label={`Unlink ${pl.title}`}
                      className="text-cyan-300/70 hover:text-red-300"
                    >
                      <X size={11} />
                    </button>
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-[11px] text-[var(--mute)]">Root topic (no parent links yet).</p>
            )}

            {addingParent && availableParents.length > 0 && (
              <div className="mt-2 flex max-h-24 flex-wrap gap-1 overflow-y-auto border-t border-white/[0.06] pt-2">
                {availableParents.map((cand) => (
                  <button
                    key={cand.id}
                    type="button"
                    onClick={async () => {
                      await onAddParent(String(cand.id), String(node.id));
                      setAddingParent(false);
                    }}
                    className="rounded-lg border border-white/10 bg-[#151A27] px-2 py-1 text-[11px] text-slate-200 hover:border-cyan-400/60 hover:bg-cyan-500/15 hover:text-cyan-200"
                  >
                    + {cand.data.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="mb-2.5 flex items-center justify-between gap-2 border-b border-white/[0.06] pb-2">
          <div className="inline-flex rounded-lg border border-white/10 bg-[#090C14] p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setMode("write")}
              className={`flex items-center gap-1 rounded-md px-2.5 py-1 font-semibold transition ${
                mode === "write" ? "bg-white/10 text-white" : "text-[var(--mute)] hover:text-white"
              }`}
            >
              <Pencil size={12} /> Write
            </button>
            <button
              type="button"
              onClick={() => setMode("preview")}
              className={`flex items-center gap-1 rounded-md px-2.5 py-1 font-semibold transition ${
                mode === "preview" ? "bg-cyan-500/20 text-cyan-300" : "text-[var(--mute)] hover:text-white"
              }`}
            >
              <Eye size={12} /> Preview
            </button>
          </div>

          <span className="flex items-center gap-1 font-mono text-[11px]">
            {saveState === "saving" && <span className="text-cyan-300">Saving…</span>}
            {saveState === "dirty" && <span className="text-amber-300">Unsaved…</span>}
            {saveState === "saved" && <span className="flex items-center gap-1 text-emerald-400"><Check size={12} /> Saved</span>}
            {saveState === "err" && <span className="text-red-400">Save failed</span>}
          </span>
        </div>

        {mode === "write" ? (
          <div>
            <div className="mb-1.5 flex flex-wrap items-center gap-1 rounded-lg border border-white/[0.07] bg-[#090C14] px-1.5 py-1 text-xs text-[var(--mute)]">
              <button type="button" onClick={() => insertSnippet("**", "**")} className="rounded px-2 py-1 font-bold hover:bg-white/10 hover:text-white" title="Bold">B</button>
              <button type="button" onClick={() => insertSnippet("### ", "")} className="rounded px-2 py-1 font-mono hover:bg-white/10 hover:text-white" title="Heading">H3</button>
              <button type="button" onClick={() => insertSnippet("`", "`")} className="rounded px-2 py-1 font-mono hover:bg-white/10 hover:text-white" title="Inline code">`c`</button>
              <button type="button" onClick={() => insertSnippet("\n```python\n", "\n```\n")} className="flex items-center gap-1 rounded px-2 py-1 hover:bg-white/10 hover:text-white" title="Code block">
                <Code2 size={13} /> Code
              </button>
              <button type="button" onClick={() => insertSnippet("\n- ", "")} className="flex items-center gap-1 rounded px-2 py-1 hover:bg-white/10 hover:text-white" title="Bullet list">
                <List size={13} /> List
              </button>
              <button type="button" onClick={() => insertSnippet("\n- [ ] ", "")} className="rounded px-2 py-1 font-mono hover:bg-white/10 hover:text-white" title="Checklist">[ ]</button>
            </div>
            <textarea
              ref={textareaRef}
              rows={9}
              value={body}
              onChange={(e) => {
                setBody(e.target.value);
                scheduleSave({ body: e.target.value });
              }}
              placeholder={"Write Markdown notes here...\n\n```python\n# Add code snippets\n```"}
              className="input font-mono !text-[14px] max-sm:!text-[16px] leading-relaxed"
            />
          </div>
        ) : (
          <div className="min-h-[160px] rounded-xl border border-white/[0.06] bg-[#0A0D15] p-3.5">
            <MarkdownPreview content={body} />
          </div>
        )}

        <div className="mt-4 border-t border-white/[0.07] pt-3.5">
          <div className="mb-2 flex items-center justify-between">
            <h4 className="flex items-center gap-1.5 font-mono text-xs font-semibold uppercase tracking-wider text-[var(--mute)]">
              <Link2 size={13} /> Resources
            </h4>
            <button
              type="button"
              onClick={() => setAddingLink((v) => !v)}
              className="flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-cyan-300 hover:bg-cyan-500/10"
            >
              <Plus size={13} /> Add link
            </button>
          </div>

          {addingLink && (
            <div className="mb-3 space-y-2 rounded-xl border border-white/10 bg-[#090C14] p-2.5">
              <input
                className="input !py-1.5 !text-sm max-sm:!text-[16px]"
                placeholder="Label (e.g. Python Docs)"
                value={linkTitle}
                onChange={(e) => setLinkTitle(e.target.value)}
              />
              <input
                className="input !py-1.5 !text-sm max-sm:!text-[16px]"
                placeholder="https://docs.python.org/..."
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && addResource()}
              />
              <div className="flex justify-end gap-1.5">
                <button type="button" className="btn !min-h-0 !px-2.5 !py-1 text-xs" onClick={() => setAddingLink(false)}>Cancel</button>
                <button type="button" className="btn btn-primary !min-h-0 !px-3 !py-1 text-xs" disabled={!linkUrl.trim()} onClick={addResource}>Add</button>
              </div>
            </div>
          )}

          {resources.length === 0 ? (
            <p className="text-xs text-[var(--mute)]">No links saved yet. Attach docs, tutorials, or GitHub repos.</p>
          ) : (
            <ul className="space-y-1.5">
              {resources.map((r) => (
                <li key={r.id} className="group flex items-center gap-2 rounded-lg border border-white/[0.06] bg-[#151A27] px-2.5 py-2 text-xs">
                  <ExternalLink size={12} className="shrink-0 text-cyan-400" />
                  <a
                    href={safeHref(r.url)}
                    target="_blank"
                    rel="noreferrer"
                    className="min-w-0 flex-1 truncate text-cyan-300 hover:underline"
                    title={r.url}
                  >
                    {r.title}
                  </a>
                  <button
                    type="button"
                    aria-label="Remove resource"
                    onClick={() => removeResource(r.id)}
                    className="rounded p-1 text-slate-500 hover:bg-white/10 hover:text-red-400"
                  >
                    <Trash2 size={12} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-white/[0.06] px-4 py-2.5">
        <button
          type="button"
          onClick={() => {
            if (confirm(`Delete "${title}"?`)) onDelete(node.id);
          }}
          className="btn !min-h-[38px] flex items-center gap-1.5 border-red-500/20 text-xs text-red-400 hover:bg-red-500/10"
        >
          <Trash2 size={14} /> Delete
        </button>
        <button
          type="button"
          onClick={() => persistNow()}
          className="btn btn-primary !min-h-[38px] text-xs"
        >
          Save Note
        </button>
      </div>
    </div>
  );

  if (isMobile) {
    return (
      <div className="fade-in fixed inset-0 z-[70] flex items-end bg-black/65" onClick={handleClose}>
        <div
          className="sheet-up h-[85vh] w-full overflow-hidden rounded-t-2xl border-t border-white/15 bg-[#0F131D] shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          {content}
        </div>
      </div>
    );
  }

  return (
    <aside className="slide-in h-full w-[410px] shrink-0 overflow-hidden border-l border-white/[0.08] bg-[#0F131D]">
      {content}
    </aside>
  );
}
