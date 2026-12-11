import { useCallback, useEffect, useState } from "react";
import ReactFlow, { Background, Controls, Handle, Position, useEdgesState, useNodesState } from "reactflow";
import { Plus } from "lucide-react";
import { api } from "./api";
import { Modal, STATUS, TopicForm } from "./ui.jsx";

const PCT = { TO_LEARN: 0, TO_MASTER: 55, ALREADY_LEARNED: 100 };
const PILL = { TO_LEARN: "Pending", TO_MASTER: "Active", ALREADY_LEARNED: "Completed" };
function TopicNode({ data }) {
  const c = STATUS[data.status].color;
  return (
    <div style={{ borderColor: c, boxShadow: `0 0 20px -4px ${c}, inset 0 0 14px -8px ${c}` }}
      className="min-w-40 rounded-xl border bg-[#0b1224] px-3 py-2 text-sm">
      <Handle type="target" position={Position.Top} />
      <div className="mb-1 font-semibold">{data.label}</div>
      <div className="mb-1 h-1.5 overflow-hidden rounded bg-white/10"><div className="h-full" style={{ width: PCT[data.status] + "%", background: c }} /></div>
      <span className="rounded px-1.5 text-[10px] font-bold" style={{ color: c, border: `1px solid ${c}` }}>{PILL[data.status]}</span>
      <Handle type="source" position={Position.Bottom} />
    </div>
  );
}
const nodeTypes = { topic: TopicNode };

export default function Roadmap({ techId }) {
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const [tip, setTip] = useState(null);
  const [modal, setModal] = useState(null); // {node} | {new:true}
  const base = `/technologies/${techId}`;

  const load = useCallback(async () => {
    const r = await api.get(`${base}/roadmap/`);
    setNodes(r.nodes); setEdges(r.edges);
  }, [base]);
  useEffect(() => { load(); }, [load]);

  const onConnect = async (c) => {
    try { await api.post(`${base}/connections/`, { source_topic: +c.source, target_topic: +c.target }); load(); }
    catch (e) { alert(e.message); }
  };
  const save = async (f) => {
    const body = { title: f.title, status: f.status, short_definition: f.short_definition, detailed_notes: f.detailed_notes };
    if (modal.node) await api.patch(`${base}/topics/${modal.node.id}/`, body);
    else await api.post(`${base}/topics/`, { ...body, position_x: 80 + Math.random() * 300, position_y: 80 + Math.random() * 200 });
    setModal(null); load();
  };

  return (
    <div className="relative h-[62vh] overflow-hidden rounded-xl border border-[var(--edge)]">
      <button className="btn btn-primary absolute left-3 top-3 z-10 flex items-center gap-1" onClick={() => setModal({ new: true })}>
        <Plus size={16} /> Add node
      </button>
      <ReactFlow nodes={nodes} edges={edges} nodeTypes={nodeTypes} fitView colorMode="dark"
        onNodesChange={onNodesChange} onEdgesChange={onEdgesChange} onConnect={onConnect}
        onNodeDragStop={(_, n) => api.patch(`${base}/topics/${n.id}/`, { position_x: n.position.x, position_y: n.position.y })}
        onEdgeClick={async (_, e) => { if (confirm("Delete this connection?")) { await api.del(`${base}/connections/${e.id}/`); load(); } }}
        onNodeClick={(_, n) => { setTip(null); setModal({ node: n }); }}
        onNodeMouseMove={(ev, n) => setTip({ x: ev.clientX, y: ev.clientY, text: n.data.definition || "No definition yet — click to add one." })}
        onNodeMouseLeave={() => setTip(null)}>
        <Background color="#22304d" gap={22} /><Controls />
      </ReactFlow>
      {tip && (
        <div className="card pointer-events-none fixed z-50 max-w-xs px-3 py-2 text-sm" style={{ left: tip.x + 14, top: tip.y + 14 }}>
          {tip.text}
        </div>
      )}
      {modal && (
        <Modal title={modal.node ? "Edit node" : "Add node"} onClose={() => setModal(null)}>
          <TopicForm
            initial={modal.node && { title: modal.node.data.label, status: modal.node.data.status,
              short_definition: modal.node.data.definition, detailed_notes: modal.node.data.notes }}
            onSave={save}
            onDelete={modal.node && (async () => { await api.del(`${base}/topics/${modal.node.id}/`); setModal(null); load(); })} />
        </Modal>
      )}
    </div>
  );
}
