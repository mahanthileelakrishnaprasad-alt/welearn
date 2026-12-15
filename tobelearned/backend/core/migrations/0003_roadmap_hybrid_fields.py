# Generated for WeLearn v2.0 Hybrid Roadmap

from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("core", "0002_alter_technology_options_technology_order"),
    ]

    operations = [
        migrations.AddField(
            model_name="topic",
            name="node_style",
            field=models.CharField(
                blank=True,
                choices=[("default", "Default"), ("spine", "Timeline Spine"), ("hub", "Radial Hub")],
                default="default",
                max_length=20,
            ),
        ),
        migrations.AddField(
            model_name="topicconnection",
            name="animated",
            field=models.BooleanField(blank=True, default=None, null=True),
        ),
        migrations.AddField(
            model_name="topicconnection",
            name="edge_type",
            field=models.CharField(blank=True, default="default", max_length=20),
        ),
        migrations.AddField(
            model_name="topicconnection",
            name="label",
            field=models.CharField(blank=True, default="", max_length=80),
        ),
        migrations.AddField(
            model_name="topicconnection",
            name="source_handle",
            field=models.CharField(blank=True, default="", max_length=20),
        ),
        migrations.AddField(
            model_name="topicconnection",
            name="target_handle",
            field=models.CharField(blank=True, default="", max_length=20),
        ),
    ]
