from django.core.management.base import BaseCommand
from core.backup import run_restore


class Command(BaseCommand):
    help = "Restore db.sqlite3 from the GitHub backup repo if no local database exists."

    def handle(self, *a, **kw):
        self.stdout.write(run_restore())
