import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import ReactFlow, { Background, Controls, Handle, Position, useEdgesState, useNodesState } from "reactflow";
import { Plus, X } from "lucide-react";
import { api } from "./api";
import { Modal, STATUS, TopicForm, useToast } from "./ui.jsx";

const PCT = { TO_LEARN: 0, TO_MASTER: 55, ALREADY_LEARNED: 100 };
const PILL = { TO_LEARN: "Pending", TO_MASTER: "In progress", ALREADY_LEARNED: "Completed" };

function TopicNode({ data }) {
  const c = STATUS[data.status].color, pct = PCT[data.status];
  return (
    <div style={{ borderColor: c, boxShadow: `0 0 20px -6px ${c}`, "--g": c }}
      className={`min-w-40 rounded-xl border bg-[#11141D] px-4 py-3 text-sm ${data.status === "TO_MASTER" ? "node-live" : ""}`}>
      <Handle type="target" position={Position.Top} />
      <div className="mb-1.5 font-semibold">{data.label}</div>
      {pct > 0 && <div className="mb-1.5 h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full" style={{ width: pct + "%", background: c }} /></div>}
      <span className="rounded px-1.5 font-mono text-[10px] font-semibold" style={{ color: c, background: c + "1a" }}>{PILL[data.status]}</span>
      <Handle type="source" position={Position.Bottom} />
    </div>
  );
}
const nodeTypes = { topic: TopicNode };

export default function Roadmap({ techId, title, onClose }) {
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const [tip, setTip] = useState(null);
  const [modal, setModal] = useState(null);
  const [info, setInfo] = useState(null);
  const wrap = useRef(null);
  const toast = useToast();
  const base = `/technologies/${techId}`;

  const load = useCallback(async () => {
    const r = await api.get(`${base}/roadmap/`);
    setNodes(r.nodes); setEdges(r.edges.map((e) => ({ ...e, animated: true })));
  }, [base]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const k = (e) => { if (e.key === "Escape" && !modal) (info ? setInfo(null) : onClose()); };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, [modal, info]);

  const onConnect = async (c) => {
    try { await api.post(`${base}/connections/`, { source_topic: +c.source, target_topic: +c.target }); toast("Nodes linked"); load(); }
    catch (e) { toast(e.message, "err"); }
  };
  const save = async (f) => {
    const body = { title: f.title, status: f.status, short_definition: f.short_definition, detailed_notes: f.detailed_notes };
    if (modal.node) await api.patch(`${base}/topics/${modal.node.id}/`, body);
    else await api.post(`${base}/topics/`, { ...body, position_x: 80 + Math.random() * 300, position_y: 80 + Math.random() * 200 });
    setModal(null); load(); toast("Node saved");
  };

  return createPortal(
    <div className="fade-in fixed inset-0 z-[55] flex flex-col bg-[#090B10]" style={{ paddingTop: "env(safe-area-inset-top)" }}>
      <div className="flex items-center gap-3 border-b border-white/[0.06] px-4 py-3">
        <div className="min-w-0 flex-1">
          <p className="font-mono text-[10px] uppercase tracking-[.2em] text-[var(--mute)]">Roadmap</p>
          <h2 className="truncate text-lg font-extrabold">{title}</h2>
        </div>
        <button className="btn !p-2" aria-label="Close roadmap" onClick={onClose}><X size={18} /></button>
      </div>
      <div ref={wrap} className="relative min-h-0 flex-1 overflow-hidden">
        <button className="absolute left-3 top-3 z-10 flex items-center gap-1 rounded-lg border border-cyan-500/40 bg-[#161B26]/90 px-3 py-1.5 text-sm text-cyan-300 backdrop-blur transition hover:bg-cyan-500/15"
          onClick={() => setModal({ new: true })}><Plus size={16} /> Add node</button>
        <ReactFlow nodes={nodes} edges={edges} nodeTypes={nodeTypes} fitView colorMode="dark" connectionRadius={34} minZoom={0.3}
          onNodesChange={onNodesChange} onEdgesChange={onEdgesChange} onConnect={onConnect}
          onNodeDragStop={(_, n) => api.patch(`${base}/topics/${n.id}/`, { position_x: n.position.x, position_y: n.position.y })}
          onEdgeClick={async (_, e) => { if (confirm("Delete this connection?")) { await api.del(`${base}/connections/${e.id}/`); toast("Connection removed"); load(); } }}
          onPaneClick={() => setInfo(null)} onNodeDragStart={() => setInfo(null)}
          onNodeClick={(ev, n) => { setTip(null); const r = wrap.current.getBoundingClientRect();
            setInfo({ node: n, x: Math.max(8, Math.min(ev.clientX - r.left + 12, r.width - 270)), y: Math.max(8, Math.min(ev.clientY - r.top + 12, r.height - 230)) }); }}
          onNodeMouseMove={(ev, n) => setTip(info?.node.id === n.id ? null : { x: ev.clientX, y: ev.clientY, text: n.data.definition || "No definition yet. Tap for details." })}
          onNodeMouseLeave={() => setTip(null)}>
          <Background variant="dots" color="#2b3447" gap={20} size={1.8} />
          <Controls position="bottom-center" showInteractive={false} />
        </ReactFlow>
        {info && (
          <div className="glass pop absolute z-20 w-64 max-w-[calc(100%-16px)] p-3 text-sm" style={{ left: info.x, top: info.y }}>
            <div className="mb-1 flex items-start justify-between gap-2">
              <b>{info.node.data.label}</b>
              <button aria-label="Close" className="text-[var(--mute)] hover:text-white" onClick={() => setInfo(null)}>✕</button>
            </div>
            <span className="rounded px-1.5 font-mono text-[10px] font-semibold" style={{ color: STATUS[info.node.data.status].color, background: STATUS[info.node.data.status].color + "1a" }}>{PILL[info.node.data.status]}</span>
            <p className="mt-2">{info.node.data.definition || "No definition yet."}</p>
            {info.node.data.notes && <p className="mt-2 max-h-24 overflow-auto text-[var(--mute)]">{info.node.data.notes}</p>}
            <button className="btn mt-3 !min-h-0 !px-2 !py-1 text-xs" onClick={() => { setModal({ node: info.node }); setInfo(null); }}>Edit</button>
          </div>
        )}
        {tip && <div className="glass fade-in pointer-events-none fixed z-50 max-w-xs px-3 py-2 text-sm" style={{ left: tip.x + 14, top: tip.y + 14 }}>{tip.text}</div>}
      </div>
      {modal && (
        <Modal title={modal.node ? "Edit node" : "Add node"} onClose={() => setModal(null)}>
          <TopicForm
            initial={modal.node && { title: modal.node.data.label, status: modal.node.data.status,
              short_definition: modal.node.data.definition, detailed_notes: modal.node.data.notes }}
            onSave={save}
            onDelete={modal.node && (async () => { await api.del(`${base}/topics/${modal.node.id}/`); setModal(null); load(); toast("Node deleted"); })} />
        </Modal>
      )}
    </div>,
    document.body
  );
}
