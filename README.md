# ToBeLearned

Personal learning tracker with an interactive React Flow roadmap. React + Vite + Tailwind frontend, Django + DRF backend, SQLite, free GitHub-based backups, one Docker image for Render.com.

```
tobelearned/
├── Dockerfile  entrypoint.sh  docker-compose.yml  render.yaml  .env.example  .gitignore
├── backend/   manage.py, requirements.txt, tobelearned/ (settings, urls, wsgi)
│   └── core/  models, serializers, views, urls, backup.py,
│              management/commands/{seed_data,backup_db,restore_db}.py
└── frontend/  Vite app: src/{App,Workspace,Roadmap,ui}.jsx, api.js
```

## Step 1: Prerequisites
Install Python 3.12+, Node 20+, Git and Docker Desktop. Then `cp .env.example .env` (Windows: `copy`).

## Step 2: Local development (no Docker)
```bash
cd backend
python -m venv .venv && source .venv/bin/activate     # Windows: .venv\Scripts\activate
pip install -r requirements.txt
python manage.py migrate && python manage.py createcachetable
python manage.py seed_data            # demo / demo12345
python manage.py createsuperuser      # optional, for /admin/
python manage.py runserver            # terminal 1, http://localhost:8000
cd ../frontend && npm install && npm run dev   # terminal 2, http://localhost:5173
```
Verify: log in as `demo` → Welcome → **Move to Learn** → click a card (slide-over drawer) → expand icon (full workspace, breadcrumb) → Roadmap tab: hover a node (tooltip), drag nodes, drag between handles to link, click an edge to delete, click a node to edit; add/edit/delete technologies and topics.

## Step 3: Local Docker
```bash
docker-compose up --build
```
Open http://localhost:8000, check http://localhost:8000/api/health/ (`{"status":"ok"}`). Create/seed data (`docker-compose exec app python manage.py seed_data`), run `docker-compose restart`, confirm data remains (stored in `./data`).

## Step 4: Private GitHub backup repo
1. GitHub → New repository → name `tobelearned-backup`, **Private**, add a README so it has a `main` branch.
2. Settings → Developer settings → Fine-grained tokens → generate; Repository access: only that repo; Permissions: **Contents: Read and write**.
3. In `.env`: `GITHUB_BACKUP_REPO=yourname/tobelearned-backup`, `GITHUB_TOKEN=github_pat_...`.
4. Test: `python manage.py backup_db` (a commit `Backup: YYYY-MM-DD HH:MM UTC` appears). Then delete `data/db.sqlite3` and run `python manage.py restore_db` — it comes back. Backups are integrity-checked before pushing.

## Step 5: Deploy to Render
1. Push this project to a GitHub repo (the app repo, not the backup repo). `.env` is git-ignored.
2. Render → New → Blueprint → select the repo (uses `render.yaml`), or New → Web Service → Runtime Docker.
3. Set env vars: `SECRET_KEY`, `DEBUG=False`, `ALLOWED_HOSTS=.onrender.com`, `DB_DIR=/data`, `GITHUB_BACKUP_REPO`, `GITHUB_TOKEN`, `BACKUP_CRON_SECRET`.
4. Free tier has no disk: every boot restores the latest backup from GitHub automatically. Paid plan: uncomment the `disk` block (mount `/data`).
5. Open the URL, check `/api/health/`, register a user (or run `seed_data` from Render Shell on paid plans).

Free tier note: data written after the last backup is lost if the service restarts. Back up often (Step 6).

## Step 6: Free cron jobs (cron-job.org)
- Keep-alive: new cronjob → URL `https://YOUR-APP.onrender.com/api/health/` → every 14 minutes.
- Daily backup: new cronjob → URL `https://YOUR-APP.onrender.com/api/backup/cron/` → daily (hourly is safer on free tier), Advanced: method **POST**, header `X-Backup-Secret: <BACKUP_CRON_SECRET>`.

## Troubleshooting
- **Blank page / 404 on assets in Docker:** ensure the build copied `dist` to `backend/frontend_dist` (check `docker build` logs).
- **CORS errors:** none in production (same origin). In dev use the Vite proxy (`localhost:5173`), not port 8000 directly.
- **Backup fails with `git clone` error:** check the repo name, token expiry, and that the token has Contents read/write on that repo.
- **`database is locked`:** keep Gunicorn workers at 2 (SQLite allows one writer); the backup uses SQLite's backup API, so it is lock-safe.
- **CSRF/400 on Render:** include `.onrender.com` in `ALLOWED_HOSTS`.


git init && git add . && git commit -m "WeLearn"
git branch -M main
git remote add origin https://github.com/mahanthileelakrishnaprasad-alt/welearn
git push -u origin main