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

## What's New in v2.0 (Hybrid Roadmap & Mobile Studio)
- **Outline | Map Dual View:** Defaults to collapsible Outline Mode on phones (`< 768px`) with branch progress badges (`3/7`) and Map Mode on desktop, staying 100% synced.
- **Single Hybrid Map Canvas:** Mix Top-Down Trees, Left-to-Right Flows, Vertical Timeline Spines (trunk + junction dots), Multi-Branches, and Radial Mind-Map Hubs inside a single roadmap via 4-side handles and the `+` Spawn & Arrange Branch menu.
- **Per-Link & Default Styles:** Switch between Curved, Step (right-angle), and Straight connectors, toggle Animated Dashed lines, and double-click any edge to add/edit labels.
- **Docked Notes Panel & Mobile Bottom Sheet:** 400px right-side panel on desktop / 85vh bottom sheet on mobile with `Write | Preview` Markdown, syntax-highlighted code blocks, debounced auto-save, and a dedicated `Resources` link manager.
- **Power Study Features:** `Tab`/`Enter` mind-map shortcuts, Drag-to-Spawn, `Shift+Drag` subtree moves, collapsible `+N` branches, `Ctrl+K` quick search, `Ctrl+Z`/`Ctrl+Y` Undo/Redo, Markdown Outline Import/Export (`.md`), `?` shortcut cheat-sheet, and mobile Pan-Lock + Tap-to-Connect.
- **Database Migration:** Includes additive migration `0003_roadmap_hybrid_fields.py` (automatically applied by `entrypoint.sh` on startup; 100% compatible with existing GitHub SQLite backups).

## What's New in v2.1 (Studio Polish, Subtree Drag & Multi-Parent DAG)
- **Move Parent + Children Together by Default:** Dragging any parent node automatically moves all of its child and descendant nodes while preserving their exact relative positions (hold `Alt` or toggle `Move With Children` off to move a single node independently).
- **Touchpad Gestures:** Two-finger trackpad scroll pans freely across the canvas (`panOnScroll` free mode), while two-finger pinch smoothly zooms in and out.
- **Luminous Gradient Cables & Blueprint Map Canvas:** Dual-layer neon SVG gradient cables transition from parent status color to child status color with traveling energy pulse beads, set over a deep-space studio blueprint grid + dot matrix backdrop.
- **Direct Add Topic Dialog & Multi-Parent Linking:** Clicking `+ Add Node`, `+ Add Child`, `+ Timeline Step`, or Drag-to-Spawn opens a details dialog immediately with multi-parent selection so any topic can connect from multiple parent nodes (also editable anytime inside the Notes Panel).
- **Premium Studio UI Overhaul:** Redesigned Login/Register showcase screen, Welcome Back launchpad with atmospheric background & quick-jump pills, and an executive Dashboard with a 4-column KPI strip, proportional mastery bars, and 1-click Map launch buttons.

## What's New in v2.2 (Fast Studio + Persistent Drag Fix + Left/Right Timeline)
- **Fixed Node Position Persistence & Zero-Jump Delete:** Fixed a React 18 batching bug in `onNodeDragStop` that prevented manually dragged node positions from saving to SQLite. Node drags now persist immediately (with a live `Saving… / Saved` indicator), and deleting a node or edge updates in place without ever rearranging remaining nodes.
- **Left, Right & Alternating Timeline Spines:** Added `Timeline (L & R)` alternating center-spine layout plus `Timeline Left` and `Timeline Right` modes (migration `0004_topic_spine_left.py` adds `spine-left` choice).
- **1-Click Remove & Flip Timeline:** Click or hover any timeline milestone dot to flip sides (`Left ↔ Right`) or remove the timeline marker (`×`), use `Remove Timeline` / `Flip Side` in the Quick Popup or Notes Panel, or clear timeline markers across a whole branch or map without moving nodes.
- **Faster Canvas Actions:** Added direct Delete button in the Quick Popup, `Delete`/`Backspace` keyboard shortcut, mobile `Move With Children` toggle, and preserved all `welearn-v2-fast` performance optimizations (3-query dashboard, gzip, lazy-loaded Roadmap, memoized nodes/edges, RAF branch dragging, outward-only mobile handle hit areas).

## What's New in v2.3 (Unified Timeline Trunk, Add-Timeline on Any Line & Studio Animations)
- **Unified Continuous Timeline Line:** Timeline edges now render a crisp vertical (or horizontal) SVG trunk passing dead-center through every glowing milestone circle (for Right, Left, and alternating L & R timelines), eliminating double lines and gaps.
- **Click Any Line → Add / Remove Timeline & Insert Step:** Clicking any connection line opens the upgraded Connection & Timeline popover with 1-click **Add Timeline / Remove Timeline**, **Insert Step** (splits `A → B` into `A → New Step → B` in place), 5 line shapes (`Auto | Curve | Step | Line | Spine`), live energy animation toggle, and label editing. Hovering any milestone dot also exposes quick `+` (insert) and `×` (remove timeline) buttons.
- **Fixed Energy Cable Animations on Large Maps:** Raised the big-map gradient threshold from 30 to 80 edges and energy spark beads up to 60 edges, and ensured the **Animated Energy Cables** toggle is never silently disabled on 30+ node roadmaps.
- **Studio-Wide GPU Animations & Header Mastery Bar:** Added animated SVG preview cables on Login, animated shimmer progress bars, smooth draw-in progress rings on Dashboard cards, live status beacons, search-jump sonar ping, topic completion celebration pulse, and a live mastery progress bar in the Roadmap header — while still pausing canvas motion during active pan/zoom/drag for 60fps fluidity.

## What's New in v2.4 (7 Node Shapes, Group Blocks, Straight-Line Polygons & Mastery Guide)
- **7 Distinct Node Shapes + Custom Accent Colors:** Choose between `Rectangle`, `Pill`, `Circle` (great for compact `EX` examples), `Hexagon`, `Diamond`, `Bevel`, and `Sticky Note` per node or apply a shape & color to an entire branch in 1 click via the `+` Branch Studio menu.
- **Multi-Node Group Blocks & Straight-Line Shape Drawing:** Group multiple topics into labeled resizable blocks (e.g. `PROXY`), oval zones, 1-click **Wrap Branch in Block**, or click **Block / Draw → Draw Straight-Line Shape** to plot custom straight-line polygons and dividers around any cluster of nodes. Dragging a block moves all enclosed topics together (hold `Alt` to move the block alone).
- **Upward Timeline Layout:** Added `Timeline Upward` alongside `Timeline Right`, `Timeline Left`, and `Timeline (L & R)` in `Links & Style` and branch layouts.
- **Complete Map Mastery Guide (`?`):** Upgraded the `?` button into a 4-tab interactive guide (`1. Start Here`, `2. Shapes & Blocks`, `3. Flows & Timelines`, `4. Shortcuts & Mastery`) covering everything from first node creation to mastering complex system maps.
- **Database Migration (`0005_shapes_and_blocks.py`):** Adds `Topic.node_shape`, `Topic.node_color`, and the `RoadmapBlock` model (`/api/technologies/<tech_id>/blocks/`). Applies automatically on boot via `entrypoint.sh` and remains 100% compatible with GitHub SQLite backups.
