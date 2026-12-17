// Zero-dependency Hybrid Graph & Branch Layout Engine
// Supports Top-Down Tree, Left-to-Right Flow, Vertical Timeline Spine (Right, Left, Alternating L & R, Upward), and Radial Hub.

export function buildTreeFromGraph(nodes, edges) {
  const nodeMap = new Map(nodes.map((n) => [String(n.id), n]));
  const childrenMap = new Map();
  const parentMap = new Map();

  for (const n of nodes) childrenMap.set(String(n.id), []);

  for (const e of edges) {
    const s = String(e.source);
    const t = String(e.target);
    if (!nodeMap.has(s) || !nodeMap.has(t) || s === t) continue;
    if (!parentMap.has(t)) {
      let cur = s;
      let createsCycle = false;
      const seen = new Set([t]);
      while (cur) {
        if (seen.has(cur)) { createsCycle = true; break; }
        seen.add(cur);
        cur = parentMap.get(cur);
      }
      if (!createsCycle) {
        parentMap.set(t, s);
        childrenMap.get(s).push(t);
      }
    }
  }

  const roots = nodes
    .map((n) => String(n.id))
    .filter((id) => !parentMap.has(id));

  const branchStats = new Map();
  function calcStats(id, seen = new Set()) {
    if (seen.has(id)) return { done: 0, inProgress: 0, total: 0 };
    seen.add(id);
    const kids = childrenMap.get(id) || [];
    let done = 0, inProgress = 0, total = 0;
    for (const cid of kids) {
      const cn = nodeMap.get(cid);
      if (cn) {
        total += 1;
        if (cn.data.status === "ALREADY_LEARNED") done += 1;
        else if (cn.data.status === "TO_MASTER") inProgress += 1;
      }
      const sub = calcStats(cid, seen);
      done += sub.done;
      inProgress += sub.inProgress;
      total += sub.total;
    }
    const res = { done, inProgress, total };
    branchStats.set(id, res);
    return res;
  }
  for (const n of nodes) calcStats(String(n.id));

  return { roots, childrenMap, parentMap, branchStats, nodeMap };
}

export function getDescendants(rootId, edges) {
  const out = new Set();
  const adj = new Map();
  for (const e of edges) {
    const s = String(e.source), t = String(e.target);
    if (!adj.has(s)) adj.set(s, []);
    adj.get(s).push(t);
  }
  const queue = [String(rootId)];
  while (queue.length) {
    const cur = queue.shift();
    for (const nxt of adj.get(cur) || []) {
      if (nxt !== String(rootId) && !out.has(nxt)) {
        out.add(nxt);
        queue.push(nxt);
      }
    }
  }
  return out;
}

export function pointInPolygon(px, py, polygon) {
  if (!polygon || polygon.length < 3) return false;
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i][0], yi = polygon[i][1];
    const xj = polygon[j][0], yj = polygon[j][1];
    const intersect = yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function getNodesInsideBlock(block, topicNodes) {
  if (!block || block.kind === "polyline") return new Set();
  const bx = block.position?.x ?? 0;
  const by = block.position?.y ?? 0;
  const bw = block.width || 300;
  const bh = block.height || 220;
  const inside = new Set();

  for (const n of topicNodes) {
    const shape = n.data?.nodeShape || "rect";
    const halfW = shape === "circle" ? 58 : shape === "diamond" ? 82 : 104;
    const halfH = shape === "circle" ? 58 : shape === "diamond" ? 64 : 44;
    const cx = (n.position?.x ?? 0) + halfW;
    const cy = (n.position?.y ?? 0) + halfH;

    if (block.kind === "polygon" && Array.isArray(block.points) && block.points.length >= 3) {
      if (pointInPolygon(cx - bx, cy - by, block.points)) {
        inside.add(String(n.id));
      }
    } else if (block.kind === "ellipse") {
      const rx = bw / 2 || 1;
      const ry = bh / 2 || 1;
      const nx = (cx - (bx + rx)) / rx;
      const ny = (cy - (by + ry)) / ry;
      if (nx * nx + ny * ny <= 1.04) {
        inside.add(String(n.id));
      }
    } else {
      if (cx >= bx && cx <= bx + bw && cy >= by && cy <= by + bh) {
        inside.add(String(n.id));
      }
    }
  }
  return inside;
}

export function inferHandles(srcNode, tgtNode) {
  if (!srcNode || !tgtNode) return { sourceHandle: "bottom", targetHandle: "top" };
  const dx = tgtNode.position.x - srcNode.position.x;
  const dy = tgtNode.position.y - srcNode.position.y;
  if (Math.abs(dx) > Math.abs(dy) * 1.15) {
    return dx >= 0
      ? { sourceHandle: "right", targetHandle: "left" }
      : { sourceHandle: "left", targetHandle: "right" };
  }
  return dy >= 0
    ? { sourceHandle: "bottom", targetHandle: "top" }
    : { sourceHandle: "top", targetHandle: "bottom" };
}

function getHandleForAngle(angleRad) {
  const deg = ((angleRad * 180) / Math.PI + 360) % 360;
  if (deg >= 315 || deg < 45) return { sourceHandle: "right", targetHandle: "left" };
  if (deg >= 45 && deg < 135) return { sourceHandle: "bottom", targetHandle: "top" };
  if (deg >= 135 && deg < 225) return { sourceHandle: "left", targetHandle: "right" };
  return { sourceHandle: "top", targetHandle: "bottom" };
}

export function computeLayout(mode, anchorId, nodes, edges) {
  if (!nodes.length) return { nodeUpdates: [], edgeUpdates: [] };
  const { roots, childrenMap, nodeMap } = buildTreeFromGraph(nodes, edges);
  const posMap = new Map();
  const styleMap = new Map();
  const edgeMap = new Map();

  const edgeByPair = new Map();
  for (const e of edges) {
    edgeByPair.set(`${e.source}->${e.target}`, e);
  }
  const setPairEdge = (s, t, sh, th, edgeType = "default") => {
    const e = edgeByPair.get(`${s}->${t}`);
    if (e) {
      edgeMap.set(e.id, {
        id: e.id,
        source_handle: sh,
        target_handle: th,
        edge_type: edgeType,
      });
    }
  };

  const NODE_W = 220;
  const NODE_H = 104;
  const GAP_X = 48;
  const GAP_Y = 76;

  function layoutTreeSubtree(rootId, startX, startY, horizontal = false) {
    const visited = new Set();
    const spanCache = new Map();

    function measure(id) {
      if (visited.has(id)) return 1;
      visited.add(id);
      const kids = (childrenMap.get(id) || []).filter((k) => !visited.has(k));
      if (!kids.length) {
        spanCache.set(id, 1);
        return 1;
      }
      const sum = kids.reduce((acc, k) => acc + measure(k), 0);
      spanCache.set(id, sum);
      return sum;
    }
    measure(rootId);

    const placed = new Set();
    function place(id, depth, offsetUnits) {
      if (placed.has(id)) return;
      placed.add(id);
      const mySpan = spanCache.get(id) || 1;
      const center = offsetUnits + mySpan / 2;
      if (!horizontal) {
        posMap.set(id, { x: startX + center * (NODE_W + GAP_X), y: startY + depth * (NODE_H + GAP_Y) });
      } else {
        posMap.set(id, { x: startX + depth * (NODE_W + GAP_X + 36), y: startY + center * (NODE_H + 34) });
      }
      styleMap.set(id, "default");
      const kids = (childrenMap.get(id) || []).filter((k) => !placed.has(k));
      let cursor = offsetUnits;
      for (const k of kids) {
        const kSpan = spanCache.get(k) || 1;
        setPairEdge(id, k, horizontal ? "right" : "bottom", horizontal ? "left" : "top", "default");
        place(k, depth + 1, cursor);
        cursor += kSpan;
      }
    }
    place(rootId, 0, 0);

    const rPos = posMap.get(rootId);
    if (rPos) {
      const dx = startX - rPos.x;
      const dy = startY - rPos.y;
      for (const id of placed) {
        const p = posMap.get(id);
        posMap.set(id, { x: Math.round(p.x + dx), y: Math.round(p.y + dy) });
      }
    }
    return {
      width: (spanCache.get(rootId) || 1) * (NODE_W + GAP_X),
      height: (spanCache.get(rootId) || 1) * (NODE_H + 34),
    };
  }

  function layoutSpineSubtree(rootId, startX, startY, direction = "right", upward = false) {
    posMap.set(rootId, { x: Math.round(startX), y: Math.round(startY) });
    styleMap.set(rootId, "default");

    const placed = new Set([rootId]);
    const kids = (childrenMap.get(rootId) || []).filter((k) => !placed.has(k));
    const vSign = upward ? -1 : 1;
    let curY = startY + vSign * (NODE_H + 54);

    function placeSideTree(parentId, baseX, baseY, side) {
      const subKids = (childrenMap.get(parentId) || []).filter((k) => !placed.has(k));
      if (!subKids.length) return baseY + vSign * (NODE_H + 28);
      let y = baseY;
      const stepDelta = side === "left" ? -(NODE_W + 68) : (NODE_W + 68);
      for (const sk of subKids) {
        placed.add(sk);
        posMap.set(sk, { x: Math.round(baseX), y: Math.round(y) });
        styleMap.set(sk, "default");
        setPairEdge(parentId, sk, side === "left" ? "left" : "right", side === "left" ? "right" : "left", "default");
        const nextY = placeSideTree(sk, baseX + stepDelta, y, side);
        y = upward ? Math.min(nextY, y - (NODE_H + 26)) : Math.max(nextY, y + NODE_H + 26);
      }
      return y;
    }

    kids.forEach((k, idx) => {
      placed.add(k);
      const side = direction === "both" ? (idx % 2 === 0 ? "right" : "left") : direction;
      const isLeft = side === "left";
      const stepX = isLeft ? startX - 175 : startX + 175;
      posMap.set(k, { x: Math.round(stepX), y: Math.round(curY) });
      styleMap.set(k, isLeft ? "spine-left" : "spine");
      setPairEdge(rootId, k, upward ? "top" : "bottom", isLeft ? "right" : "left", "spine");
      const subBaseX = isLeft ? stepX - (NODE_W + 76) : stepX + (NODE_W + 76);
      const subEnd = placeSideTree(k, subBaseX, curY, side);
      curY = upward ? Math.min(subEnd, curY - (NODE_H + 40)) : Math.max(subEnd, curY + NODE_H + 40);
    });

    return {
      width: direction === "both" ? 860 : 540,
      height: Math.abs(curY - startY) + 80,
    };
  }

  function layoutRadialSubtree(rootId, centerX, centerY) {
    posMap.set(rootId, { x: Math.round(centerX), y: Math.round(centerY) });
    styleMap.set(rootId, "hub");

    const placed = new Set([rootId]);
    const kids = (childrenMap.get(rootId) || []).filter((k) => !placed.has(k));
    const count = kids.length;
    if (!count) return { width: 320, height: 320 };

    const radius1 = Math.max(260, count * 48);
    kids.forEach((k, i) => {
      placed.add(k);
      const angle = (2 * Math.PI * i) / count - Math.PI / 2;
      const kx = Math.round(centerX + Math.cos(angle) * radius1);
      const ky = Math.round(centerY + Math.sin(angle) * radius1);
      posMap.set(k, { x: kx, y: ky });
      styleMap.set(k, "default");
      const { sourceHandle, targetHandle } = getHandleForAngle(angle);
      setPairEdge(rootId, k, sourceHandle, targetHandle, "default");

      const grandKids = (childrenMap.get(k) || []).filter((g) => !placed.has(g));
      const gCount = grandKids.length;
      if (gCount) {
        const spread = Math.min(Math.PI / 2.2, gCount * 0.42);
        const radius2 = 235;
        grandKids.forEach((g, gi) => {
          placed.add(g);
          const gAngle = gCount === 1 ? angle : angle - spread / 2 + (spread * gi) / (gCount - 1);
          posMap.set(g, {
            x: Math.round(kx + Math.cos(gAngle) * radius2),
            y: Math.round(ky + Math.sin(gAngle) * radius2),
          });
          styleMap.set(g, "default");
          const gh = getHandleForAngle(gAngle);
          setPairEdge(k, g, gh.sourceHandle, gh.targetHandle, "default");
        });
      }
    });
    return { width: radius1 * 2 + 360, height: radius1 * 2 + 360 };
  }

  const runOne = (id, x, y) => {
    if (mode === "flow") return layoutTreeSubtree(id, x, y, true);
    if (mode === "spine") return layoutSpineSubtree(id, x, y, "right", false);
    if (mode === "spine-left") return layoutSpineSubtree(id, x, y, "left", false);
    if (mode === "spine-both") return layoutSpineSubtree(id, x, y, "both", false);
    if (mode === "spine-up") return layoutSpineSubtree(id, x, y, "both", true);
    if (mode === "radial") return layoutRadialSubtree(id, x, y);
    return layoutTreeSubtree(id, x, y, false);
  };

  if (anchorId && nodeMap.has(String(anchorId))) {
    const anchor = nodeMap.get(String(anchorId));
    runOne(String(anchorId), anchor.position.x, anchor.position.y);
  } else {
    let curX = mode === "spine-both" || mode === "spine-left" || mode === "spine-up" ? 420 : 120;
    let curY = mode === "spine-up" ? 540 : 80;
    for (const r of roots) {
      const box = runOne(r, curX, curY);
      if (mode === "flow") {
        curY += Math.max(box.height, 220) + 90;
      } else {
        curX += Math.max(box.width, 320) + 140;
      }
    }
  }

  const nodeUpdates = Array.from(posMap.entries()).map(([id, p]) => ({
    id,
    position_x: p.x,
    position_y: p.y,
    node_style: styleMap.get(id) || "default",
  }));
  const edgeUpdates = Array.from(edgeMap.values());
  return { nodeUpdates, edgeUpdates };
}

export function layoutImportedItems(items, existingNodes = []) {
  let startX = 120;
  let startY = 80;
  if (existingNodes.length) {
    const maxX = Math.max(...existingNodes.map((n) => n.position.x));
    startX = maxX + 340;
  }
  const childrenMap = new Map();
  for (const it of items) childrenMap.set(it.temp_id, []);
  const roots = [];
  for (const it of items) {
    if (it.parent_temp_id && childrenMap.has(it.parent_temp_id)) {
      childrenMap.get(it.parent_temp_id).push(it.temp_id);
    } else {
      roots.push(it.temp_id);
    }
  }
  const spanCache = new Map();
  function measure(id) {
    const kids = childrenMap.get(id) || [];
    if (!kids.length) { spanCache.set(id, 1); return 1; }
    const s = kids.reduce((a, k) => a + measure(k), 0);
    spanCache.set(id, s);
    return s;
  }
  roots.forEach(measure);

  const pos = new Map();
  let rootCursor = 0;
  function place(id, depth, offset) {
    const s = spanCache.get(id) || 1;
    pos.set(id, { x: Math.round(startX + (offset + s / 2) * 260), y: Math.round(startY + depth * 170) });
    let cur = offset;
    for (const k of childrenMap.get(id) || []) {
      const ks = spanCache.get(k) || 1;
      place(k, depth + 1, cur);
      cur += ks;
    }
  }
  for (const r of roots) {
    const s = spanCache.get(r) || 1;
    place(r, 0, rootCursor);
    rootCursor += s + 0.5;
  }
  return items.map((it) => ({
    ...it,
    position_x: pos.get(it.temp_id)?.x ?? startX,
    position_y: pos.get(it.temp_id)?.y ?? startY,
    source_handle: "bottom",
    target_handle: "top",
  }));
}
