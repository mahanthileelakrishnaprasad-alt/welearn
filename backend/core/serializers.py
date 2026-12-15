from django.contrib.auth.models import User
from rest_framework import serializers
from .models import Technology, Topic, TopicConnection


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=8)

    class Meta:
        model = User
        fields = ["id", "username", "email", "password"]

    def create(self, data):
        return User.objects.create_user(**data)


class TechnologySerializer(serializers.ModelSerializer):
    counts = serializers.SerializerMethodField()

    class Meta:
        model = Technology
        fields = ["id", "name", "slug", "icon_name", "accent_color", "description", "created_at", "counts"]
        read_only_fields = ["slug"]

    def get_counts(self, obj):
        c = {"TO_LEARN": 0, "TO_MASTER": 0, "ALREADY_LEARNED": 0}
        for t in obj.topics.all():  # uses the prefetched rows: no extra query per technology
            if t.status in c:
                c[t.status] += 1
        return c


class TopicSerializer(serializers.ModelSerializer):
    class Meta:
        model = Topic
        fields = [
            "id", "title", "status", "short_definition", "detailed_notes",
            "position_x", "position_y", "node_style", "order", "updated_at",
        ]


class ConnectionSerializer(serializers.ModelSerializer):
    class Meta:
        model = TopicConnection
        fields = [
            "id", "source_topic", "target_topic",
            "source_handle", "target_handle", "edge_type", "label", "animated",
        ]

    def validate(self, d):
        tech = self.context["technology"]
        src = d.get("source_topic", getattr(self.instance, "source_topic", None))
        tgt = d.get("target_topic", getattr(self.instance, "target_topic", None))
        if src is None or tgt is None:
            raise serializers.ValidationError("Both source_topic and target_topic are required.")
        if src.technology_id != tech.id or tgt.technology_id != tech.id:
            raise serializers.ValidationError("Both topics must belong to this technology.")
        if src == tgt:
            raise serializers.ValidationError("A topic cannot connect to itself.")
        return d
