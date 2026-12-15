import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import ReactFlow, {
  Background,
  ConnectionMode,
  Controls,
  MarkerType,
  MiniMap,
  PanOnScrollMode,
  ReactFlowProvider,
  useEdgesState,
  useNodesState,
  useReactFlow,
} from "reactflow";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowLeftRight,
  Check,
  Download,
  Eraser,
  FileText,
  GitBranch,
  GitCommitHorizontal,
  HelpCircle,
  Layers,
  ListTree,
  Lock,
  Map as MapIcon,
  Maximize2,
  Network,
  Plus,
  Redo2,
  Search,
  Share2,
  SlidersHorizontal,
  Sparkles,
  Tag,
  Trash2,
  Undo2,
  Unlock,
  Upload,
  Workflow,
  X,
  Zap,
} from "lucide-react";
import { api } from "./api";
import { Modal, useToast } from "./ui.jsx";
import { TopicNode, HybridEdge } from "./RoadmapNodes.jsx";
import NotesPanel from "./NotesPanel.jsx";
import OutlineView from "./OutlineView.jsx";
import NodeCreateModal from "./NodeCreateModal.jsx";
import {
  buildTreeFromGraph,
  computeLayout,
  getDescendants,
  inferHandles,
  layoutImportedItems,
} from "./roadmapLayout";
import { exportRoadmapToMarkdown, parseMarkdownOutline } from "./markdown.jsx";

const STATUS_CYCLE = { TO_LEARN: "TO_MASTER", TO_MASTER: "ALREADY_LEARNED", ALREADY_LEARNED: "TO_LEARN" };
const STATUS_HEX = { TO_LEARN: "#A78BFA", TO_MASTER: "#38BDF8", ALREADY_LEARNED: "#34D399" };
const PILL = { TO_LEARN: "Pending", TO_MASTER: "In Progress", ALREADY_LEARNED: "Completed" };
const OPPOSITE_HANDLE = { top: "bottom", bottom: "top", left: "right", right: "left" };

const nodeTypes = { topic: TopicNode };
const edgeTypes = { hybrid: HybridEdge };

function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

// Shallow (1-level deep) equality so unchanged nodes/edges keep the SAME object and React skips them.
function dataEqual(a, b) {
  if (a === b) return true;
  const ka = Object.keys(a), kb = Object.keys(b);
  if (ka.length !== kb.length) return false;
  for (const k of ka) {
    const x = a[k], y = b[k];
    if (Object.is(x, y)) continue;
    if (x && y && typeof x === "object" && typeof y === "object") {
      const xa = Object.keys(x);
      if (xa.length !== Object.keys(y).length) return false;
      for (const kk of xa) if (!Object.is(x[kk], y[kk])) return false;
      continue;
    }
    return false;
  }
  return true;
}

function useIsMobile() {
  const [m, setM] = useState(() => (typeof window !== "undefined" ? window.innerWidth < 768 : false));
  useEffect(() => {
    const onResize = () => setM(window.innerWidth < 768);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  return m;
}

function RoadmapInner({ techId, title, onClose, onChange }) {
  const isMobile = useIsMobile();
  useEffect(() => {
    document.body.classList.add("map-open");
    return () => document.body.classList.remove("map-open");
  }, []);

  const rf = useReactFlow();
  const toast = useToast();
  const base = `/technologies/${techId}`;

  const [rawNodes, setRawNodes] = useState([]);
  const [rawEdges, setRawEdges] = useState([]);
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);

  // View mode: Outline | Map (defaults to Outline on mobile, Map on desktop)
  const [view, setView] = useState(() => {
    const saved = localStorage.getItem(`wl_view_${techId}`);
    if (saved === "outline" || saved === "map") return saved;
    return typeof window !== "undefined" && window.innerWidth < 768 ? "outline" : "map";
  });

  // Style preferences persisted per technology (animated cables ON by default)
  const [stylePref, setStylePref] = useState(() =>
    readJSON(`wl_style_${techId}`, { defaultEdgeType: "bezier", defaultAnimated: true })
  );

  // Collapsed branches persisted per technology on device
  const [collapsedMap, setCollapsedMap] = useState(() => readJSON(`wl_collapse_${techId}`, {}));

  // Move parent + all children together by default (hold Alt or toggle OFF to move single node)
  const [moveGroup, setMoveGroup] = useState(true);

  const [syncState, setSyncState] = useState("idle"); // idle | saving | saved | err
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [selectedNodeId, setSelectedNodeId] = useState(null);
  const [notesNodeId, setNotesNodeId] = useState(null);
  const [quickPopup, setQuickPopup] = useState(null);
  const [spawnMenu, setSpawnMenu] = useState(null);
  const [createModal, setCreateModal] = useState(null); // { parentIds, style, coords, handles, insertOnEdge }
  const [edgeInspector, setEdgeInspector] = useState(null);
  const [edgeLabelDraft, setEdgeLabelDraft] = useState("");
  const [showStylePanel, setShowStylePanel] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [showImport, setShowImport] = useState(false);
  const [importText, setImportText] = useState("");
  const [showHelp, setShowHelp] = useState(false);
  const [showMiniMap, setShowMiniMap] = useState(false);
  const [panLocked, setPanLocked] = useState(() => (typeof window !== "undefined" ? window.innerWidth < 768 : false));
  const [showPinchHint, setShowPinchHint] = useState(() => {
    if (typeof window === "undefined") return false;
    return window.innerWidth < 768 && !localStorage.getItem("wl_pinch_hint_seen");
  });
  const [autoRenameId, setAutoRenameId] = useState(null);
  const [highlightId, setHighlightId] = useState(null);
  const [justCompletedId, setJustCompletedId] = useState(null);
  const [tip, setTip] = useState(null);

  // Session-only Undo / Redo stacks
  const [undoStack, setUndoStack] = useState([]);
  const [redoStack, setRedoStack] = useState([]);

  const wrapRef = useRef(null);
  const edgeInputRef = useRef(null);
  const connectStartRef = useRef(null);
  const dragCtxRef = useRef(null);
  const didInitialFit = useRef(false);
  const pendingSaveRef = useRef(Promise.resolve());
  const savedTimerRef = useRef(null);

  // Serialized save queue so load() can never overwrite fresh positions
  const trackSave = useCallback((fn) => {
    setSyncState("saving");
    if (savedTimerRef.current) clearTimeout(savedTimerRef.current);
    const next = pendingSaveRef.current
      .catch(() => {})
      .then(fn)
      .then((res) => {
        setSyncState("saved");
        savedTimerRef.current = setTimeout(() => setSyncState("idle"), 1600);
        return res;
      })
      .catch((err) => {
        setSyncState("err");
        throw err;
      });
    pendingSaveRef.current = next;
    return next;
  }, []);

  useEffect(() => {
    return () => {
      if (savedTimerRef.current) clearTimeout(savedTimerRef.current);
    };
  }, []);

  const switchView = (next) => {
    setView(next);
    localStorage.setItem(`wl_view_${techId}`, next);
    setQuickPopup(null);
    setSpawnMenu(null);
    setEdgeInspector(null);
  };

  const updateStylePref = (patch) => {
    setStylePref((prev) => {
      const next = { ...prev, ...patch };
      localStorage.setItem(`wl_style_${techId}`, JSON.stringify(next));
      return next;
    });
    if (patch.defaultEdgeType !== undefined) {
      // Preserve explicit timeline ("spine") edges when changing global Curved/Step/Straight default
      const overridden = rawEdges.filter(
        (e) => e.data?.edgeType && e.data.edgeType !== "default" && e.data.edgeType !== "spine"
      );
      if (overridden.length) {
        const ids = new Set(overridden.map((e) => String(e.id)));
        setRawEdges((prev) =>
          prev.map((e) => (ids.has(String(e.id)) ? { ...e, data: { ...e.data, edgeType: "default" } } : e))
        );
        trackSave(() =>
          api.post(`${base}/topics/positions/`, {
            edges: overridden.map((e) => ({ id: e.id, edge_type: "default" })),
          })
        ).catch(() => {});
      }
    }
    if (patch.defaultAnimated !== undefined) {
      const overridden = rawEdges.filter((e) => e.data?.animated !== null && e.data?.animated !== undefined);
      if (overridden.length) {
        setRawEdges((prev) => prev.map((e) => ({ ...e, data: { ...e.data, animated: null } })));
        trackSave(() =>
          Promise.all(overridden.map((e) => api.patch(`${base}/connections/${e.id}/`, { animated: null })))
        ).catch(() => {});
      }
    }
  };

  const load = useCallback(async () => {
    try {
      await pendingSaveRef.current;
    } catch {
      // ignore prior failed save
    }
    const r = await api.get(`${base}/roadmap/`);
    setRawNodes(r.nodes || []);
    setRawEdges(r.edges || []);
  }, [base]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (view === "map" && rawNodes.length > 0 && !didInitialFit.current) {
      didInitialFit.current = true;
      setTimeout(() => rf.fitView({ padding: 0.22, duration: 350 }), 60);
    }
  }, [view, rawNodes.length, rf]);

  // Undo/Redo helpers
  const capturePositions = useCallback(
    (list) =>
      (list || rawNodes).map((n) => ({
        id: n.id,
        position_x: n.position.x,
        position_y: n.position.y,
        node_style: n.data.nodeStyle || "default",
      })),
    [rawNodes]
  );

  const pushUndoEntry = useCallback((entry) => {
    setUndoStack((s) => [...s.slice(-24), entry]);
    setRedoStack([]);
  }, []);

  const applyPositionSnapshot = useCallback(
    async (snapNodes) => {
      const byId = new Map(snapNodes.map((s) => [String(s.id), s]));
      setRawNodes((prev) =>
        prev.map((n) => {
          const s = byId.get(String(n.id));
          if (!s) return n;
          return {
            ...n,
            position: { x: s.position_x, y: s.position_y },
            data: { ...n.data, nodeStyle: s.node_style || n.data.nodeStyle || "default" },
          };
        })
      );
      try {
        await trackSave(() => api.post(`${base}/topics/positions/`, { nodes: snapNodes }));
      } catch (e) {
        toast(e.message, "err");
      }
    },
    [base, trackSave, toast]
  );

  const handleUndo = useCallback(async () => {
    if (!undoStack.length) return;
    const entry = undoStack[undoStack.length - 1];
    setUndoStack((s) => s.slice(0, -1));

    if (entry.kind === "positions") {
      const currentSnap = capturePositions(rawNodes);
      setRedoStack((s) => [...s, { kind: "positions", nodes: currentSnap }]);
      await applyPositionSnapshot(entry.nodes);
      toast("Undone layout change");
    } else if (entry.kind === "edge_added") {
      try {
        await api.del(`${base}/connections/${entry.edge.id}/`);
        setRawEdges((prev) => prev.filter((e) => String(e.id) !== String(entry.edge.id)));
        setRedoStack((s) => [...s, { kind: "edge_added", edge: entry.edge }]);
        toast("Undone link");
      } catch (e) {
        toast(e.message, "err");
      }
    } else if (entry.kind === "edge_deleted") {
      try {
        const created = await api.post(`${base}/connections/`, {
          source_topic: +entry.edge.source,
          target_topic: +entry.edge.target,
          source_handle: entry.edge.sourceHandle || "bottom",
          target_handle: entry.edge.targetHandle || "top",
          edge_type: entry.edge.data?.edgeType || "default",
          label: entry.edge.data?.label || "",
          animated: entry.edge.data?.animated ?? null,
        });
        const restored = { ...entry.edge, id: String(created.id) };
        setRawEdges((prev) => [...prev, restored]);
        setRedoStack((s) => [...s, { kind: "edge_deleted", edge: restored }]);
        toast("Restored link");
      } catch (e) {
        toast(e.message, "err");
      }
    }
  }, [undoStack, rawNodes, capturePositions, applyPositionSnapshot, base, toast]);

  const handleRedo = useCallback(async () => {
    if (!redoStack.length) return;
    const entry = redoStack[redoStack.length - 1];
    setRedoStack((s) => s.slice(0, -1));

    if (entry.kind === "positions") {
      const currentSnap = capturePositions(rawNodes);
      setUndoStack((s) => [...s, { kind: "positions", nodes: currentSnap }]);
      await applyPositionSnapshot(entry.nodes);
      toast("Redone layout change");
    } else if (entry.kind === "edge_added") {
      try {
        const created = await api.post(`${base}/connections/`, {
          source_topic: +entry.edge.source,
          target_topic: +entry.edge.target,
          source_handle: entry.edge.sourceHandle || "bottom",
          target_handle: entry.edge.targetHandle || "top",
          edge_type: entry.edge.data?.edgeType || "default",
          label: entry.edge.data?.label || "",
          animated: entry.edge.data?.animated ?? null,
        });
        const recreated = { ...entry.edge, id: String(created.id) };
        setRawEdges((prev) => [...prev, recreated]);
        setUndoStack((s) => [...s, { kind: "edge_added", edge: recreated }]);
        toast("Redone link");
      } catch (e) {
        toast(e.message, "err");
      }
    } else if (entry.kind === "edge_deleted") {
      try {
        await api.del(`${base}/connections/${entry.edge.id}/`);
        setRawEdges((prev) => prev.filter((e) => String(e.id) !== String(entry.edge.id)));
        setUndoStack((s) => [...s, { kind: "edge_deleted", edge: entry.edge }]);
        toast("Removed link again");
      } catch (e) {
        toast(e.message, "err");
      }
    }
  }, [redoStack, rawNodes, capturePositions, applyPositionSnapshot, base, toast]);

  // CRUD actions
  const handleRename = useCallback(
    async (id, newTitle) => {
      setRawNodes((prev) =>
        prev.map((n) => (String(n.id) === String(id) ? { ...n, data: { ...n.data, label: newTitle } } : n))
      );
      try {
        await trackSave(() => api.patch(`${base}/topics/${id}/`, { title: newTitle }));
        onChange?.();
      } catch (e) {
        toast(e.message, "err");
        load();
      }
    },
    [base, trackSave, load, onChange, toast]
  );

  const handleCycleStatus = useCallback(
    async (id) => {
      const target = rawNodes.find((n) => String(n.id) === String(id));
      if (!target) return;
      const nextStatus = STATUS_CYCLE[target.data.status] || "TO_LEARN";
      setRawNodes((prev) =>
        prev.map((n) => (String(n.id) === String(id) ? { ...n, data: { ...n.data, status: nextStatus } } : n))
      );
      if (nextStatus === "ALREADY_LEARNED") {
        setJustCompletedId(String(id));
        setTimeout(() => setJustCompletedId((cur) => (cur === String(id) ? null : cur)), 700);
        toast(`Completed "${target.data.label}" (+50 XP)`);
      }
      try {
        await trackSave(() => api.patch(`${base}/topics/${id}/`, { status: nextStatus }));
        onChange?.();
      } catch (e) {
        toast(e.message, "err");
        load();
      }
    },
    [rawNodes, base, trackSave, load, onChange, toast]
  );

  // Change / flip / remove a single node's style AND sync its incoming edges cleanly
  const handleChangeNodeStyle = useCallback(
    async (id, nextStyle) => {
      const sid = String(id);
      const target = rawNodes.find((n) => String(n.id) === sid);
      if (!target) return;

      pushUndoEntry({ kind: "positions", nodes: capturePositions(rawNodes) });

      setRawNodes((prev) =>
        prev.map((n) => (String(n.id) === sid ? { ...n, data: { ...n.data, nodeStyle: nextStyle } } : n))
      );

      const edgeUpdates = [];
      if (nextStyle === "spine" || nextStyle === "spine-left") {
        const desiredTargetHandle = nextStyle === "spine-left" ? "right" : "left";
        for (const e of rawEdges) {
          if (String(e.target) === sid) {
            edgeUpdates.push({ id: e.id, target_handle: desiredTargetHandle, edge_type: "spine" });
          }
        }
        if (edgeUpdates.length) {
          const eIds = new Set(edgeUpdates.map((u) => String(u.id)));
          setRawEdges((prev) =>
            prev.map((e) =>
              eIds.has(String(e.id))
                ? { ...e, targetHandle: desiredTargetHandle, data: { ...e.data, edgeType: "spine" } }
                : e
            )
          );
        }
      } else {
        for (const e of rawEdges) {
          if (String(e.target) === sid && e.data?.edgeType === "spine") {
            edgeUpdates.push({ id: e.id, edge_type: "default" });
          }
        }
        if (edgeUpdates.length) {
          const eIds = new Set(edgeUpdates.map((u) => String(u.id)));
          setRawEdges((prev) =>
            prev.map((e) =>
              eIds.has(String(e.id)) ? { ...e, data: { ...e.data, edgeType: "default" } } : e
            )
          );
        }
      }

      try {
        await trackSave(() =>
          api.post(`${base}/topics/positions/`, {
            nodes: [{ id: sid, node_style: nextStyle }],
            edges: edgeUpdates,
          })
        );
        const msgMap = {
          default: "Timeline removed",
          spine: "Switched to Timeline (Right)",
          "spine-left": "Switched to Timeline (Left)",
          hub: "Switched to Radial Hub",
        };
        toast(msgMap[nextStyle] || "Node style updated");
      } catch (e) {
        toast(e.message, "err");
        load();
      }
    },
    [rawNodes, rawEdges, pushUndoEntry, capturePositions, base, trackSave, load, toast]
  );

  // Toggle Timeline directly on ANY edge (Add Timeline / Remove Timeline from Edge Inspector or Milestone Dot)
  const toggleTimelineOnEdge = useCallback(
    async (edgeId, enable) => {
      const sid = String(edgeId);
      const edge = rawEdges.find((e) => String(e.id) === sid);
      if (!edge) return;

      const tgtId = String(edge.target);
      const tgtNode = rawNodes.find((n) => String(n.id) === tgtId);
      const nextEdgeType = enable ? "spine" : "default";

      setRawEdges((prev) =>
        prev.map((e) => (String(e.id) === sid ? { ...e, data: { ...e.data, edgeType: nextEdgeType } } : e))
      );

      const nodeUpdates = [];
      if (!enable && tgtNode && (tgtNode.data.nodeStyle === "spine" || tgtNode.data.nodeStyle === "spine-left")) {
        nodeUpdates.push({ id: tgtId, node_style: "default" });
        setRawNodes((prev) =>
          prev.map((n) => (String(n.id) === tgtId ? { ...n, data: { ...n.data, nodeStyle: "default" } } : n))
        );
      }

      try {
        await trackSave(() =>
          api.post(`${base}/topics/positions/`, {
            nodes: nodeUpdates,
            edges: [{ id: sid, edge_type: nextEdgeType }],
          })
        );
        toast(enable ? "Timeline added to line" : "Timeline removed from line");
      } catch (e) {
        toast(e.message, "err");
        load();
      }
    },
    [rawEdges, rawNodes, base, trackSave, load, toast]
  );

  // Clear timeline markers on a branch or entire map WITHOUT moving any node positions
  const clearTimelineStyles = useCallback(
    async (anchorId = null) => {
      const scopeIds = anchorId
        ? new Set([String(anchorId), ...getDescendants(anchorId, rawEdges)])
        : new Set(rawNodes.map((n) => String(n.id)));

      const affectedNodes = rawNodes.filter(
        (n) => scopeIds.has(String(n.id)) && (n.data.nodeStyle === "spine" || n.data.nodeStyle === "spine-left")
      );
      const affectedEdges = rawEdges.filter(
        (e) => (scopeIds.has(String(e.source)) || scopeIds.has(String(e.target))) && e.data?.edgeType === "spine"
      );

      if (!affectedNodes.length && !affectedEdges.length) {
        toast("No timeline markers to remove");
        return;
      }

      pushUndoEntry({ kind: "positions", nodes: capturePositions(rawNodes) });
      const nIds = new Set(affectedNodes.map((n) => String(n.id)));
      const eIds = new Set(affectedEdges.map((e) => String(e.id)));

      if (nIds.size) {
        setRawNodes((prev) =>
          prev.map((n) => (nIds.has(String(n.id)) ? { ...n, data: { ...n.data, nodeStyle: "default" } } : n))
        );
      }
      if (eIds.size) {
        setRawEdges((prev) =>
          prev.map((e) => (eIds.has(String(e.id)) ? { ...e, data: { ...e.data, edgeType: "default" } } : e))
        );
      }

      try {
        await trackSave(() =>
          api.post(`${base}/topics/positions/`, {
            nodes: affectedNodes.map((n) => ({ id: String(n.id), node_style: "default" })),
            edges: affectedEdges.map((e) => ({ id: String(e.id), edge_type: "default" })),
          })
        );
        setSpawnMenu(null);
        setShowStylePanel(false);
        toast("Timeline markers cleared");
      } catch (e) {
        toast(e.message, "err");
        load();
      }
    },
    [rawNodes, rawEdges, pushUndoEntry, capturePositions, base, trackSave, load, toast]
  );

  const handleSaveNotes = useCallback(
    async (id, payload) => {
      const prevNode = rawNodes.find((n) => String(n.id) === String(id));
      await trackSave(() => api.patch(`${base}/topics/${id}/`, payload));
      setRawNodes((prev) =>
        prev.map((n) =>
          String(n.id) === String(id)
            ? {
                ...n,
                data: {
                  ...n.data,
                  label: payload.title,
                  status: payload.status,
                  definition: payload.short_definition,
                  notes: payload.detailed_notes,
                },
              }
            : n
        )
      );
      if (prevNode && prevNode.data.status !== "ALREADY_LEARNED" && payload.status === "ALREADY_LEARNED") {
        setJustCompletedId(String(id));
        setTimeout(() => setJustCompletedId((cur) => (cur === String(id) ? null : cur)), 700);
      }
      onChange?.();
    },
    [rawNodes, base, trackSave, onChange]
  );

  // Optimistic zero-rearrange node deletion
  const handleDeleteNode = useCallback(
    async (id) => {
      const sid = String(id);
      try {
        await pendingSaveRef.current.catch(() => {});
        await api.del(`${base}/topics/${sid}/`);
        setRawNodes((prev) => prev.filter((n) => String(n.id) !== sid));
        setRawEdges((prev) => prev.filter((e) => String(e.source) !== sid && String(e.target) !== sid));
        setCollapsedMap((prev) => {
          if (!(sid in prev)) return prev;
          const next = { ...prev };
          delete next[sid];
          localStorage.setItem(`wl_collapse_${techId}`, JSON.stringify(next));
          return next;
        });
        if (String(notesNodeId) === sid) setNotesNodeId(null);
        if (String(selectedNodeId) === sid) setSelectedNodeId(null);
        setQuickPopup(null);
        setSpawnMenu(null);
        onChange?.();
        toast("Topic deleted");
      } catch (e) {
        toast(e.message, "err");
        load();
      }
    },
    [base, techId, notesNodeId, selectedNodeId, onChange, toast, load]
  );

  const handleToggleCollapse = useCallback(
    (id) => {
      setCollapsedMap((prev) => {
        const next = { ...prev, [id]: !prev[id] };
        localStorage.setItem(`wl_collapse_${techId}`, JSON.stringify(next));
        return next;
      });
    },
    [techId]
  );

  // Open direct Add Topic modal (supports 0, 1, multiple parents, OR inserting a step directly on an existing line)
  const openCreateModal = useCallback((opts = {}) => {
    setSpawnMenu(null);
    setQuickPopup(null);
    setEdgeInspector(null);
    setShowStylePanel(false);
    setCreateModal({
      parentIds: (opts.parentIds || []).filter(Boolean).map(String),
      style: opts.style || "default",
      coords: opts.coords || null,
      handles: opts.handles || null,
      insertOnEdge: opts.insertOnEdge || null,
    });
  }, []);

  // Open Insert Step modal for a specific edge
  const openInsertStepOnEdge = useCallback(
    (edgeId) => {
      const edge = rawEdges.find((e) => String(e.id) === String(edgeId));
      if (!edge) return;
      const src = rawNodes.find((n) => String(n.id) === String(edge.source));
      const tgt = rawNodes.find((n) => String(n.id) === String(edge.target));
      const midCoords =
        src && tgt
          ? { x: Math.round((src.position.x + tgt.position.x) / 2), y: Math.round((src.position.y + tgt.position.y) / 2) }
          : null;
      openCreateModal({
        parentIds: [String(edge.source)],
        style: tgt?.data?.nodeStyle === "spine-left" ? "spine-left" : "spine",
        coords: midCoords,
        insertOnEdge: edge,
      });
    },
    [rawEdges, rawNodes, openCreateModal]
  );

  // Create node from NodeCreateModal (including splitting an edge if insertOnEdge is active!)
  const handleCreateFromModal = useCallback(
    async ({ title: newTitle, status, node_style, short_definition, detailed_notes, parentIds }) => {
      const ctx = createModal || {};
      const parents = (parentIds || [])
        .map((pid) => rawNodes.find((n) => String(n.id) === String(pid)))
        .filter(Boolean);

      const toUncollapse = parentIds.filter((pid) => collapsedMap[pid]);
      if (toUncollapse.length) {
        setCollapsedMap((prev) => {
          const next = { ...prev };
          for (const pid of toUncollapse) next[pid] = false;
          localStorage.setItem(`wl_collapse_${techId}`, JSON.stringify(next));
          return next;
        });
      }

      let x = 160 + Math.round(Math.random() * 140);
      let y = 100 + Math.round(Math.random() * 100);

      if (ctx.coords) {
        x = Math.round(ctx.coords.x);
        y = Math.round(ctx.coords.y);
      } else if (parents.length === 1) {
        const p = parents[0];
        const existingKids = rawEdges.filter((e) => String(e.source) === String(p.id));
        if (node_style === "spine") {
          x = Math.round(p.position.x + 175);
          y = Math.round(p.position.y + 145 + existingKids.length * 135);
        } else if (node_style === "spine-left") {
          x = Math.round(p.position.x - 175);
          y = Math.round(p.position.y + 145 + existingKids.length * 135);
        } else {
          x = Math.round(p.position.x + (existingKids.length - 0.5) * 235);
          y = Math.round(p.position.y + 175);
        }
      } else if (parents.length > 1) {
        const avgX = parents.reduce((s, p) => s + p.position.x, 0) / parents.length;
        const maxY = Math.max(...parents.map((p) => p.position.y));
        x = Math.round(avgX);
        y = Math.round(maxY + 185);
      } else if (rawNodes.length) {
        const maxY = Math.max(...rawNodes.map((n) => n.position.y));
        x = 180;
        y = Math.round(maxY + 165);
      }

      await pendingSaveRef.current.catch(() => {});
      const created = await api.post(`${base}/topics/`, {
        title: newTitle,
        status,
        short_definition,
        detailed_notes,
        position_x: x,
        position_y: y,
        node_style,
      });

      const createdNodeStub = { position: { x, y } };
      const newEdges = [];
      const isSpineStyle = node_style === "spine" || node_style === "spine-left";

      // If inserting along an existing edge A -> B, delete A -> B and link A -> New -> B
      let removedEdgeId = null;
      if (ctx.insertOnEdge) {
        removedEdgeId = String(ctx.insertOnEdge.id);
        try {
          await api.del(`${base}/connections/${removedEdgeId}/`);
        } catch {
          removedEdgeId = null;
        }
      }

      for (let i = 0; i < parents.length; i++) {
        const p = parents[i];
        let sh = "bottom";
        let th = "top";
        let etype = isSpineStyle ? "spine" : "default";
        if (i === 0 && ctx.handles) {
          sh = ctx.handles.sourceHandle || "bottom";
          th = ctx.handles.targetHandle || "top";
        } else if (node_style === "spine" && parents.length === 1 && !ctx.insertOnEdge) {
          sh = "bottom";
          th = "left";
          etype = "spine";
        } else if (node_style === "spine-left" && parents.length === 1 && !ctx.insertOnEdge) {
          sh = "bottom";
          th = "right";
          etype = "spine";
        } else {
          const inf = inferHandles(p, createdNodeStub);
          sh = inf.sourceHandle;
          th = inf.targetHandle;
        }
        const edgeRes = await api.post(`${base}/connections/`, {
          source_topic: +p.id,
          target_topic: created.id,
          source_handle: sh,
          target_handle: th,
          edge_type: etype,
        });
        newEdges.push({
          id: String(edgeRes.id),
          source: String(p.id),
          target: String(created.id),
          sourceHandle: sh,
          targetHandle: th,
          type: "hybrid",
          data: { edgeType: etype, label: "", animated: null },
        });
      }

      // Complete the second half New -> B when inserting on a line
      if (ctx.insertOnEdge) {
        const oldTargetId = String(ctx.insertOnEdge.target);
        const oldTargetNode = rawNodes.find((n) => String(n.id) === oldTargetId);
        const inf2 = inferHandles(createdNodeStub, oldTargetNode);
        const etype2 = isSpineStyle || ctx.insertOnEdge.data?.edgeType === "spine" ? "spine" : "default";
        const edgeRes2 = await api.post(`${base}/connections/`, {
          source_topic: created.id,
          target_topic: +oldTargetId,
          source_handle: inf2.sourceHandle,
          target_handle: inf2.targetHandle,
          edge_type: etype2,
        });
        newEdges.push({
          id: String(edgeRes2.id),
          source: String(created.id),
          target: oldTargetId,
          sourceHandle: inf2.sourceHandle,
          targetHandle: inf2.targetHandle,
          type: "hybrid",
          data: { edgeType: etype2, label: ctx.insertOnEdge.data?.label || "", animated: null },
        });
      }

      const newNodeObj = {
        id: String(created.id),
        type: "topic",
        position: { x, y },
        data: {
          label: created.title,
          status: created.status,
          definition: created.short_definition || "",
          notes: created.detailed_notes || "",
          nodeStyle: created.node_style || "default",
          order: created.order || 0,
        },
      };

      setRawNodes((prev) => [...prev, newNodeObj]);
      setRawEdges((prev) => [
        ...prev.filter((e) => (removedEdgeId ? String(e.id) !== removedEdgeId : true)),
        ...newEdges,
      ]);
      setCreateModal(null);
      onChange?.();
      setSelectedNodeId(String(created.id));
      toast(
        ctx.insertOnEdge
          ? `Inserted "${newTitle}" onto line`
          : parents.length > 1
            ? `Created "${newTitle}" linked to ${parents.length} parents`
            : `Created "${newTitle}"`
      );
      if (view === "map") {
        setTimeout(() => rf.setCenter(x + 100, y + 45, { zoom: Math.max(rf.getZoom?.() || 0.9, 0.85), duration: 350 }), 80);
      }
    },
    [createModal, rawNodes, rawEdges, collapsedMap, techId, base, onChange, view, rf, toast]
  );

  // Quick Multi-Branch (3) fan-out helper
  const spawnMultiBranch = useCallback(
    async (parentId) => {
      const parent = rawNodes.find((n) => String(n.id) === String(parentId));
      if (!parent) return;
      await pendingSaveRef.current.catch(() => {});
      const existingKids = rawEdges.filter((e) => String(e.source) === String(parentId));
      const baseY = parent.position.y + 175;
      const startX = parent.position.x - 245;
      const createdNodes = [];
      const createdEdges = [];
      for (let i = 0; i < 3; i++) {
        const px = Math.round(startX + i * 245);
        const py = Math.round(baseY);
        const created = await api.post(`${base}/topics/`, {
          title: `Branch ${existingKids.length + i + 1}`,
          status: "TO_LEARN",
          position_x: px,
          position_y: py,
          node_style: "default",
        });
        const edgeRes = await api.post(`${base}/connections/`, {
          source_topic: +parent.id,
          target_topic: created.id,
          source_handle: "bottom",
          target_handle: "top",
          edge_type: "default",
        });
        createdNodes.push({
          id: String(created.id),
          type: "topic",
          position: { x: px, y: py },
          data: {
            label: created.title,
            status: created.status,
            definition: "",
            notes: "",
            nodeStyle: "default",
            order: created.order || 0,
          },
        });
        createdEdges.push({
          id: String(edgeRes.id),
          source: String(parent.id),
          target: String(created.id),
          sourceHandle: "bottom",
          targetHandle: "top",
          type: "hybrid",
          data: { edgeType: "default", label: "", animated: null },
        });
      }
      setRawNodes((prev) => [...prev, ...createdNodes]);
      setRawEdges((prev) => [...prev, ...createdEdges]);
      onChange?.();
      setAutoRenameId(createdNodes[0].id);
      setSelectedNodeId(createdNodes[0].id);
      setSpawnMenu(null);
      toast("Added 3 branches");
    },
    [rawNodes, rawEdges, base, onChange, toast]
  );

  // Branch-level or Whole-map Non-Destructive Layout
  const applyLayout = useCallback(
    async (mode, anchorId = null) => {
      if (!rawNodes.length) return;
      pushUndoEntry({ kind: "positions", nodes: capturePositions(rawNodes) });
      const { nodeUpdates, edgeUpdates } = computeLayout(mode, anchorId, rawNodes, rawEdges);
      const nMap = new Map(nodeUpdates.map((u) => [String(u.id), u]));
      const eMap = new Map(edgeUpdates.map((u) => [String(u.id), u]));

      setRawNodes((prev) =>
        prev.map((n) => {
          const u = nMap.get(String(n.id));
          if (!u) return n;
          return { ...n, position: { x: u.position_x, y: u.position_y }, data: { ...n.data, nodeStyle: u.node_style } };
        })
      );
      setRawEdges((prev) =>
        prev.map((e) => {
          const u = eMap.get(String(e.id));
          if (!u) return e;
          return {
            ...e,
            sourceHandle: u.source_handle,
            targetHandle: u.target_handle,
            data: { ...e.data, ...(u.edge_type ? { edgeType: u.edge_type } : {}) },
          };
        })
      );

      try {
        await trackSave(() => api.post(`${base}/topics/positions/`, { nodes: nodeUpdates, edges: edgeUpdates }));
        setSpawnMenu(null);
        setShowStylePanel(false);
        const labelMap = {
          tree: "Top-Down Tree",
          flow: "Left-to-Right Flow",
          spine: "Timeline (Right)",
          "spine-left": "Timeline (Left)",
          "spine-both": "Timeline (Left & Right)",
          radial: "Radial Mind-Map",
        };
        toast(anchorId ? `Branch arranged as ${labelMap[mode]}` : `Map arranged as ${labelMap[mode]}`);
        if (!anchorId) setTimeout(() => rf.fitView({ padding: 0.2, duration: 380 }), 80);
      } catch (e) {
        toast(e.message, "err");
        load();
      }
    },
    [rawNodes, rawEdges, pushUndoEntry, capturePositions, base, trackSave, load, rf, toast]
  );

  // Edge actions
  const updateEdge = useCallback(
    async (edgeId, patch) => {
      setRawEdges((prev) =>
        prev.map((e) =>
          String(e.id) === String(edgeId)
            ? {
                ...e,
                data: {
                  ...e.data,
                  ...(patch.edge_type !== undefined ? { edgeType: patch.edge_type } : {}),
                  ...(patch.label !== undefined ? { label: patch.label } : {}),
                  ...(patch.animated !== undefined ? { animated: patch.animated } : {}),
                },
              }
            : e
        )
      );
      try {
        await trackSave(() => api.patch(`${base}/connections/${edgeId}/`, patch));
      } catch (e) {
        toast(e.message, "err");
        load();
      }
    },
    [base, trackSave, load, toast]
  );

  // Optimistic edge deletion (zero node rearrangement!)
  const deleteEdge = useCallback(
    async (edgeId) => {
      const sid = String(edgeId);
      const existing = rawEdges.find((e) => String(e.id) === sid);
      try {
        await api.del(`${base}/connections/${sid}/`);
        setRawEdges((prev) => prev.filter((e) => String(e.id) !== sid));
        if (existing) pushUndoEntry({ kind: "edge_deleted", edge: existing });
        setEdgeInspector(null);
        toast("Connection removed");
      } catch (e) {
        toast(e.message, "err");
        load();
      }
    },
    [rawEdges, base, pushUndoEntry, load, toast]
  );

  const addParentLink = useCallback(
    async (parentId, childId) => {
      const srcNode = rawNodes.find((n) => String(n.id) === String(parentId));
      const tgtNode = rawNodes.find((n) => String(n.id) === String(childId));
      const inf = inferHandles(srcNode, tgtNode);
      try {
        const created = await api.post(`${base}/connections/`, {
          source_topic: +parentId,
          target_topic: +childId,
          source_handle: inf.sourceHandle,
          target_handle: inf.targetHandle,
          edge_type: "default",
        });
        const newEdge = {
          id: String(created.id),
          source: String(parentId),
          target: String(childId),
          sourceHandle: inf.sourceHandle,
          targetHandle: inf.targetHandle,
          type: "hybrid",
          data: { edgeType: "default", label: "", animated: null },
        };
        setRawEdges((prev) => [...prev, newEdge]);
        pushUndoEntry({ kind: "edge_added", edge: newEdge });
        toast("Parent linked");
      } catch (e) {
        toast(e.message, "err");
      }
    },
    [rawNodes, base, pushUndoEntry, toast]
  );

  // Connect handler (drag or tap-to-connect via connectOnClick)
  const onConnect = useCallback(
    async (params) => {
      if (!params.source || !params.target || params.source === params.target) return;
      try {
        const sh = params.sourceHandle || "bottom";
        const th = params.targetHandle || "top";
        const created = await api.post(`${base}/connections/`, {
          source_topic: +params.source,
          target_topic: +params.target,
          source_handle: sh,
          target_handle: th,
          edge_type: "default",
        });
        const newEdge = {
          id: String(created.id),
          source: String(params.source),
          target: String(params.target),
          sourceHandle: sh,
          targetHandle: th,
          type: "hybrid",
          data: { edgeType: "default", label: "", animated: null },
        };
        setRawEdges((prev) => [...prev, newEdge]);
        pushUndoEntry({ kind: "edge_added", edge: newEdge });
        toast("Nodes linked");
      } catch (e) {
        toast(e.message, "err");
      }
    },
    [base, pushUndoEntry, toast]
  );

  // Drag-to-Spawn onto empty canvas space -> opens Create Modal pre-linked to source node
  const onConnectStart = useCallback((_, { nodeId, handleId }) => {
    connectStartRef.current = { nodeId, handleId: handleId || "bottom" };
  }, []);

  const onConnectEnd = useCallback(
    (event) => {
      const started = connectStartRef.current;
      connectStartRef.current = null;
      if (!started) return;
      const targetEl = event.target;
      if (!targetEl || !targetEl.classList?.contains("react-flow__pane")) return;
      const clientX = event.changedTouches ? event.changedTouches[0].clientX : event.clientX;
      const clientY = event.changedTouches ? event.changedTouches[0].clientY : event.clientY;
      const rect = wrapRef.current?.getBoundingClientRect();
      const pos = rf.screenToFlowPosition
        ? rf.screenToFlowPosition({ x: clientX, y: clientY })
        : rf.project({ x: clientX - (rect?.left || 0), y: clientY - (rect?.top || 0) });
      const sh = started.handleId || "bottom";
      const th = OPPOSITE_HANDLE[sh] || "top";
      openCreateModal({
        parentIds: [started.nodeId],
        style: "default",
        coords: { x: pos.x - 95, y: pos.y - 36 },
        handles: { sourceHandle: sh, targetHandle: th },
      });
    },
    [rf, openCreateModal]
  );

  // Drag Parent -> EVERY Child & Descendant moves together with exact relative position
  const dragRaf = useRef(0);
  const onNodeDragStart = useCallback(
    (ev, draggedNode) => {
      wrapRef.current?.classList.add("is-moving");
      setQuickPopup((p) => (p ? null : p));
      setSpawnMenu((p) => (p ? null : p));
      setEdgeInspector((p) => (p ? null : p));
      setTip((p) => (p ? null : p));
      const startPositions = new Map(rawNodes.map((n) => [String(n.id), { ...n.position }]));
      const moveSubtree = moveGroup && !ev.altKey;
      const descendants = moveSubtree ? getDescendants(draggedNode.id, rawEdges) : new Set();
      dragCtxRef.current = {
        rootId: String(draggedNode.id),
        origin: { ...draggedNode.position },
        descendants,
        startPositions,
        snapshotBefore: capturePositions(rawNodes),
      };
    },
    [rawNodes, rawEdges, moveGroup, capturePositions]
  );

  const onNodeDrag = useCallback(
    (_, draggedNode) => {
      const ctx = dragCtxRef.current;
      if (!ctx || !ctx.descendants.size) return;
      const dx = draggedNode.position.x - ctx.origin.x;
      const dy = draggedNode.position.y - ctx.origin.y;
      if (dragRaf.current) cancelAnimationFrame(dragRaf.current);
      dragRaf.current = requestAnimationFrame(() => {
        dragRaf.current = 0;
        setNodes((prev) =>
          prev.map((n) => {
            if (!ctx.descendants.has(String(n.id))) return n;
            const orig = ctx.startPositions.get(String(n.id));
            if (!orig) return n;
            return { ...n, position: { x: Math.round(orig.x + dx), y: Math.round(orig.y + dy) } };
          })
        );
      });
    },
    [setNodes]
  );

  const onNodeDragStop = useCallback(
    async (_, draggedNode) => {
      wrapRef.current?.classList.remove("is-moving");
      if (dragRaf.current) {
        cancelAnimationFrame(dragRaf.current);
        dragRaf.current = 0;
      }
      const ctx = dragCtxRef.current;
      dragCtxRef.current = null;
      const rootId = String(draggedNode.id);
      const dx = ctx ? draggedNode.position.x - ctx.origin.x : 0;
      const dy = ctx ? draggedNode.position.y - ctx.origin.y : 0;
      if (ctx && Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
      if (ctx) pushUndoEntry({ kind: "positions", nodes: ctx.snapshotBefore });

      const movedIds = new Set([rootId]);
      if (ctx?.descendants.size) {
        for (const d of ctx.descendants) movedIds.add(d);
      }

      const finalPosMap = new Map();
      const updates = [];
      for (const nid of movedIds) {
        let pos;
        if (nid === rootId) {
          pos = { x: Math.round(draggedNode.position.x), y: Math.round(draggedNode.position.y) };
        } else {
          const orig = ctx?.startPositions.get(nid);
          if (!orig) continue;
          pos = { x: Math.round(orig.x + dx), y: Math.round(orig.y + dy) };
        }
        if (!Number.isFinite(pos.x) || !Number.isFinite(pos.y)) continue;
        finalPosMap.set(nid, pos);
        updates.push({ id: nid, position_x: pos.x, position_y: pos.y });
      }

      if (!updates.length) return;

      setNodes((prev) =>
        prev.map((n) => {
          const pos = finalPosMap.get(String(n.id));
          return pos ? { ...n, position: pos } : n;
        })
      );
      setRawNodes((prev) =>
        prev.map((n) => {
          const pos = finalPosMap.get(String(n.id));
          return pos ? { ...n, position: pos } : n;
        })
      );

      try {
        if (updates.length === 1) {
          await trackSave(() =>
            api.patch(`${base}/topics/${updates[0].id}/`, {
              position_x: updates[0].position_x,
              position_y: updates[0].position_y,
            })
          );
        } else {
          await trackSave(() => api.post(`${base}/topics/positions/`, { nodes: updates }));
        }
      } catch (e) {
        toast(`Could not save position: ${e.message}`, "err");
      }
    },
    [base, pushUndoEntry, setNodes, trackSave, toast]
  );

  // Derived tree, parent counts, and collapsed hidden set
  const { childrenMap, parentMap, branchStats, nodeMap } = useMemo(
    () => buildTreeFromGraph(rawNodes, rawEdges),
    [rawNodes, rawEdges]
  );

  const incomingCountMap = useMemo(() => {
    const m = new Map();
    for (const e of rawEdges) {
      const t = String(e.target);
      m.set(t, (m.get(t) || 0) + 1);
    }
    return m;
  }, [rawEdges]);

  const { hiddenIds, hiddenCountByParent } = useMemo(() => {
    const hidden = new Set();
    const counts = new Map();
    for (const [id, isCol] of Object.entries(collapsedMap)) {
      if (!isCol) continue;
      const desc = getDescendants(id, rawEdges);
      counts.set(String(id), desc.size);
      for (const d of desc) hidden.add(d);
    }
    return { hiddenIds: hidden, hiddenCountByParent: counts };
  }, [collapsedMap, rawEdges]);

  const hasAnySpine = useMemo(
    () =>
      rawNodes.some((n) => n.data.nodeStyle === "spine" || n.data.nodeStyle === "spine-left") ||
      rawEdges.some((e) => e.data?.edgeType === "spine"),
    [rawNodes, rawEdges]
  );

  const openSpawnMenuForNode = useCallback(
    (nodeId, ev) => {
      setQuickPopup(null);
      setEdgeInspector(null);
      if (isMobile) {
        setSpawnMenu({ nodeId, x: 0, y: 0 });
        return;
      }
      const r = wrapRef.current?.getBoundingClientRect();
      if (!r || !ev) {
        setSpawnMenu({ nodeId, x: 140, y: 140 });
        return;
      }
      const x = Math.max(12, Math.min(ev.clientX - r.left + 10, r.width - 260));
      const y = Math.max(12, Math.min(ev.clientY - r.top - 20, r.height - 380));
      setSpawnMenu({ nodeId, x, y });
    },
    [isMobile]
  );

  const openEdgeInspector = useCallback(
    (edgeId, ev, focusLabel = false) => {
      const found = rawEdges.find((e) => String(e.id) === String(edgeId));
      if (!found) return;
      setQuickPopup(null);
      setSpawnMenu(null);
      setEdgeLabelDraft(found.data?.label || "");
      const r = wrapRef.current?.getBoundingClientRect();
      const x = r && ev ? Math.max(12, Math.min(ev.clientX - r.left - 135, r.width - 290)) : 120;
      const y = r && ev ? Math.max(12, Math.min(ev.clientY - r.top + 12, r.height - 275)) : 120;
      setEdgeInspector({ edgeId: String(edgeId), x, y });
      if (focusLabel) {
        setTimeout(() => {
          edgeInputRef.current?.focus();
          edgeInputRef.current?.select();
        }, 40);
      }
    },
    [rawEdges]
  );

  // Stable handlers (latest-ref pattern)
  const latest = useRef({});
  latest.current = {
    handleRename,
    handleCycleStatus,
    handleChangeNodeStyle,
    handleToggleCollapse,
    openSpawnMenuForNode,
    openEdgeInspector,
    openInsertStepOnEdge,
    toggleTimelineOnEdge,
  };
  const stable = useMemo(
    () => ({
      onClearAutoRename: () => setAutoRenameId(null),
      onRename: (...a) => latest.current.handleRename(...a),
      onCycleStatus: (...a) => latest.current.handleCycleStatus(...a),
      onChangeStyle: (...a) => latest.current.handleChangeNodeStyle(...a),
      onOpenNotes: (id) => {
        setQuickPopup(null);
        setSpawnMenu(null);
        setNotesNodeId(String(id));
        setSelectedNodeId(String(id));
      },
      onToggleCollapse: (...a) => latest.current.handleToggleCollapse(...a),
      onOpenSpawnMenu: (...a) => latest.current.openSpawnMenuForNode(...a),
      onSelectEdge: (eid, ev) => latest.current.openEdgeInspector(eid, ev, false),
      onEditLabel: (eid, ev) => latest.current.openEdgeInspector(eid, ev, true),
      onInsertStep: (eid) => latest.current.openInsertStepOnEdge(eid),
      onRemoveTimelineEdge: (eid) => latest.current.toggleTimelineOnEdge(eid, false),
    }),
    []
  );

  // Performance thresholds: rich gradients up to 80 edges, traveling energy beads up to 60 edges, dashed animation ALWAYS honors user setting
  const lite = rawEdges.length > 80;
  const showBeads = rawEdges.length <= 60;

  // Sync visible ReactFlow nodes & edges (only CHANGED nodes/edges get new objects)
  useEffect(() => {
    const visNodes = [];
    const visIds = new Set();
    for (const n of rawNodes) {
      const nid = String(n.id);
      if (hiddenIds.has(nid)) continue;
      visIds.add(nid);
      const kids = childrenMap.get(nid) || [];
      visNodes.push({
        ...n,
        selected: String(selectedNodeId) === nid,
        data: {
          ...n.data,
          dimmed: statusFilter !== "ALL" && n.data.status !== statusFilter,
          highlighted: String(highlightId) === nid,
          justCompleted: String(justCompletedId) === nid,
          childCount: kids.length,
          parentCount: incomingCountMap.get(nid) || 0,
          collapsed: Boolean(collapsedMap[nid]),
          hiddenCount: hiddenCountByParent.get(nid) || kids.length,
          branchStats: branchStats.get(nid),
          autoRenameId,
          onClearAutoRename: stable.onClearAutoRename,
          onRename: stable.onRename,
          onCycleStatus: stable.onCycleStatus,
          onChangeStyle: stable.onChangeStyle,
          onOpenNotes: stable.onOpenNotes,
          onToggleCollapse: stable.onToggleCollapse,
          onOpenSpawnMenu: stable.onOpenSpawnMenu,
        },
      });
    }

    const visEdges = [];
    for (const e of rawEdges) {
      if (!visIds.has(String(e.source)) || !visIds.has(String(e.target))) continue;
      const srcNode = nodeMap.get(String(e.source));
      const tgtNode = nodeMap.get(String(e.target));
      const inferred = inferHandles(srcNode, tgtNode);
      const sourceColor = STATUS_HEX[srcNode?.data?.status] || "#38BDF8";
      const targetColor = STATUS_HEX[tgtNode?.data?.status] || "#38BDF8";
      const dimmed =
        statusFilter !== "ALL" && srcNode?.data?.status !== statusFilter && tgtNode?.data?.status !== statusFilter;
      const animated =
        e.data?.animated !== null && e.data?.animated !== undefined
          ? Boolean(e.data.animated)
          : Boolean(stylePref.defaultAnimated);
      visEdges.push({
        ...e,
        type: "hybrid",
        animated,
        sourceHandle: e.sourceHandle || inferred.sourceHandle,
        targetHandle: e.targetHandle || inferred.targetHandle,
        markerEnd: { type: MarkerType.ArrowClosed, width: 14, height: 14, color: targetColor },
        data: {
          ...e.data,
          defaultEdgeType: stylePref.defaultEdgeType,
          defaultAnimated: stylePref.defaultAnimated,
          lite,
          showBeads,
          sourceColor,
          targetColor,
          strokeColor: targetColor,
          targetStatus: tgtNode?.data?.status || "TO_LEARN",
          targetNodeStyle: tgtNode?.data?.nodeStyle || "default",
          dimmed,
          onSelectEdge: stable.onSelectEdge,
          onEditLabel: stable.onEditLabel,
          onInsertStep: stable.onInsertStep,
          onRemoveTimelineEdge: stable.onRemoveTimelineEdge,
        },
      });
    }

    setNodes((prev) => {
      const pm = new Map(prev.map((p) => [p.id, p]));
      return visNodes.map((v) => {
        const p = pm.get(v.id);
        if (!p) return v;
        if (
          dataEqual(p.data, v.data) &&
          p.selected === v.selected &&
          p.position.x === v.position.x &&
          p.position.y === v.position.y
        ) {
          return p;
        }
        return { ...p, ...v };
      });
    });
    setEdges((prev) => {
      const pm = new Map(prev.map((p) => [p.id, p]));
      return visEdges.map((v) => {
        const p = pm.get(v.id);
        return p &&
          p.type === v.type &&
          p.animated === v.animated &&
          p.sourceHandle === v.sourceHandle &&
          p.targetHandle === v.targetHandle &&
          p.markerEnd?.color === v.markerEnd.color &&
          dataEqual(p.data, v.data)
          ? p
          : v;
      });
    });
  }, [
    rawNodes, rawEdges, hiddenIds, childrenMap, incomingCountMap, branchStats, collapsedMap, hiddenCountByParent,
    statusFilter, selectedNodeId, highlightId, justCompletedId, autoRenameId, stylePref, nodeMap, lite, showBeads, stable, setNodes, setEdges,
  ]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e) => {
      const tag = document.activeElement?.tagName;
      const typing = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || document.activeElement?.isContentEditable;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setShowSearch((v) => !v);
        setSearchQuery("");
        return;
      }

      if (e.key === "Escape") {
        if (createModal) { setCreateModal(null); return; }
        if (showSearch) { setShowSearch(false); return; }
        if (showImport) { setShowImport(false); return; }
        if (showHelp) { setShowHelp(false); return; }
        if (showStylePanel) { setShowStylePanel(false); return; }
        if (spawnMenu) { setSpawnMenu(null); return; }
        if (edgeInspector) { setEdgeInspector(null); return; }
        if (quickPopup) { setQuickPopup(null); return; }
        if (notesNodeId) { setNotesNodeId(null); return; }
        onClose();
        return;
      }

      if (typing) return;

      if (e.key === "?") {
        e.preventDefault();
        setShowHelp((v) => !v);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === "y" || (e.key.toLowerCase() === "z" && e.shiftKey))) {
        e.preventDefault();
        handleRedo();
        return;
      }

      if (view === "map" && !createModal) {
        if ((e.key === "Delete" || e.key === "Backspace") && edgeInspector?.edgeId) {
          e.preventDefault();
          deleteEdge(edgeInspector.edgeId);
          return;
        }
        if ((e.key === "Delete" || e.key === "Backspace") && selectedNodeId) {
          const target = nodeMap.get(String(selectedNodeId));
          if (target && confirm(`Delete "${target.data.label}"?`)) {
            e.preventDefault();
            handleDeleteNode(selectedNodeId);
          }
          return;
        }
        if (selectedNodeId && e.key === "Tab") {
          e.preventDefault();
          openCreateModal({ parentIds: [selectedNodeId], style: "default" });
          return;
        }
        if (selectedNodeId && e.key === "Enter") {
          e.preventDefault();
          const pid = parentMap.get(String(selectedNodeId));
          const cur = nodeMap.get(String(selectedNodeId));
          openCreateModal({
            parentIds: pid ? [pid] : [],
            style: "default",
            coords: !pid && cur ? { x: cur.position.x + 260, y: cur.position.y } : null,
          });
          return;
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    createModal,
    showSearch,
    showImport,
    showHelp,
    showStylePanel,
    spawnMenu,
    edgeInspector,
    quickPopup,
    notesNodeId,
    view,
    selectedNodeId,
    parentMap,
    nodeMap,
    onClose,
    handleUndo,
    handleRedo,
    handleDeleteNode,
    deleteEdge,
    openCreateModal,
  ]);

  // Jump to node from Quick Search
  const jumpToNode = (nid) => {
    setShowSearch(false);
    setSelectedNodeId(String(nid));
    setHighlightId(String(nid));
    setTimeout(() => setHighlightId(null), 2400);

    let cur = parentMap.get(String(nid));
    const toOpen = [];
    while (cur) {
      if (collapsedMap[cur]) toOpen.push(cur);
      cur = parentMap.get(cur);
    }
    if (toOpen.length) {
      setCollapsedMap((prev) => {
        const next = { ...prev };
        for (const a of toOpen) next[a] = false;
        localStorage.setItem(`wl_collapse_${techId}`, JSON.stringify(next));
        return next;
      });
    }

    if (view === "map") {
      const target = nodeMap.get(String(nid));
      if (target) {
        setTimeout(() => rf.setCenter(target.position.x + 100, target.position.y + 45, { zoom: 1.08, duration: 450 }), 60);
      }
    } else {
      setTimeout(() => {
        document.querySelector(`[data-outline-id="${nid}"]`)?.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 60);
    }
  };

  // Markdown Outline Import
  const parsedImport = useMemo(() => parseMarkdownOutline(importText), [importText]);
  const runImport = async () => {
    if (!parsedImport.length) return;
    const withPos = layoutImportedItems(parsedImport, rawNodes);
    try {
      await pendingSaveRef.current.catch(() => {});
      const r = await api.post(`${base}/roadmap/import/`, { items: withPos });
      setShowImport(false);
      setImportText("");
      await load();
      onChange?.();
      toast(`Imported ${r.created_nodes} topics & ${r.created_edges} links`);
      if (view === "map") setTimeout(() => rf.fitView({ padding: 0.2, duration: 400 }), 120);
    } catch (e) {
      toast(e.message, "err");
    }
  };

  // Counts & mastery percentage
  const counts = useMemo(() => {
    const c = { ALL: rawNodes.length, TO_LEARN: 0, TO_MASTER: 0, ALREADY_LEARNED: 0 };
    for (const n of rawNodes) if (c[n.data.status] !== undefined) c[n.data.status]++;
    return c;
  }, [rawNodes]);
  const masteryPct = counts.ALL ? Math.round((counts.ALREADY_LEARNED / counts.ALL) * 100) : 0;

  const activeNotesNode = useMemo(
    () => rawNodes.find((n) => String(n.id) === String(notesNodeId)) || null,
    [rawNodes, notesNodeId]
  );

  const activeNotesParents = useMemo(() => {
    if (!activeNotesNode) return [];
    const nid = String(activeNotesNode.id);
    return rawEdges
      .filter((e) => String(e.target) === nid)
      .map((e) => {
        const pn = nodeMap.get(String(e.source));
        return pn ? { edgeId: String(e.id), parentId: String(pn.id), title: pn.data.label } : null;
      })
      .filter(Boolean);
  }, [activeNotesNode, rawEdges, nodeMap]);

  const quickNode = useMemo(
    () => (quickPopup ? rawNodes.find((n) => String(n.id) === String(quickPopup.nodeId)) : null),
    [rawNodes, quickPopup]
  );
  const activeEdge = useMemo(
    () => (edgeInspector ? rawEdges.find((e) => String(e.id) === String(edgeInspector.edgeId)) : null),
    [rawEdges, edgeInspector]
  );
  const activeEdgeIsTimeline = useMemo(() => {
    if (!activeEdge) return false;
    const tgt = nodeMap.get(String(activeEdge.target));
    return (
      activeEdge.data?.edgeType === "spine" ||
      tgt?.data?.nodeStyle === "spine" ||
      tgt?.data?.nodeStyle === "spine-left"
    );
  }, [activeEdge, nodeMap]);

  const activeEdgeIsAnimated = useMemo(() => {
    if (!activeEdge) return false;
    return activeEdge.data?.animated !== null && activeEdge.data?.animated !== undefined
      ? Boolean(activeEdge.data.animated)
      : Boolean(stylePref.defaultAnimated);
  }, [activeEdge, stylePref.defaultAnimated]);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return rawNodes.slice(0, 12);
    return rawNodes.filter(
      (n) => n.data.label.toLowerCase().includes(q) || (n.data.definition || "").toLowerCase().includes(q)
    );
  }, [rawNodes, searchQuery]);

  const filterChips = [
    ["ALL", `All (${counts.ALL})`, "#EDF1FA"],
    ["TO_LEARN", `To Learn (${counts.TO_LEARN})`, "#A78BFA"],
    ["TO_MASTER", `In Progress (${counts.TO_MASTER})`, "#38BDF8"],
    ["ALREADY_LEARNED", `Completed (${counts.ALREADY_LEARNED})`, "#34D399"],
  ];

  const renderStyleControls = (onDone) => (
    <div className="space-y-4">
      <div>
        <p className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--mute)]">
          Auto-Layout Entire Map
        </p>
        <div className="grid grid-cols-2 gap-2">
          {[
            ["tree", "Top-Down Tree", GitBranch],
            ["flow", "Left-to-Right", Workflow],
            ["spine-both", "Timeline (L & R)", AlignCenter],
            ["radial", "Radial Mind-Map", Share2],
            ["spine", "Timeline Right", AlignLeft],
            ["spine-left", "Timeline Left", AlignRight],
          ].map(([m, label, Icon]) => (
            <button
              key={m}
              type="button"
              onClick={() => { applyLayout(m, null); onDone?.(); }}
              className="touch-target flex items-center gap-2 rounded-xl border border-white/10 bg-[#151A27] px-2.5 py-2 text-left text-xs font-semibold text-slate-200 transition hover:border-cyan-400/60 hover:bg-cyan-500/10 hover:text-cyan-200"
            >
              <Icon size={14} className="shrink-0 text-cyan-400" />
              <span className="truncate">{label}</span>
            </button>
          ))}
        </div>

        {hasAnySpine && (
          <button
            type="button"
            onClick={() => { clearTimelineStyles(null); onDone?.(); }}
            className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-xl border border-red-500/25 bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-300 transition hover:bg-red-500/20"
          >
            <Eraser size={13} /> Clear All Timeline Markers
          </button>
        )}
      </div>

      <div>
        <p className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--mute)]">
          Default Connection Style
        </p>
        <div className="grid grid-cols-3 gap-2">
          {[
            ["bezier", "Curved"],
            ["smoothstep", "Step"],
            ["straight", "Straight"],
          ].map(([k, lbl]) => {
            const active = stylePref.defaultEdgeType === k;
            return (
              <button
                key={k}
                type="button"
                onClick={() => updateStylePref({ defaultEdgeType: k })}
                className={`touch-target rounded-xl border px-2.5 py-2 text-xs font-semibold transition ${
                  active
                    ? "border-cyan-400 bg-cyan-500/15 text-cyan-300"
                    : "border-white/10 bg-[#151A27] text-slate-300 hover:border-white/25"
                }`}
              >
                {lbl}
              </button>
            );
          })}
        </div>
      </div>

      <label className="flex cursor-pointer items-center justify-between rounded-xl border border-white/10 bg-[#151A27] px-3 py-2.5 text-xs font-semibold text-slate-200">
        <span className="flex items-center gap-1.5">
          <Zap size={13} className={stylePref.defaultAnimated ? "text-cyan-400" : "text-slate-500"} />
          Animated Energy Cables
        </span>
        <input
          type="checkbox"
          checked={stylePref.defaultAnimated}
          onChange={(e) => {
            updateStylePref({ defaultAnimated: e.target.checked });
            toast(e.target.checked ? "Energy animations ON" : "Energy animations OFF");
          }}
          className="h-4 w-4 accent-cyan-400"
        />
      </label>

      {isMobile && (
        <label className="flex cursor-pointer items-center justify-between rounded-xl border border-white/10 bg-[#151A27] px-3 py-2.5 text-xs font-semibold text-slate-200">
          <span>Move Parent With Children</span>
          <input
            type="checkbox"
            checked={moveGroup}
            onChange={(e) => setMoveGroup(e.target.checked)}
            className="h-4 w-4 accent-emerald-400"
          />
        </label>
      )}
    </div>
  );

  const renderSpawnContent = (nodeId) => {
    const scopeIds = new Set([String(nodeId), ...getDescendants(nodeId, rawEdges)]);
    const branchHasSpine =
      rawNodes.some(
        (n) => scopeIds.has(String(n.id)) && (n.data.nodeStyle === "spine" || n.data.nodeStyle === "spine-left")
      ) ||
      rawEdges.some((e) => scopeIds.has(String(e.source)) && e.data?.edgeType === "spine");

    return (
      <div className="space-y-3">
        <div>
          <p className="mb-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--mute)]">
            Spawn From Node
          </p>
          <div className="space-y-1.5">
            <button
              type="button"
              onClick={() => openCreateModal({ parentIds: [nodeId], style: "default" })}
              className="touch-target flex w-full items-center gap-2.5 rounded-xl border border-white/10 bg-[#151A27] px-3 py-2 text-left text-xs font-semibold text-slate-100 hover:border-cyan-400/60 hover:bg-cyan-500/10"
            >
              <GitBranch size={15} className="text-cyan-400" /> Add Child Topic…
            </button>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => openCreateModal({ parentIds: [nodeId], style: "spine" })}
                className="touch-target flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#151A27] px-2.5 py-2 text-left text-[11px] font-semibold text-slate-100 hover:border-emerald-400/60 hover:bg-emerald-500/10"
              >
                <AlignLeft size={13} className="shrink-0 text-emerald-400" /> Timeline R
              </button>
              <button
                type="button"
                onClick={() => openCreateModal({ parentIds: [nodeId], style: "spine-left" })}
                className="touch-target flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#151A27] px-2.5 py-2 text-left text-[11px] font-semibold text-slate-100 hover:border-emerald-400/60 hover:bg-emerald-500/10"
              >
                <AlignRight size={13} className="shrink-0 text-emerald-400" /> Timeline L
              </button>
            </div>
            <button
              type="button"
              onClick={() => spawnMultiBranch(nodeId)}
              className="touch-target flex w-full items-center gap-2.5 rounded-xl border border-white/10 bg-[#151A27] px-3 py-2 text-left text-xs font-semibold text-slate-100 hover:border-cyan-400/60 hover:bg-cyan-500/10"
            >
              <Network size={15} className="text-violet-400" /> Quick Fan-Out (3 Branches)
            </button>
          </div>
        </div>

        <div className="border-t border-white/10 pt-2.5">
          <p className="mb-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--mute)]">
            Arrange This Branch As
          </p>
          <div className="grid grid-cols-2 gap-1.5">
            {[
              ["tree", "Tree (TB)"],
              ["flow", "Flow (LR)"],
              ["spine-both", "Timeline L&R"],
              ["radial", "Radial Hub"],
              ["spine", "Timeline R"],
              ["spine-left", "Timeline L"],
            ].map(([m, lbl]) => (
              <button
                key={m}
                type="button"
                onClick={() => applyLayout(m, nodeId)}
                className="touch-target rounded-lg border border-white/10 bg-[#151A27] px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:border-cyan-400/60 hover:bg-cyan-500/15 hover:text-cyan-200"
              >
                {lbl}
              </button>
            ))}
          </div>

          {branchHasSpine && (
            <button
              type="button"
              onClick={() => clearTimelineStyles(nodeId)}
              className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg border border-red-500/25 bg-red-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-red-300 hover:bg-red-500/20"
            >
              <Eraser size={12} /> Remove Timeline on Branch
            </button>
          )}
        </div>
      </div>
    );
  };

  const quickIsSpine =
    quickNode &&
    (quickNode.data.nodeStyle === "spine" ||
      quickNode.data.nodeStyle === "spine-left" ||
      rawEdges.some((e) => String(e.target) === String(quickNode.id) && e.data?.edgeType === "spine"));

  return createPortal(
    <div
      className="fade-in fixed inset-0 z-[55] flex flex-col bg-[#07090F]"
      style={{ paddingTop: "env(safe-area-inset-top)" }}
    >
      {/* Top Studio Header */}
      <header className="relative z-40 flex flex-wrap items-center gap-2 border-b border-white/[0.08] bg-[#090C14]/98 px-3 py-2.5 sm:px-4">
        <div className="min-w-0 flex-1 sm:flex-none sm:max-w-[215px]">
          <div className="flex items-center gap-2">
            <p className="font-mono text-[10px] uppercase tracking-[.2em] text-cyan-400/80">Roadmap Studio</p>
            {syncState === "saving" && <span className="font-mono text-[10px] text-cyan-300">Saving…</span>}
            {syncState === "saved" && (
              <span className="inline-flex items-center gap-0.5 font-mono text-[10px] text-emerald-400">
                <Check size={10} /> Saved
              </span>
            )}
            {syncState === "err" && <span className="font-mono text-[10px] text-red-400">Sync error</span>}
          </div>
          <div className="flex items-center gap-2">
            <h2 className="truncate text-base font-extrabold sm:text-lg">{title}</h2>
            {counts.ALL > 0 && (
              <span className="hidden shrink-0 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-300 sm:inline">
                {masteryPct}%
              </span>
            )}
          </div>
          {counts.ALL > 0 && (
            <div className="mt-1 hidden h-1 w-36 overflow-hidden rounded-full bg-white/10 sm:block">
              <div
                className="bar-shimmer h-full rounded-full bg-gradient-to-r from-cyan-400 via-sky-400 to-emerald-400 transition-all duration-500"
                style={{ width: `${masteryPct}%` }}
              />
            </div>
          )}
        </div>

        {/* 2-Way Segmented Toggle: Outline | Map */}
        <div className="inline-flex rounded-xl border border-white/10 bg-[#0F131D] p-0.5 text-xs">
          <button
            type="button"
            onClick={() => switchView("outline")}
            className={`flex min-h-[34px] items-center gap-1.5 rounded-lg px-3 py-1 font-semibold transition ${
              view === "outline" ? "bg-cyan-500/20 text-cyan-300 shadow-[inset_0_0_0_1px_rgba(56,189,248,.45)]" : "text-[var(--mute)] hover:text-white"
            }`}
          >
            <ListTree size={14} /> Outline
          </button>
          <button
            type="button"
            onClick={() => switchView("map")}
            className={`flex min-h-[34px] items-center gap-1.5 rounded-lg px-3 py-1 font-semibold transition ${
              view === "map" ? "bg-cyan-500/20 text-cyan-300 shadow-[inset_0_0_0_1px_rgba(56,189,248,.45)]" : "text-[var(--mute)] hover:text-white"
            }`}
          >
            <MapIcon size={14} /> Map
          </button>
        </div>

        {/* Status Filter Chips (Desktop inline) */}
        <div className="scrollbar-none hidden items-center gap-1.5 overflow-x-auto lg:flex">
          {filterChips.map(([k, lbl, col]) => {
            const on = statusFilter === k;
            return (
              <button
                key={k}
                type="button"
                onClick={() => setStatusFilter(k)}
                style={on ? { borderColor: col, background: `${col}1f`, color: col } : undefined}
                className={`rounded-full border px-2.5 py-1 text-xs font-semibold transition ${
                  on ? "" : "border-white/10 bg-[#0F131D] text-[var(--mute)] hover:text-white"
                }`}
              >
                {lbl}
              </button>
            );
          })}
        </div>

        {/* Right Controls */}
        <div className="ml-auto flex items-center gap-1.5">
          {view === "map" && (
            <div className="hidden items-center gap-1 sm:flex">
              <button
                type="button"
                disabled={!undoStack.length}
                onClick={handleUndo}
                title="Undo (Ctrl+Z)"
                aria-label="Undo"
                className="btn !min-h-[34px] !px-2 text-slate-300"
              >
                <Undo2 size={14} />
              </button>
              <button
                type="button"
                disabled={!redoStack.length}
                onClick={handleRedo}
                title="Redo (Ctrl+Y)"
                aria-label="Redo"
                className="btn !min-h-[34px] !px-2 text-slate-300"
              >
                <Redo2 size={14} />
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => { setShowSearch(true); setSearchQuery(""); }}
            title="Search nodes (Ctrl+K)"
            aria-label="Search nodes"
            className="touch-target btn !min-h-[36px] flex items-center gap-1.5 !px-2.5 text-xs text-slate-300"
          >
            <Search size={14} />
            <span className="hidden xl:inline">Search</span>
            <kbd className="hidden rounded bg-white/10 px-1 font-mono text-[10px] text-[var(--mute)] xl:inline">Ctrl+K</kbd>
          </button>

          {view === "map" && !isMobile && (
            <div className="relative">
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); setShowStylePanel((v) => !v); }}
                className={`btn !min-h-[36px] flex items-center gap-1.5 !px-2.5 text-xs ${
                  showStylePanel ? "!border-cyan-400/60 !bg-cyan-500/15 text-cyan-300" : "text-slate-200"
                }`}
              >
                <SlidersHorizontal size={14} />
                <span className="hidden md:inline">Links &amp; Style</span>
              </button>
              {showStylePanel && (
                <div
                  className="glass pop absolute right-0 top-11 z-50 w-76 p-3.5"
                  onMouseDown={(e) => e.stopPropagation()}
                  onClick={(e) => e.stopPropagation()}
                >
                  {renderStyleControls(() => setShowStylePanel(false))}
                </div>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={() => setShowImport(true)}
            title="Import Markdown outline"
            aria-label="Import Markdown"
            className="btn hidden !min-h-[36px] items-center gap-1.5 !px-2.5 text-xs text-slate-200 sm:flex"
          >
            <Upload size={14} />
            <span className="hidden md:inline">Import .md</span>
          </button>

          <button
            type="button"
            onClick={() => {
              exportRoadmapToMarkdown(title, rawNodes, rawEdges);
              toast("Exported Markdown notes");
            }}
            title="Export roadmap to Markdown (.md)"
            aria-label="Export Markdown"
            className="btn hidden !min-h-[36px] items-center gap-1.5 !px-2.5 text-xs text-slate-200 sm:flex"
          >
            <Download size={14} />
            <span className="hidden md:inline">Export .md</span>
          </button>

          <button
            type="button"
            onClick={() => setShowHelp(true)}
            title="Keyboard shortcuts & tips (?)"
            aria-label="Shortcuts help"
            className="btn hidden !min-h-[36px] !px-2 text-slate-300 sm:grid sm:place-items-center"
          >
            <HelpCircle size={15} />
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close roadmap"
            className="touch-target btn !min-h-[36px] !px-2 text-slate-200"
          >
            <X size={18} />
          </button>
        </div>
      </header>

      {/* Mobile & Tablet Status Filter Row */}
      <div className="scrollbar-none relative z-30 flex items-center gap-1.5 overflow-x-auto border-b border-white/[0.06] bg-[#090C14]/85 px-3 py-2 lg:hidden">
        {filterChips.map(([k, lbl, col]) => {
          const on = statusFilter === k;
          return (
            <button
              key={k}
              type="button"
              onClick={() => setStatusFilter(k)}
              style={on ? { borderColor: col, background: `${col}1f`, color: col } : undefined}
              className={`shrink-0 rounded-full border px-2.5 py-1 text-xs font-semibold transition ${
                on ? "" : "border-white/10 bg-[#0F131D] text-[var(--mute)]"
              }`}
            >
              {lbl}
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setShowImport(true)}
          className="ml-auto shrink-0 rounded-full border border-white/10 bg-[#0F131D] px-2.5 py-1 text-xs text-slate-300 sm:hidden"
        >
          Import .md
        </button>
        <button
          type="button"
          onClick={() => { exportRoadmapToMarkdown(title, rawNodes, rawEdges); toast("Exported .md"); }}
          className="shrink-0 rounded-full border border-white/10 bg-[#0F131D] px-2.5 py-1 text-xs text-slate-300 sm:hidden"
        >
          Export .md
        </button>
      </div>

      {/* Main Split Workspace */}
      <div className="relative z-0 flex min-h-0 flex-1 overflow-hidden">
        <div
          ref={wrapRef}
          className={`relative min-h-0 min-w-0 flex-1 overflow-hidden ${view === "map" ? "map-canvas-bg" : ""}`}
        >
          {view === "outline" ? (
            <OutlineView
              nodes={rawNodes}
              edges={rawEdges}
              statusFilter={statusFilter}
              selectedId={notesNodeId || selectedNodeId}
              highlightId={highlightId}
              onSelectNode={(id) => {
                setSelectedNodeId(String(id));
                setNotesNodeId(String(id));
              }}
              onCycleStatus={handleCycleStatus}
              onAddChild={(pid) => openCreateModal({ parentIds: [pid], style: "default" })}
              onAddRoot={() => openCreateModal({ parentIds: [], style: "default" })}
            />
          ) : (
            <>
              <div className="map-vignette absolute inset-0 z-[1]" />

              {/* Desktop Top-Left Floating Canvas Bar */}
              {!isMobile && (
                <div className="absolute left-3.5 top-3.5 z-10 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openCreateModal({ parentIds: selectedNodeId ? [selectedNodeId] : [], style: "default" })}
                    className="flex items-center gap-1.5 rounded-xl border border-cyan-400/45 bg-[#121927]/95 px-3.5 py-1.5 text-xs font-semibold text-cyan-300 shadow-[0_8px_24px_-10px_rgba(34,211,238,0.45)] transition hover:bg-cyan-500/20"
                  >
                    <Plus size={15} /> {selectedNodeId ? "Add Child" : "Add Node"}
                  </button>

                  <button
                    type="button"
                    onClick={() => setMoveGroup((v) => !v)}
                    title={
                      moveGroup
                        ? "Dragging a parent moves all its child nodes together (hold Alt for single node)"
                        : "Dragging moves only the selected single node"
                    }
                    className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                      moveGroup
                        ? "border-emerald-400/40 bg-emerald-500/12 text-emerald-300"
                        : "border-white/10 bg-[#0F131D]/90 text-[var(--mute)] hover:text-white"
                    }`}
                  >
                    <Layers size={13} />
                    <span>{moveGroup ? "Move With Children: ON" : "Move Single Node"}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => rf.fitView({ padding: 0.2, duration: 380 })}
                    className="flex items-center gap-1 rounded-xl border border-white/10 bg-[#0F131D]/90 px-2.5 py-1.5 text-xs text-[var(--mute)] transition hover:text-white"
                    title="Fit entire roadmap in view"
                  >
                    <Maximize2 size={12} /> Fit
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowMiniMap((v) => !v)}
                    className="rounded-xl border border-white/10 bg-[#0F131D]/90 px-2.5 py-1.5 text-xs text-[var(--mute)] transition hover:text-white"
                  >
                    {showMiniMap ? "Hide MiniMap" : "Show MiniMap"}
                  </button>
                </div>
              )}

              {/* First-Use Mobile Pinch-Zoom Hint */}
              {isMobile && showPinchHint && (
                <div className="glass pop absolute left-1/2 top-3 z-20 flex -translate-x-1/2 items-center gap-2 whitespace-nowrap px-3 py-1.5 text-xs text-slate-200">
                  <Sparkles size={13} className="text-cyan-400" />
                  <span>Pinch to zoom · Tap two dots to link</span>
                  <button
                    type="button"
                    onClick={() => {
                      setShowPinchHint(false);
                      localStorage.setItem("wl_pinch_hint_seen", "1");
                    }}
                    className="ml-1 rounded px-1 text-[var(--mute)] hover:text-white"
                  >
                    ✕
                  </button>
                </div>
              )}

              <ReactFlow
                nodes={nodes}
                edges={edges}
                nodeTypes={nodeTypes}
                edgeTypes={edgeTypes}
                connectionMode={ConnectionMode.Loose}
                connectOnClick={true}
                connectionRadius={38}
                nodesDraggable={!panLocked}
                panOnScroll={true}
                panOnScrollMode={PanOnScrollMode.Free}
                panOnScrollSpeed={0.95}
                zoomOnScroll={false}
                zoomOnPinch={true}
                zoomOnDoubleClick={false}
                panOnDrag={true}
                minZoom={0.2}
                maxZoom={2.4}
                onlyRenderVisibleElements={nodes.length > 60}
                nodeDragThreshold={isMobile ? 6 : 2}
                selectNodesOnDrag={false}
                onMoveStart={() => wrapRef.current?.classList.add("is-moving")}
                onMoveEnd={() => wrapRef.current?.classList.remove("is-moving")}
                onNodesChange={onNodesChange}
                onEdgesChange={onEdgesChange}
                onConnect={onConnect}
                onConnectStart={onConnectStart}
                onConnectEnd={onConnectEnd}
                onNodeDragStart={onNodeDragStart}
                onNodeDrag={onNodeDrag}
                onNodeDragStop={onNodeDragStop}
                onEdgeClick={(ev, e) => openEdgeInspector(e.id, ev, false)}
                onEdgeDoubleClick={(ev, e) => openEdgeInspector(e.id, ev, true)}
                onPaneClick={() => {
                  setQuickPopup(null);
                  setSpawnMenu(null);
                  setEdgeInspector(null);
                  setShowStylePanel(false);
                  setSelectedNodeId(null);
                }}
                onNodeClick={(ev, n) => {
                  setTip(null);
                  setSpawnMenu(null);
                  setEdgeInspector(null);
                  setShowStylePanel(false);
                  setSelectedNodeId(String(n.id));
                  const r = wrapRef.current?.getBoundingClientRect();
                  if (r) {
                    setQuickPopup({
                      nodeId: String(n.id),
                      x: Math.max(10, Math.min(ev.clientX - r.left + 12, r.width - 285)),
                      y: Math.max(10, Math.min(ev.clientY - r.top + 12, r.height - 250)),
                    });
                  }
                }}
                onNodeMouseMove={(ev, n) => {
                  if (isMobile || quickPopup?.nodeId === String(n.id)) return;
                  if (n.data.definition) setTip({ x: ev.clientX, y: ev.clientY, text: n.data.definition });
                }}
                onNodeMouseLeave={() => setTip(null)}
              >
                <Background id="bg-grid" variant="lines" color="rgba(56, 189, 248, 0.045)" gap={120} lineWidth={1} />
                <Background id="bg-dots" variant="dots" color="rgba(148, 163, 184, 0.24)" gap={24} size={1.35} />

                {!isMobile && (
                  <>
                    <Controls position="bottom-left" showInteractive={false} />
                    {showMiniMap && (
                      <MiniMap
                        position="bottom-right"
                        pannable
                        zoomable
                        maskColor="rgba(7, 9, 15, 0.74)"
                        nodeColor={(n) => STATUS_HEX[n.data?.status] || "#64748B"}
                      />
                    )}
                  </>
                )}
              </ReactFlow>

              {/* Single-Click Lightweight Quick Definition Popup */}
              {quickNode && quickPopup && (
                <div
                  className="glass pop absolute z-30 w-68 max-w-[calc(100%-20px)] p-3.5 text-sm"
                  style={{ left: quickPopup.x, top: quickPopup.y }}
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="mb-1.5 flex items-start justify-between gap-2">
                    <b className="leading-snug text-white">{quickNode.data.label}</b>
                    <button
                      type="button"
                      aria-label="Close popup"
                      onClick={() => setQuickPopup(null)}
                      className="text-[var(--mute)] hover:text-white"
                    >
                      ✕
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      title="Click to cycle status"
                      onClick={() => handleCycleStatus(quickNode.id)}
                      className="rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold transition hover:brightness-125"
                      style={{
                        color: STATUS_HEX[quickNode.data.status] || "#A78BFA",
                        background: `${STATUS_HEX[quickNode.data.status] || "#A78BFA"}1f`,
                      }}
                    >
                      {PILL[quickNode.data.status] || "Pending"} ↻
                    </button>
                    {quickIsSpine && (
                      <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[10px] text-emerald-300">
                        {quickNode.data.nodeStyle === "spine-left" ? "Timeline Left" : "Timeline"}
                      </span>
                    )}
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-slate-300">
                    {quickNode.data.definition || "No definition yet. Open notes to document this topic."}
                  </p>

                  {/* Timeline Quick Actions (Flip Side / Remove Timeline) */}
                  {quickIsSpine && (
                    <div className="mt-2.5 flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          handleChangeNodeStyle(
                            quickNode.id,
                            quickNode.data.nodeStyle === "spine-left" ? "spine" : "spine-left"
                          )
                        }
                        className="btn !min-h-[30px] flex flex-1 items-center justify-center gap-1 !px-2 !py-1 text-[11px] text-cyan-300"
                      >
                        <ArrowLeftRight size={12} /> Flip Side
                      </button>
                      <button
                        type="button"
                        onClick={() => handleChangeNodeStyle(quickNode.id, "default")}
                        className="btn !min-h-[30px] flex flex-1 items-center justify-center gap-1 border-red-500/25 !px-2 !py-1 text-[11px] text-red-300 hover:bg-red-500/10"
                      >
                        <Eraser size={12} /> Remove Line
                      </button>
                    </div>
                  )}

                  {/* Primary Actions: Open Notes, Add Child, Delete Topic */}
                  <div className="mt-3 flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setNotesNodeId(String(quickNode.id));
                        setQuickPopup(null);
                      }}
                      className="btn btn-primary !min-h-[34px] flex flex-1 items-center justify-center gap-1.5 !px-2.5 !py-1 text-xs"
                    >
                      <FileText size={13} /> Open Notes
                    </button>
                    <button
                      type="button"
                      onClick={() => openCreateModal({ parentIds: [String(quickNode.id)], style: "default" })}
                      className="btn !min-h-[34px] !px-2.5 !py-1 text-xs text-cyan-300"
                      title="Add child topic to this node"
                    >
                      <Plus size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (confirm(`Delete "${quickNode.data.label}"?`)) handleDeleteNode(quickNode.id);
                      }}
                      className="btn !min-h-[34px] border-red-500/25 !px-2.5 !py-1 text-xs text-red-400 hover:bg-red-500/15"
                      title="Delete topic"
                      aria-label="Delete topic"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              )}

              {/* Desktop Spawn & Branch Arrange Popover */}
              {spawnMenu && !isMobile && (
                <div
                  className="glass pop absolute z-30 w-64 p-3"
                  style={{ left: spawnMenu.x, top: spawnMenu.y }}
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs font-bold text-white">Add &amp; Arrange Branch</span>
                    <button type="button" onClick={() => setSpawnMenu(null)} className="text-xs text-[var(--mute)] hover:text-white">✕</button>
                  </div>
                  {renderSpawnContent(spawnMenu.nodeId)}
                </div>
              )}

              {/* Per-Edge Inspector Popover — Click ANY Line to Add/Remove Timeline, Insert Step, Style, Label, Animate, or Delete */}
              {activeEdge && edgeInspector && (
                <div
                  className="glass pop absolute z-30 w-72 p-3.5 text-xs"
                  style={{ left: edgeInspector.x, top: edgeInspector.y }}
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="mb-2.5 flex items-center justify-between">
                    <span className="flex items-center gap-1.5 font-bold text-white">
                      <Tag size={13} className="text-cyan-400" /> Connection &amp; Timeline
                    </span>
                    <button type="button" onClick={() => setEdgeInspector(null)} className="text-[var(--mute)] hover:text-white">✕</button>
                  </div>

                  {/* Direct Timeline Actions right on ANY clicked line */}
                  <div className="mb-2.5 grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => toggleTimelineOnEdge(activeEdge.id, !activeEdgeIsTimeline)}
                      className={`flex items-center justify-center gap-1.5 rounded-lg border px-2 py-2 text-[11px] font-semibold transition ${
                        activeEdgeIsTimeline
                          ? "border-red-500/35 bg-red-500/12 text-red-300 hover:bg-red-500/20"
                          : "border-emerald-400/45 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25"
                      }`}
                    >
                      {activeEdgeIsTimeline ? (
                        <><Eraser size={12} /> Remove Timeline</>
                      ) : (
                        <><GitCommitHorizontal size={13} /> Add Timeline</>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => openInsertStepOnEdge(activeEdge.id)}
                      className="flex items-center justify-center gap-1 rounded-lg border border-cyan-400/40 bg-cyan-500/12 px-2 py-2 text-[11px] font-semibold text-cyan-200 transition hover:bg-cyan-500/22"
                    >
                      <Plus size={12} /> Insert Step
                    </button>
                  </div>

                  {/* Edge Label Input */}
                  <div className="mb-2.5 flex gap-1.5">
                    <input
                      ref={edgeInputRef}
                      className="input !py-1.5 !text-xs max-sm:!text-[16px]"
                      placeholder="Label (e.g. uses, next, extends)"
                      value={edgeLabelDraft}
                      onChange={(e) => setEdgeLabelDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          updateEdge(activeEdge.id, { label: edgeLabelDraft.trim() });
                          toast("Edge label saved");
                        }
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        updateEdge(activeEdge.id, { label: edgeLabelDraft.trim() });
                        toast("Edge label saved");
                      }}
                      className="btn !min-h-0 !px-2.5 !py-1 text-xs text-cyan-300"
                    >
                      Save
                    </button>
                  </div>

                  {/* 5-Way Line Shape Switcher */}
                  <div className="mb-2.5 grid grid-cols-5 gap-1">
                    {[
                      ["default", "Auto"],
                      ["bezier", "Curve"],
                      ["smoothstep", "Step"],
                      ["straight", "Line"],
                      ["spine", "Spine"],
                    ].map(([k, lbl]) => {
                      const on = (activeEdge.data?.edgeType || "default") === k;
                      return (
                        <button
                          key={k}
                          type="button"
                          onClick={() => {
                            if (k === "spine") toggleTimelineOnEdge(activeEdge.id, true);
                            else {
                              if (activeEdgeIsTimeline) toggleTimelineOnEdge(activeEdge.id, false);
                              updateEdge(activeEdge.id, { edge_type: k });
                            }
                          }}
                          className={`rounded-lg border py-1 text-[10px] font-semibold transition ${
                            on ? "border-cyan-400 bg-cyan-500/20 text-cyan-300" : "border-white/10 bg-[#151A27] text-slate-300 hover:border-white/25"
                          }`}
                        >
                          {lbl}
                        </button>
                      );
                    })}
                  </div>

                  {/* Animation Toggle + Delete Connection */}
                  <div className="flex items-center justify-between gap-2 border-t border-white/[0.07] pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        const next = !activeEdgeIsAnimated;
                        updateEdge(activeEdge.id, { animated: next });
                        toast(next ? "Cable animation ON" : "Cable animation OFF");
                      }}
                      className={`btn !min-h-0 flex items-center gap-1 !px-2.5 !py-1 text-[11px] font-semibold ${
                        activeEdgeIsAnimated ? "!border-cyan-400/50 !bg-cyan-500/15 text-cyan-300" : "text-slate-300"
                      }`}
                    >
                      <Zap size={12} /> Energy: {activeEdgeIsAnimated ? "ON" : "OFF"}
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteEdge(activeEdge.id)}
                      className="btn !min-h-0 flex items-center gap-1 border-red-500/25 !px-2.5 !py-1 text-[11px] text-red-400 hover:bg-red-500/10"
                    >
                      <Trash2 size={12} /> Delete Line
                    </button>
                  </div>
                </div>
              )}

              {/* Hover definition tooltip (desktop) */}
              {tip && (
                <div
                  className="glass fade-in pointer-events-none fixed z-50 max-w-xs px-3 py-2 text-xs text-slate-200"
                  style={{ left: tip.x + 14, top: tip.y + 14 }}
                >
                  {tip.text}
                </div>
              )}

              {/* Mobile Thumb-Zone Bottom Floating Toolbar */}
              {isMobile && (
                <div
                  className="glass fixed bottom-4 left-1/2 z-30 flex -translate-x-1/2 items-center gap-1 rounded-2xl px-2 py-1.5 shadow-2xl"
                  style={{ marginBottom: "env(safe-area-inset-bottom)" }}
                >
                  <button
                    type="button"
                    onClick={() => openCreateModal({ parentIds: selectedNodeId ? [selectedNodeId] : [], style: "default" })}
                    className="touch-target flex flex-col items-center justify-center rounded-xl px-3 py-1 text-[10px] font-semibold text-slate-200 hover:bg-white/10"
                  >
                    <Plus size={18} className="mb-0.5 text-cyan-400" />
                    {selectedNodeId ? "Add Child" : "Add Node"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowStylePanel(true)}
                    className="touch-target flex flex-col items-center justify-center rounded-xl px-3 py-1 text-[10px] font-semibold text-slate-200 hover:bg-white/10"
                  >
                    <SlidersHorizontal size={18} className="mb-0.5 text-slate-300" />
                    Layout
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPanLocked((v) => {
                        const next = !v;
                        toast(next ? "Pan Lock ON — swipe to pan map" : "Drag Mode ON — drag any card");
                        return next;
                      });
                    }}
                    className={`touch-target flex flex-col items-center justify-center rounded-xl px-3 py-1 text-[10px] font-semibold ${
                      panLocked ? "bg-cyan-500/15 text-cyan-300" : "bg-emerald-500/15 text-emerald-300"
                    }`}
                  >
                    {panLocked ? <Lock size={18} className="mb-0.5" /> : <Unlock size={18} className="mb-0.5" />}
                    {panLocked ? "Pan Lock" : "Drag Nodes"}
                  </button>
                  <button
                    type="button"
                    onClick={() => rf.fitView({ padding: 0.2, duration: 350 })}
                    className="touch-target flex flex-col items-center justify-center rounded-xl px-3 py-1 text-[10px] font-semibold text-slate-200 hover:bg-white/10"
                  >
                    <Maximize2 size={18} className="mb-0.5 text-slate-300" />
                    Fit View
                  </button>
                </div>
              )}
            </>
          )}
        </div>

        {/* Docked Right-Side Notes Panel (Desktop >= 768px) */}
        {!isMobile && activeNotesNode && (
          <NotesPanel
            key={activeNotesNode.id}
            node={activeNotesNode}
            allNodes={rawNodes}
            parentLinks={activeNotesParents}
            onAddParent={addParentLink}
            onRemoveParent={deleteEdge}
            onChangeStyle={handleChangeNodeStyle}
            isMobile={false}
            onSave={handleSaveNotes}
            onDelete={handleDeleteNode}
            onClose={() => setNotesNodeId(null)}
          />
        )}
      </div>

      {/* Mobile 85vh Notes Bottom Sheet */}
      {isMobile && activeNotesNode && (
        <NotesPanel
          key={activeNotesNode.id}
          node={activeNotesNode}
          allNodes={rawNodes}
          parentLinks={activeNotesParents}
          onAddParent={addParentLink}
          onRemoveParent={deleteEdge}
          onChangeStyle={handleChangeNodeStyle}
          isMobile={true}
          onSave={handleSaveNotes}
          onDelete={handleDeleteNode}
          onClose={() => setNotesNodeId(null)}
        />
      )}

      {/* Direct Add Node / Child / Insert Step Modal */}
      {createModal && (
        <NodeCreateModal
          nodes={rawNodes}
          initialParentIds={createModal.parentIds}
          initialStyle={createModal.style}
          modalTitle={createModal.insertOnEdge ? "Insert Timeline Step on Line" : ""}
          onSubmit={handleCreateFromModal}
          onClose={() => setCreateModal(null)}
        />
      )}

      {/* Mobile Bottom Sheet: Links & Style / Auto-Layout */}
      {isMobile && showStylePanel && (
        <div className="fade-in fixed inset-0 z-[70] flex items-end bg-black/65" onClick={() => setShowStylePanel(false)}>
          <div className="sheet-up max-h-[82vh] w-full overflow-y-auto rounded-t-2xl border-t border-white/15 bg-[#0F131D] p-4 pb-6" onClick={(e) => e.stopPropagation()}>
            <div className="mx-auto mb-3 h-1 w-11 rounded-full bg-white/20" />
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-base font-bold">Layout &amp; Links</h3>
              <button type="button" onClick={() => setShowStylePanel(false)} className="touch-target grid place-items-center text-[var(--mute)]"><X size={18} /></button>
            </div>
            {renderStyleControls(() => setShowStylePanel(false))}
          </div>
        </div>
      )}

      {/* Mobile Bottom Sheet: Spawn & Arrange Branch */}
      {isMobile && spawnMenu && (
        <div className="fade-in fixed inset-0 z-[70] flex items-end bg-black/65" onClick={() => setSpawnMenu(null)}>
          <div className="sheet-up max-h-[82vh] w-full overflow-y-auto rounded-t-2xl border-t border-white/15 bg-[#0F131D] p-4 pb-6" onClick={(e) => e.stopPropagation()}>
            <div className="mx-auto mb-3 h-1 w-11 rounded-full bg-white/20" />
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-base font-bold">Add &amp; Arrange Branch</h3>
              <button type="button" onClick={() => setSpawnMenu(null)} className="touch-target grid place-items-center text-[var(--mute)]"><X size={18} /></button>
            </div>
            {renderSpawnContent(spawnMenu.nodeId)}
          </div>
        </div>
      )}

      {/* Quick Search Modal (Ctrl+K) */}
      {showSearch && (
        <Modal title="Jump to Topic" onClose={() => setShowSearch(false)}>
          <div className="relative mb-3">
            <Search size={15} className="absolute left-3 top-3 text-[var(--mute)]" />
            <input
              autoFocus
              className="input !pl-9"
              placeholder="Search topic title or definition..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && searchResults[0]) jumpToNode(searchResults[0].id);
              }}
            />
          </div>
          <ul className="max-h-64 space-y-1 overflow-y-auto">
            {searchResults.map((n) => (
              <li key={n.id}>
                <button
                  type="button"
                  onClick={() => jumpToNode(n.id)}
                  className="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-white/10"
                >
                  <span className="truncate font-semibold">{n.data.label}</span>
                  <span
                    className="shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px]"
                    style={{ color: STATUS_HEX[n.data.status], background: `${STATUS_HEX[n.data.status]}1f` }}
                  >
                    {PILL[n.data.status]}
                  </span>
                </button>
              </li>
            ))}
            {searchResults.length === 0 && <p className="py-6 text-center text-sm text-[var(--mute)]">No matching topics.</p>}
          </ul>
        </Modal>
      )}

      {/* Markdown Outline Import Modal */}
      {showImport && (
        <Modal title="Import Markdown Outline" onClose={() => setShowImport(false)}>
          <p className="mb-2 text-xs text-[var(--mute)]">
            Paste an indented bullet list. Use <code className="text-cyan-300">[x]</code> (done), <code className="text-cyan-300">[~]</code> (in progress), or <code className="text-cyan-300">:: definition</code>.
          </p>
          <textarea
            rows={9}
            className="input font-mono !text-xs max-sm:!text-[16px] leading-relaxed"
            placeholder={"- Python Basics :: Core syntax\n  - [x] Variables\n  - [~] Data Types\n    - Strings\n    - Lists\n    - Dicts\n  - Control Flow"}
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            autoFocus
          />
          <div className="mt-3 flex items-center justify-between">
            <span className="font-mono text-xs text-[var(--mute)]">
              {parsedImport.length} topic{parsedImport.length === 1 ? "" : "s"} detected
            </span>
            <button
              type="button"
              disabled={!parsedImport.length}
              onClick={runImport}
              className="btn btn-primary text-xs"
            >
              Import into Roadmap
            </button>
          </div>
        </Modal>
      )}

      {/* Keyboard & Gesture Cheat-Sheet Modal (?) */}
      {showHelp && (
        <Modal title="Shortcuts & Studio Canvas Guide" onClose={() => setShowHelp(false)}>
          <div className="space-y-2 text-xs">
            {[
              ["Click any line", "Add/Remove Timeline, Insert Step, Label, Style, Animate"],
              ["Hover timeline dot", "Quick + Insert Step or × Remove Timeline"],
              ["Drag parent node", "Moves parent + all child nodes & auto-saves"],
              ["Alt + Drag node", "Move only that single node independently"],
              ["2-Finger Swipe", "Scroll / pan freely across the map"],
              ["2-Finger Pinch", "Zoom smoothly in and out"],
              ["Delete / Backspace", "Delete selected topic or connection"],
              ["Tab (node selected)", "Open Add Child dialog linked to node"],
              ["Enter (node selected)", "Open Add Sibling dialog"],
              ["Double-click title", "Inline rename directly on canvas"],
              ["Single-click node", "Quick popup: Status, Notes, Add Child, Delete"],
              ["Click status dot", "Cycle Pending → In Progress → Completed"],
              ["Drag dot to empty space", "Drag-to-spawn a new connected topic"],
              ["Ctrl/Cmd + K", "Quick search & zoom to any topic"],
              ["Ctrl/Cmd + Z / Y", "Undo & Redo layout / drag / link changes"],
            ].map(([k, desc]) => (
              <div key={k} className="flex items-center justify-between gap-3 border-b border-white/[0.05] pb-1.5">
                <kbd className="shrink-0 rounded bg-[#151A27] px-2 py-0.5 font-mono text-[11px] text-cyan-300">{k}</kbd>
                <span className="text-right text-slate-300">{desc}</span>
              </div>
            ))}
          </div>
        </Modal>
      )}
    </div>,
    document.body
  );
}

export default function Roadmap(props) {
  return (
    <ReactFlowProvider>
      <RoadmapInner {...props} />
    </ReactFlowProvider>
  );
}
