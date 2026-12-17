# Generated for WeLearn v2.4 (Node Shapes, Custom Node Colors & Roadmap Group Blocks / Polygons)

import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("core", "0004_topic_spine_left"),
    ]

    operations = [
        migrations.AddField(
            model_name="topic",
            name="node_color",
            field=models.CharField(blank=True, default="", max_length=16),
        ),
        migrations.AddField(
            model_name="topic",
            name="node_shape",
            field=models.CharField(
                blank=True,
                choices=[
                    ("rect", "Rectangle"),
                    ("pill", "Pill / Capsule"),
                    ("circle", "Circle / Example"),
                    ("hexagon", "Hexagon"),
                    ("diamond", "Diamond"),
                    ("bevel", "Bevel Card"),
                    ("note", "Sticky Note"),
                ],
                default="rect",
                max_length=20,
            ),
        ),
        migrations.CreateModel(
            name="RoadmapBlock",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("label", models.CharField(blank=True, default="", max_length=120)),
                (
                    "kind",
                    models.CharField(
                        choices=[
                            ("box", "Rectangle Block"),
                            ("ellipse", "Circle / Oval Zone"),
                            ("polygon", "Custom Straight-Line Shape"),
                            ("polyline", "Straight-Line Path"),
                        ],
                        default="box",
                        max_length=20,
                    ),
                ),
                ("color", models.CharField(default="#38BDF8", max_length=16)),
                ("dashed", models.BooleanField(default=True)),
                ("fill_opacity", models.FloatField(default=0.07)),
                ("position_x", models.FloatField(default=0)),
                ("position_y", models.FloatField(default=0)),
                ("width", models.FloatField(default=320)),
                ("height", models.FloatField(default=240)),
                ("points_json", models.TextField(blank=True, default="[]")),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                (
                    "technology",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="blocks",
                        to="core.technology",
                    ),
                ),
            ],
            options={
                "ordering": ["id"],
            },
        ),
    ]
