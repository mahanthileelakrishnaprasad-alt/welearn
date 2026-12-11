"""SQLite snapshot + integrity check + private-GitHub-repo backup/restore."""
import os
import shutil
import sqlite3
import subprocess
import tempfile
from datetime import datetime, timezone
from pathlib import Path

from django.conf import settings


def db_path():
    return Path(settings.DB_DIR) / "db.sqlite3"


def stamp_path():
    return Path(settings.DB_DIR) / "last_backup.txt"


def last_backup():
    p = stamp_path()
    return p.read_text().strip() if p.exists() else None


def creds():
    r, t = os.environ.get("GITHUB_BACKUP_REPO", ""), os.environ.get("GITHUB_TOKEN", "")
    return (r, t) if r and t else None


def _url(repo, token):
    repo = repo.replace("https://github.com/", "").removesuffix(".git").strip("/")
    return f"https://x-access-token:{token}@github.com/{repo}.git"


def _git(*args, cwd=None):
    p = subprocess.run(["git", "-c", "user.name=ToBeLearned", "-c", "user.email=backup@tobelearned.local", *args],
                       cwd=cwd, capture_output=True, text=True)
    if p.returncode:
        err = p.stderr.replace(os.environ.get("GITHUB_TOKEN", "\0"), "***")
        raise RuntimeError(f"git {args[0]} failed: {err.strip()[:300]}")
    return p.stdout


def snapshot(dest):
    """Atomic, lock-safe copy via sqlite3 backup API, then PRAGMA integrity_check."""
    src, dst = sqlite3.connect(db_path()), sqlite3.connect(dest)
    try:
        src.backup(dst)
        result = dst.execute("PRAGMA integrity_check;").fetchone()[0]
    finally:
        src.close()
        dst.close()
    if result != "ok":
        raise RuntimeError(f"Integrity check failed: {result}")


def run_backup():
    c = creds()
    if not c:
        return {"ok": False, "skipped": True, "message": "GITHUB_BACKUP_REPO / GITHUB_TOKEN not set; backup skipped."}
    with tempfile.TemporaryDirectory() as tmp:
        snap = Path(tmp) / "snapshot.sqlite3"
        snapshot(snap)
        repo = Path(tmp) / "repo"
        _git("clone", _url(*c), str(repo))
        shutil.copy(snap, repo / "db.sqlite3")
        _git("add", "db.sqlite3", cwd=repo)
        now = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
        if _git("status", "--porcelain", cwd=repo).strip():
            _git("commit", "-m", f"Backup: {now}", cwd=repo)
            _git("push", "origin", "HEAD:main", cwd=repo)
    stamp_path().write_text(datetime.now(timezone.utc).isoformat())
    return {"ok": True, "message": "Backup pushed.", "last_backup": last_backup()}


def run_restore():
    if db_path().exists():
        return "Database exists; restore skipped."
    c = creds()
    if not c:
        return "No GitHub credentials; starting with a fresh database."
    with tempfile.TemporaryDirectory() as tmp:
        try:
            _git("clone", "--depth", "1", _url(*c), tmp + "/repo")
        except RuntimeError as e:
            return f"Could not clone backup repo ({e}); starting fresh."
        f = Path(tmp) / "repo" / "db.sqlite3"
        if not f.exists():
            return "Backup repo has no db.sqlite3 yet; starting fresh."
        con = sqlite3.connect(f)
        ok = con.execute("PRAGMA integrity_check;").fetchone()[0] == "ok"
        con.close()
        if not ok:
            return "Backup failed integrity check; starting fresh."
        shutil.copy(f, db_path())
    return "Restored database from GitHub backup."
