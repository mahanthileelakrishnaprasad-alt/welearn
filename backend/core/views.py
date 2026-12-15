import hmac
from django.conf import settings
from django.contrib.auth.models import User
from django.db.models import Max
from django.shortcuts import get_object_or_404
from rest_framework import generics, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from . import backup
from .models import Technology, Topic, TopicConnection
from .serializers import (ConnectionSerializer, RegisterSerializer, TechnologySerializer, TopicSerializer)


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


class ConnectionViewSet(TechScoped, viewsets.ModelViewSet):
    serializer_class = ConnectionSerializer
    http_method_names = ["get", "post", "delete"]

    def get_queryset(self):
        return TopicConnection.objects.filter(technology=self.tech())

    def get_serializer_context(self):
        return {**super().get_serializer_context(), "technology": self.tech()}

    def perform_create(self, s):
        s.save(technology=self.tech())


class RoadmapView(TechScoped, APIView):
    def get(self, request, tech_id):
        t = self.tech()
        nodes = [{"id": str(p.id), "type": "topic", "position": {"x": p.position_x, "y": p.position_y},
                  "data": {"label": p.title, "status": p.status, "definition": p.short_definition,
                           "notes": p.detailed_notes}} for p in t.topics.all()]
        edges = [{"id": str(c.id), "source": str(c.source_topic_id), "target": str(c.target_topic_id),
                  "markerEnd": {"type": "arrowclosed"}} for c in t.connections.all()]
        return Response({"nodes": nodes, "edges": edges})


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
