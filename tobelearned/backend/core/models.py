from django.conf import settings
from django.db import models
from django.utils.text import slugify


class Technology(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="technologies")
    name = models.CharField(max_length=100)
    slug = models.SlugField(max_length=120, blank=True)
    icon_name = models.CharField(max_length=40, default="Code2")
    accent_color = models.CharField(max_length=9, default="#38bdf8")
    description = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    order = models.IntegerField(default=0)

    class Meta:
        ordering = ["order", "created_at"]

    def save(self, *a, **kw):
        self.slug = slugify(self.name)
        super().save(*a, **kw)


class Topic(models.Model):
    class Status(models.TextChoices):
        TO_LEARN = "TO_LEARN"
        TO_MASTER = "TO_MASTER"
        ALREADY_LEARNED = "ALREADY_LEARNED"

    class NodeStyle(models.TextChoices):
        DEFAULT = "default", "Default"
        SPINE = "spine", "Timeline Spine (Right)"
        SPINE_LEFT = "spine-left", "Timeline Spine (Left)"
        HUB = "hub", "Radial Hub"

    technology = models.ForeignKey(Technology, on_delete=models.CASCADE, related_name="topics")
    title = models.CharField(max_length=200)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.TO_LEARN)
    short_definition = models.CharField(max_length=300, blank=True)
    detailed_notes = models.TextField(blank=True)
    position_x = models.FloatField(default=0)
    position_y = models.FloatField(default=0)
    node_style = models.CharField(max_length=20, choices=NodeStyle.choices, default=NodeStyle.DEFAULT, blank=True)
    order = models.IntegerField(default=0)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["order", "id"]


class TopicConnection(models.Model):
    technology = models.ForeignKey(Technology, on_delete=models.CASCADE, related_name="connections")
    source_topic = models.ForeignKey(Topic, on_delete=models.CASCADE, related_name="outgoing")
    target_topic = models.ForeignKey(Topic, on_delete=models.CASCADE, related_name="incoming")
    source_handle = models.CharField(max_length=20, blank=True, default="")
    target_handle = models.CharField(max_length=20, blank=True, default="")
    edge_type = models.CharField(max_length=20, blank=True, default="default")
    label = models.CharField(max_length=80, blank=True, default="")
    animated = models.BooleanField(null=True, blank=True, default=None)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["source_topic", "target_topic"], name="uniq_edge")]
