import { useState } from "react";
import { Check, Copy, ExternalLink } from "lucide-react";

const RESOURCES_RE = /(?:^|\n)##\s+Resources\s*\n([\s\S]*)$/i;

export function splitNotesAndResources(raw = "") {
  const text = raw || "";
  const m = text.match(RESOURCES_RE);
  if (!m) return { body: text, resources: [] };
  const body = text.slice(0, m.index).replace(/\s+$/, "");
  const lines = m[1].split(/\r?\n/);
  const resources = [];
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const linkM = trimmed.match(/^(?:[-*+]\s+)?\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/i);
    if (linkM) {
      resources.push({ id: `${resources.length}-${linkM[2]}`, title: linkM[1].trim(), url: linkM[2].trim() });
      continue;
    }
    const bareM = trimmed.match(/^(?:[-*+]\s+)?(https?:\/\/\S+)/i);
    if (bareM) {
      const url = bareM[1].trim();
      resources.push({ id: `${resources.length}-${url}`, title: url.replace(/^https?:\/\//, "").slice(0, 48), url });
    }
  }
  return { body, resources };
}

export function joinNotesAndResources(body = "", resources = []) {
  const cleanBody = (body || "").replace(/\s+$/, "");
  const valid = (resources || []).filter((r) => r.url && r.url.trim());
  if (!valid.length) return cleanBody;
  const block = valid
    .map((r) => {
      const url = /^https?:\/\//i.test(r.url.trim()) ? r.url.trim() : `https://${r.url.trim()}`;
      const title = (r.title || url).replace(/[\[\]]/g, "").trim();
      return `- [${title}](${url})`;
    })
    .join("\n");
  return cleanBody ? `${cleanBody}\n\n## Resources\n${block}` : `## Resources\n${block}`;
}

export function safeHref(url = "") {
  const u = url.trim();
  if (/^(https?:\/\/|mailto:)/i.test(u)) return u;
  return "#";
}

const KW_SET = new Set([
  "def", "class", "return", "import", "from", "as", "if", "elif", "else", "for", "while", "in",
  "try", "except", "finally", "with", "yield", "lambda", "async", "await", "pass", "break",
  "continue", "True", "False", "None", "and", "or", "not", "is",
  "const", "let", "var", "function", "export", "default", "new", "this", "null", "undefined",
  "true", "false", "SELECT", "FROM", "WHERE", "JOIN", "GROUP", "BY", "ORDER", "INSERT", "UPDATE", "DELETE",
]);

function highlightLine(line) {
  const out = [];
  const tokenRe = /(#.*$|\/\/.*$|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\b\d+(?:\.\d+)?\b|\b[A-Za-z_][A-Za-z0-9_]*\b)/g;
  let last = 0;
  let m;
  let idx = 0;
  while ((m = tokenRe.exec(line)) !== null) {
    if (m.index > last) out.push(line.slice(last, m.index));
    const tok = m[0];
    if (tok.startsWith("#") || tok.startsWith("//")) {
      out.push(<span key={idx++} className="tok-com">{tok}</span>);
    } else if (tok.startsWith('"') || tok.startsWith("'")) {
      out.push(<span key={idx++} className="tok-str">{tok}</span>);
    } else if (/^\d/.test(tok)) {
      out.push(<span key={idx++} className="tok-num">{tok}</span>);
    } else if (KW_SET.has(tok)) {
      out.push(<span key={idx++} className="tok-kw">{tok}</span>);
    } else {
      out.push(tok);
    }
    last = tokenRe.lastIndex;
  }
  if (last < line.length) out.push(line.slice(last));
  return out;
}

function CodeBlock({ code, lang }) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    navigator.clipboard?.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };
  return (
    <div className="my-3 overflow-hidden rounded-xl border border-white/10 bg-[#0B0E16]">
      <div className="flex items-center justify-between border-b border-white/[0.06] bg-white/[0.02] px-3 py-1.5 font-mono text-[11px] text-[var(--mute)]">
        <span>{lang || "code"}</span>
        <button type="button" onClick={copy} className="flex items-center gap-1 rounded px-1.5 py-0.5 hover:bg-white/10 hover:text-white">
          {copied ? <><Check size={12} className="text-emerald-400" /> Copied</> : <><Copy size={12} /> Copy</>}
        </button>
      </div>
      <pre className="overflow-x-auto p-3 font-mono text-xs leading-relaxed text-slate-200">
        {code.split("\n").map((ln, i) => (
          <div key={i}>{highlightLine(ln)}{ln === "" ? "\u00A0" : ""}</div>
        ))}
      </pre>
    </div>
  );
}

function renderInline(text) {
  const parts = [];
  const re = /(`[^`]+`|\[[^\]]+\]\([^)]+\)|\*\*[^*]+\*\*|\*[^*]+\*|https?:\/\/[^\s)]+)/g;
  let last = 0;
  let m;
  let k = 0;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) parts.push(text.slice(last, m.index));
    const tok = m[0];
    if (tok.startsWith("`")) {
      parts.push(
        <code key={k++} className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[12px] text-cyan-300">
          {tok.slice(1, -1)}
        </code>
      );
    } else if (tok.startsWith("**")) {
      parts.push(<strong key={k++} className="font-semibold text-white">{tok.slice(2, -2)}</strong>);
    } else if (tok.startsWith("*")) {
      parts.push(<em key={k++} className="italic text-slate-200">{tok.slice(1, -1)}</em>);
    } else if (tok.startsWith("[")) {
      const lm = tok.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
      if (lm) {
        parts.push(
          <a key={k++} href={safeHref(lm[2])} target="_blank" rel="noreferrer"
            className="inline-flex items-center gap-0.5 text-cyan-400 underline decoration-cyan-400/40 underline-offset-2 hover:text-cyan-300">
            {lm[1]}<ExternalLink size={11} />
          </a>
        );
      }
    } else if (/^https?:\/\//i.test(tok)) {
      parts.push(
        <a key={k++} href={safeHref(tok)} target="_blank" rel="noreferrer"
          className="text-cyan-400 underline decoration-cyan-400/40 underline-offset-2 hover:text-cyan-300">
          {tok}
        </a>
      );
    }
    last = re.lastIndex;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}

export function MarkdownPreview({ content }) {
  if (!content || !content.trim()) {
    return <p className="py-6 text-center text-sm text-[var(--mute)]">No notes written yet. Switch to Write to add Markdown notes or code snippets.</p>;
  }
  const lines = content.split(/\r?\n/);
  const blocks = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (line.trim().startsWith("```")) {
      const lang = line.trim().slice(3).trim();
      const buf = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        buf.push(lines[i]);
        i++;
      }
      blocks.push(<CodeBlock key={`c-${i}`} code={buf.join("\n")} lang={lang} />);
      i++;
      continue;
    }
    if (!line.trim()) { i++; continue; }
    const hm = line.match(/^(#{1,4})\s+(.+)$/);
    if (hm) {
      const lvl = hm[1].length;
      const cls = lvl === 1 ? "mt-4 mb-2 text-lg font-bold text-white"
        : lvl === 2 ? "mt-4 mb-1.5 text-base font-bold text-white"
        : "mt-3 mb-1 text-sm font-semibold text-cyan-200";
      blocks.push(<div key={`h-${i}`} className={cls}>{renderInline(hm[2])}</div>);
      i++;
      continue;
    }
    if (/^---+$/.test(line.trim())) {
      blocks.push(<hr key={`hr-${i}`} className="my-3 border-white/10" />);
      i++;
      continue;
    }
    if (line.trim().startsWith(">")) {
      const q = [];
      while (i < lines.length && lines[i].trim().startsWith(">")) {
        q.push(lines[i].trim().replace(/^>\s?/, ""));
        i++;
      }
      blocks.push(
        <blockquote key={`q-${i}`} className="my-2 border-l-2 border-cyan-400/60 bg-cyan-500/5 py-1.5 pl-3 text-sm text-slate-300">
          {renderInline(q.join(" "))}
        </blockquote>
      );
      continue;
    }
    if (/^\s*[-*+]\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) {
        const rawItem = lines[i].replace(/^\s*[-*+]\s+/, "");
        const chk = rawItem.match(/^\[(x|X| )\]\s+(.*)$/);
        if (chk) {
          const checked = chk[1].toLowerCase() === "x";
          items.push(
            <li key={i} className="flex items-start gap-2 text-sm leading-relaxed text-slate-200">
              <span className={`mt-1 inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded border text-[10px] ${checked ? "border-emerald-400 bg-emerald-400/20 text-emerald-300" : "border-white/25"}`}>
                {checked ? "✓" : ""}
              </span>
              <span className={checked ? "text-slate-400 line-through" : ""}>{renderInline(chk[2])}</span>
            </li>
          );
        } else {
          items.push(<li key={i} className="ml-4 list-disc text-sm leading-relaxed text-slate-200">{renderInline(rawItem)}</li>);
        }
        i++;
      }
      blocks.push(<ul key={`ul-${i}`} className="my-2 space-y-1">{items}</ul>);
      continue;
    }
    if (/^\s*\d+\.\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        items.push(<li key={i} className="ml-4 list-decimal text-sm leading-relaxed text-slate-200">{renderInline(lines[i].replace(/^\s*\d+\.\s+/, ""))}</li>);
        i++;
      }
      blocks.push(<ol key={`ol-${i}`} className="my-2 space-y-1">{items}</ol>);
      continue;
    }
    const para = [];
    while (i < lines.length && lines[i].trim() && !lines[i].trim().startsWith("```") && !/^(#{1,4}\s|[-*+]\s|\d+\.\s|>)/.test(lines[i].trim())) {
      para.push(lines[i].trim());
      i++;
    }
    blocks.push(<p key={`p-${i}`} className="my-2 text-sm leading-relaxed text-slate-200">{renderInline(para.join(" "))}</p>);
  }
  return <div className="space-y-1">{blocks}</div>;
}

export function parseMarkdownOutline(text = "") {
  const lines = text.split(/\r?\n/);
  const items = [];
  const stack = [];
  let counter = 0;

  for (const rawLine of lines) {
    if (!rawLine.trim()) continue;
    let depth = 0;
    let content = "";

    const headingM = rawLine.match(/^(#{1,6})\s+(.+)$/);
    const bulletM = rawLine.match(/^(\s*)(?:[-*+]|\d+\.)\s+(.+)$/);
    if (headingM) {
      depth = headingM[1].length - 1;
      content = headingM[2].trim();
    } else if (bulletM) {
      const spaces = bulletM[1].replace(/\t/g, "  ").length;
      depth = Math.floor(spaces / 2);
      content = bulletM[2].trim();
    } else {
      depth = 0;
      content = rawLine.trim();
    }

    let status = "TO_LEARN";
    const statusM = content.match(/^\[(x|X|~| )\]\s+(.+)$/);
    if (statusM) {
      if (statusM[1].toLowerCase() === "x") status = "ALREADY_LEARNED";
      else if (statusM[1] === "~") status = "TO_MASTER";
      content = statusM[2].trim();
    }

    let title = content;
    let short_definition = "";
    if (content.includes("::")) {
      const [t, ...rest] = content.split("::");
      title = t.trim();
      short_definition = rest.join("::").trim().slice(0, 300);
    }
    if (!title) continue;

    while (stack.length && stack[stack.length - 1].depth >= depth) {
      stack.pop();
    }
    const parent_temp_id = stack.length ? stack[stack.length - 1].temp_id : null;
    const temp_id = `imp_${counter++}`;
    items.push({ temp_id, parent_temp_id, title: title.slice(0, 200), status, short_definition, depth });
    stack.push({ depth, temp_id });
  }
  return items;
}

const STATUS_BADGE = {
  TO_LEARN: "[ ] To Learn",
  TO_MASTER: "[~] In Progress",
  ALREADY_LEARNED: "[x] Completed",
};

export function exportRoadmapToMarkdown(techTitle, nodes, edges) {
  const nodeMap = new Map(nodes.map((n) => [String(n.id), n]));
  const childrenMap = new Map();
  const hasParent = new Set();

  for (const e of edges) {
    const s = String(e.source), t = String(e.target);
    if (!nodeMap.has(s) || !nodeMap.has(t) || s === t) continue;
    if (!hasParent.has(t)) {
      hasParent.add(t);
      if (!childrenMap.has(s)) childrenMap.set(s, []);
      childrenMap.get(s).push(t);
    }
  }
  const roots = nodes.filter((n) => !hasParent.has(String(n.id)));
  const visited = new Set();
  const lines = [`# ${techTitle || "Roadmap"}`, ""];

  function walk(id, depth) {
    const sid = String(id);
    if (visited.has(sid)) return;
    visited.add(sid);
    const n = nodeMap.get(sid);
    if (!n) return;
    const heading = "#".repeat(Math.min(depth + 2, 6));
    lines.push(`${heading} ${n.data.label} — _${STATUS_BADGE[n.data.status] || n.data.status}_`);
    if (n.data.definition) lines.push("", `> ${n.data.definition}`);
    if (n.data.notes && n.data.notes.trim()) lines.push("", n.data.notes.trim());
    lines.push("");
    for (const cid of childrenMap.get(sid) || []) walk(cid, depth + 1);
  }

  for (const r of roots) walk(r.id, 0);
  for (const n of nodes) if (!visited.has(String(n.id))) walk(n.id, 0);

  const blob = new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  const slug = (techTitle || "roadmap").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  a.href = url;
  a.download = `${slug || "roadmap"}-notes.md`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
