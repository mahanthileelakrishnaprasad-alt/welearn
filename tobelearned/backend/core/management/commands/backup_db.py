from django.core.management.base import BaseCommand
from core.backup import run_backup


class Command(BaseCommand):
    help = "Integrity-checked SQLite snapshot pushed to the private GitHub backup repo."

    def handle(self, *a, **kw):
        self.stdout.write(run_backup()["message"])
