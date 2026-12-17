import hmac
import json
from django.conf import settings
from django.contrib.auth.models import User
from django.db import transaction
from django.db.models import Max
from django.shortcuts import get_object_or_404
from rest_framework import generics, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from . import backup
from .models import RoadmapBlock, Technology, Topic, TopicConnection
from .serializers import (
    ConnectionSerializer,
    RegisterSerializer,
    RoadmapBlockSerializer,
    TechnologySerializer,
    TopicSerializer,
)

VALID_HANDLES = {"", "top", "right", "bottom", "left"}
VALID_EDGE_TYPES = {"default", "bezier", "smoothstep", "straight", "spine"}
VALID_NODE_STYLES = {"default", "spine", "spine-left", "hub"}
VALID_NODE_SHAPES = {"rect", "pill", "circle", "hexagon", "diamond", "bevel", "note"}
VALID_STATUSES = {c[0] for c in Topic.Status.choices}


class RegisterView(generics.CreateAPIView):
    queryset = User.objects.all()
    serializer_class = RegisterSerializer
    permission_classes = [AllowAny]


class MeView(APIView):
    def get(self, request):
        return Response({"id": request.user.id, "username": request.user.username, "email": request.user.email})


def apply_order(qs, ids, dense=False):
    """Give the listed objects the new sequence, reusing their existing order slots
    so objects outside the list (other statuses) keep their relative place."""
    objs = {o.id: o for o in qs.filter(id__in=ids)}
    ids = [i for i in ids if i in objs]
    slots = sorted(o.order for o in objs.values())
    if dense or len(set(slots)) != len(slots):
        slots = list(range(len(ids)))
    for slot, i in zip(slots, ids):
        objs[i].order = slot
    type(next(iter(objs.values()))).objects.bulk_update(objs.values(), ["order"]) if objs else None


class TechnologyViewSet(viewsets.ModelViewSet):
    serializer_class = TechnologySerializer

    def get_queryset(self):
        return Technology.objects.filter(user=self.request.user).prefetch_related("topics")

    def perform_create(self, s):
        m = Technology.objects.filter(user=self.request.user).aggregate(m=Max("order"))["m"] or 0
        s.save(user=self.request.user, order=m + 1)

    @action(detail=False, methods=["post"])
    def reorder(self, request):
        apply_order(self.get_queryset(), request.data.get("ids", []), dense=True)
        return Response({"ok": True})


class TechScoped:
    """Resolve the technology from the URL and make sure it belongs to the user."""
    def tech(self):
        return get_object_or_404(Technology, pk=self.kwargs["tech_id"], user=self.request.user)


class TopicViewSet(TechScoped, viewsets.ModelViewSet):
    serializer_class = TopicSerializer

    def get_queryset(self):
        return Topic.objects.filter(technology=self.tech())

    def perform_create(self, s):
        t = self.tech()
        s.save(technology=t, order=(t.topics.aggregate(m=Max("order"))["m"] or 0) + 1)


class ReorderTopicsView(TechScoped, APIView):
    def post(self, request, tech_id):
        apply_order(Topic.objects.filter(technology=self.tech()), request.data.get("ids", []))
        return Response({"ok": True})


class BulkPositionsView(TechScoped, APIView):
    """Batch-save node positions, optional node_style/node_shape/node_color, and optional edge handle/style updates
    in a single atomic request."""

    def post(self, request, tech_id):
        tech = self.tech()
        raw_nodes = request.data.get("nodes", [])
        raw_edges = request.data.get("edges", [])

        with transaction.atomic():
            if raw_nodes:
                node_ids = [int(n["id"]) for n in raw_nodes if str(n.get("id", "")).isdigit()]
                existing = {t.id: t for t in Topic.objects.filter(technology=tech, id__in=node_ids)}
                to_update = []
                fields = set()
                for item in raw_nodes:
                    nid = int(item["id"]) if str(item.get("id", "")).isdigit() else None
                    obj = existing.get(nid)
                    if not obj:
                        continue
                    changed = False
                    if "position_x" in item and item["position_x"] is not None:
                        obj.position_x = float(item["position_x"])
                        fields.add("position_x")
                        changed = True
                    if "position_y" in item and item["position_y"] is not None:
                        obj.position_y = float(item["position_y"])
                        fields.add("position_y")
                        changed = True
                    if "node_style" in item and item["node_style"] in VALID_NODE_STYLES:
                        obj.node_style = item["node_style"]
                        fields.add("node_style")
                        changed = True
                    if "node_shape" in item and item["node_shape"] in VALID_NODE_SHAPES:
                        obj.node_shape = item["node_shape"]
                        fields.add("node_shape")
                        changed = True
                    if "node_color" in item and item["node_color"] is not None:
                        obj.node_color = str(item["node_color"])[:16]
                        fields.add("node_color")
                        changed = True
                    if changed:
                        to_update.append(obj)
                if to_update and fields:
                    Topic.objects.bulk_update(to_update, list(fields))

            if raw_edges:
                edge_ids = [int(e["id"]) for e in raw_edges if str(e.get("id", "")).isdigit()]
                existing_e = {c.id: c for c in TopicConnection.objects.filter(technology=tech, id__in=edge_ids)}
                e_update = []
                e_fields = set()
                for item in raw_edges:
                    eid = int(item["id"]) if str(item.get("id", "")).isdigit() else None
                    obj = existing_e.get(eid)
                    if not obj:
                        continue
                    if "source_handle" in item and item["source_handle"] in VALID_HANDLES:
                        obj.source_handle = item["source_handle"]
                        e_fields.add("source_handle")
                    if "target_handle" in item and item["target_handle"] in VALID_HANDLES:
                        obj.target_handle = item["target_handle"]
                        e_fields.add("target_handle")
                    if "edge_type" in item and item["edge_type"] in VALID_EDGE_TYPES:
                        obj.edge_type = item["edge_type"]
                        e_fields.add("edge_type")
                    e_update.append(obj)
                if e_update and e_fields:
                    TopicConnection.objects.bulk_update(e_update, list(e_fields))

        return Response({"ok": True})


class ImportOutlineView(TechScoped, APIView):
    """Create a tree of topics and connections from a parsed Markdown outline in one atomic request."""

    def post(self, request, tech_id):
        tech = self.tech()
        items = request.data.get("items", [])
        if not isinstance(items, list) or not items:
            return Response({"detail": "No items provided."}, status=400)
        if len(items) > 150:
            return Response({"detail": "Maximum 150 items per import."}, status=400)

        base_order = (tech.topics.aggregate(m=Max("order"))["m"] or 0) + 1
        created_map = {}

        with transaction.atomic():
            for idx, raw in enumerate(items):
                title = str(raw.get("title", "")).strip()[:200]
                if not title:
                    continue
                status = raw.get("status", Topic.Status.TO_LEARN)
                if status not in VALID_STATUSES:
                    status = Topic.Status.TO_LEARN
                node_style = raw.get("node_style", Topic.NodeStyle.DEFAULT)
                if node_style not in VALID_NODE_STYLES:
                    node_style = Topic.NodeStyle.DEFAULT
                node_shape = raw.get("node_shape", Topic.NodeShape.RECT)
                if node_shape not in VALID_NODE_SHAPES:
                    node_shape = Topic.NodeShape.RECT
                topic = Topic.objects.create(
                    technology=tech,
                    title=title,
                    status=status,
                    short_definition=str(raw.get("short_definition", ""))[:300],
                    detailed_notes=str(raw.get("detailed_notes", "")),
                    position_x=float(raw.get("position_x", 0)),
                    position_y=float(raw.get("position_y", 0)),
                    node_style=node_style,
                    node_shape=node_shape,
                    order=base_order + idx,
                )
                created_map[str(raw.get("temp_id", idx))] = topic

            edges_created = 0
            for raw in items:
                tid = str(raw.get("temp_id", ""))
                pid = raw.get("parent_temp_id")
                if pid is None or str(pid) not in created_map or tid not in created_map:
                    continue
                src = created_map[str(pid)]
                tgt = created_map[tid]
                if src.id == tgt.id:
                    continue
                sh = raw.get("source_handle", "bottom")
                th = raw.get("target_handle", "top")
                TopicConnection.objects.get_or_create(
                    technology=tech,
                    source_topic=src,
                    target_topic=tgt,
                    defaults={
                        "source_handle": sh if sh in VALID_HANDLES else "bottom",
                        "target_handle": th if th in VALID_HANDLES else "top",
                        "edge_type": "default",
                    },
                )
                edges_created += 1

        return Response({"ok": True, "created_nodes": len(created_map), "created_edges": edges_created})


class ConnectionViewSet(TechScoped, viewsets.ModelViewSet):
    serializer_class = ConnectionSerializer
    http_method_names = ["get", "post", "patch", "delete"]

    def get_queryset(self):
        return TopicConnection.objects.filter(technology=self.tech())

    def get_serializer_context(self):
        return {**super().get_serializer_context(), "technology": self.tech()}

    def perform_create(self, s):
        s.save(technology=self.tech())


class BlockViewSet(TechScoped, viewsets.ModelViewSet):
    serializer_class = RoadmapBlockSerializer
    http_method_names = ["get", "post", "patch", "delete"]

    def get_queryset(self):
        return RoadmapBlock.objects.filter(technology=self.tech())

    def perform_create(self, s):
        s.save(technology=self.tech())


def _parse_points(raw_json):
    try:
        pts = json.loads(raw_json or "[]")
        return pts if isinstance(pts, list) else []
    except Exception:
        return []


class RoadmapView(TechScoped, APIView):
    def get(self, request, tech_id):
        t = self.tech()
        nodes = [
            {
                "id": str(p.id),
                "type": "topic",
                "position": {"x": p.position_x, "y": p.position_y},
                "data": {
                    "label": p.title,
                    "status": p.status,
                    "definition": p.short_definition,
                    "notes": p.detailed_notes,
                    "nodeStyle": p.node_style or "default",
                    "nodeShape": p.node_shape or "rect",
                    "nodeColor": p.node_color or "",
                    "order": p.order,
                },
            }
            for p in t.topics.all()
        ]
        edges = [
            {
                "id": str(c.id),
                "source": str(c.source_topic_id),
                "target": str(c.target_topic_id),
                "sourceHandle": c.source_handle or None,
                "targetHandle": c.target_handle or None,
                "type": "hybrid",
                "data": {
                    "edgeType": c.edge_type or "default",
                    "label": c.label or "",
                    "animated": c.animated,
                },
            }
            for c in t.connections.all()
        ]
        blocks = [
            {
                "id": str(b.id),
                "label": b.label or "",
                "kind": b.kind or "box",
                "color": b.color or "#38BDF8",
                "dashed": b.dashed,
                "fillOpacity": b.fill_opacity,
                "position": {"x": b.position_x, "y": b.position_y},
                "width": b.width,
                "height": b.height,
                "points": _parse_points(b.points_json),
            }
            for b in t.blocks.all()
        ]
        return Response({"nodes": nodes, "edges": edges, "blocks": blocks})


class BackupTriggerView(APIView):
    def post(self, request):
        try:
            return Response(backup.run_backup())
        except Exception as e:
            return Response({"ok": False, "message": str(e)}, status=500)


class BackupStatusView(APIView):
    def get(self, request):
        return Response({"last_backup": backup.last_backup(), "configured": bool(backup.creds())})


class BackupCronView(APIView):
    """Daily backup trigger for cron-job.org; secured by X-Backup-Secret header."""
    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):
        secret = settings.BACKUP_CRON_SECRET
        given = request.headers.get("X-Backup-Secret", "")
        if not secret or not hmac.compare_digest(secret, given):
            return Response({"detail": "Forbidden"}, status=403)
        try:
            return Response(backup.run_backup())
        except Exception as e:
            return Response({"ok": False, "message": str(e)}, status=500)


class HealthView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    def get(self, request):
        return Response({"status": "ok"})


class ActivityView(APIView):
    def get(self, request):
        qs = Topic.objects.filter(technology__user=request.user).select_related("technology")
        row = lambda t: {"id": t.id, "title": t.title, "status": t.status, "tech": t.technology.name,
                         "tech_id": t.technology_id, "updated_at": t.updated_at}
        return Response({"recent": [row(t) for t in qs.order_by("-updated_at")[:4]],
                         "next": [row(t) for t in qs.filter(status="TO_LEARN").order_by("order")[:3]]})
