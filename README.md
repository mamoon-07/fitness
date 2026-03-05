# Adaptive Fitness Planner (Node + FastAPI + React)

This project implements:
- Profile-based weekly workout generation with `exercise + sets + reps + rest`
- Bodyweight-only programming (no external weight required in generated plans)
- Exercise volume scaling based on daily available workout time
- Persistent storage with SQLite so data remains after refresh/restart until deleted
- React calendar UI with drag-and-drop plan editing
- `Done` tracking for completed workout days, with completed-day history
- Skip-day rescheduling to weekend (Saturday/Sunday) automatically

## Architecture

- `backend-node`: Node.js + Express API, SQLite persistence, bodyweight plan engine
- `ml-service`: FastAPI service (optional extension layer)
- `frontend`: React + Vite calendar UI

## Run Locally

### 1) Start ML service

```bash
cd ml-service
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Important for Windows: TensorFlow wheels are currently reliable on Python 3.11/3.12.
If `pip install -r requirements.txt` tries to compile `numpy` or fails on Python 3.13, use Python 3.11:

```bash
py -3.11 -m venv .venv
.venv\Scripts\activate
python -m pip install --upgrade pip
pip install -r requirements.txt
```

Optional local training script:

```bash
cd ml-service
python train_models.py --input sample_logs.csv --week-start 2026-03-02
```

### 2) Start Node API

```bash
cd backend-node
npm install
npm run dev
```

Optional `.env`:

```bash
ML_BASE_URL=http://127.0.0.1:8000
PORT=4000
```

### 3) Start Frontend

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`.

## Deploy to GitHub + Vercel

### 1) Push project to GitHub

From project root:

```bash
git init
git add .
git commit -m "Initial adaptive fitness planner"
git branch -M main
git remote add origin https://github.com/<your-username>/<your-repo>.git
git push -u origin main
```

### 2) Deploy frontend on Vercel

1. Go to [Vercel](https://vercel.com), click **Add New Project**, import your GitHub repo.
2. Set **Root Directory** to `frontend`.
3. Build settings (auto-detected for Vite):
   - Build Command: `npm run build`
   - Output Directory: `dist`
4. Add env var in Vercel Project Settings:
   - `VITE_API_BASE=https://<your-backend-domain>/api`
5. Deploy.

### 3) Backend hosting note (important)

`backend-node` currently uses SQLite file storage (`backend-node/data/fitness.db`) for persistence.
Serverless platforms (including Vercel serverless functions) do not provide reliable persistent local disk.

For production persistence, run `backend-node` on a stateful host (for example Render/Railway/VM) and keep:

- `npm install`
- `npm run dev` (or `node src/server.js` in production process manager)
- Port `4000` (or your configured `PORT`)

Then set frontend env `VITE_API_BASE` to that backend URL.

### 4) Optional ML service deployment

`ml-service` is optional in current setup. If you re-enable advanced ML endpoints, deploy it separately and expose its URL to backend envs.

## Persistence

All plans/logs are stored in:

- `backend-node/data/fitness.db`

So refreshing the browser does **not** wipe data.  
Data only disappears if deleted via API/UI or if database file is removed.
