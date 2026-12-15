# Generated for WeLearn v2.2 (Left & Right Timeline Spine)

from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("core", "0003_roadmap_hybrid_fields"),
    ]

    operations = [
        migrations.AlterField(
            model_name="topic",
            name="node_style",
            field=models.CharField(
                blank=True,
                choices=[
                    ("default", "Default"),
                    ("spine", "Timeline Spine (Right)"),
                    ("spine-left", "Timeline Spine (Left)"),
                    ("hub", "Radial Hub"),
                ],
                default="default",
                max_length=20,
            ),
        ),
    ]
