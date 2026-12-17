# Student Performance Prediction System

A local-first academic analytics app built with React, FastAPI, MongoDB, Pandas, NumPy and scikit-learn.

## Start the full stack with Docker

Requirements: Docker Desktop with the Docker Engine running, Node/npm for the frontend development workflow (or use the `web` Compose service), and an internet connection for the one-time UCI import.

```powershell
docker compose up -d --build
docker compose exec api python scripts/seed_uci.py
```

Open the app at <http://localhost:5173> and the interactive API reference at <http://localhost:8000/docs>. The seed command downloads the official UCI ZIP, parses its two course files in memory, and inserts the 1,044 course records into MongoDB. The model never reads a CSV; training queries labeled MongoDB documents directly. First-time training is available in the Model Performance page.

To shut services down while preserving MongoDB and model data, run:

```powershell
docker compose down
```

To remove the local Docker data volumes as well, run `docker compose down -v`. This removes the local MongoDB and trained-model data.

## Run without Docker

Install MongoDB Community Server 7 or newer and start `mongod` on `localhost:27017`. Then open two PowerShell windows:

**Backend** (from the `backend` folder):

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python scripts/seed_uci.py
python -m uvicorn app.main:app --reload --port 8000
```

**Frontend** (from the `frontend` folder):

```powershell
npm ci
npm run dev
```

The API reads `MONGODB_URI`, `MONGODB_DATABASE`, `MODEL_PATH` and `FRONTEND_ORIGIN` from the environment. Defaults are suitable for the commands above. For example:

```powershell
$env:MONGODB_URI = 'mongodb://localhost:27017'
$env:MONGODB_DATABASE = 'student_performance'
```

## Features

- Dashboard with database totals, saved-prediction rate, and latest measured model accuracy.
- Student create, list, search, edit and delete operations connected to MongoDB.
- Per-student pass-risk predictions generated from the saved scikit-learn pipeline and written to prediction history.
- Analytics from MongoDB aggregation queries, including grade bands and course summaries.
- Logistic Regression and Random Forest comparison on the same stratified 80/20 hold-out split.
- Evaluation history with Accuracy, Precision, Recall and F1-score stored in MongoDB.

## Prediction definition

The target is **Pass** when a historical final grade (`G3`) is at least 10 out of 20, and **At risk** otherwise. The model returns an estimated pass probability and its binary class. This dataset has first- and second-period grades (`G1`, `G2`) as input features; it predicts after the second period rather than acting as a beginning-of-year forecast. The result is decision support for academic review, not a standalone student decision.

## Database design and test evidence

See [`../Documentation/database-design.md`](../Documentation/database-design.md), [`../Documentation/architecture.md`](../Documentation/architecture.md), and [`../Documentation/test-results.json`](../Documentation/test-results.json). The live integration verification script is `backend/scripts/verify_live.py`; run it while MongoDB and the API are active:

```powershell
python scripts/verify_live.py
```

## Data source

Cortez, P. (2008). *Student Performance* [Dataset]. UCI Machine Learning Repository. <https://doi.org/10.24432/C5TG7T>. CC BY 4.0. The repository also cites Cortez and Silva's associated 2008 paper and software documentation in the academic report.

## Submission note

The public GitHub repository is <https://github.com/kzyad3337-web/student-performance-prediction-system>. Keep student-specific report files and credentials out of the public repository. The Medium article is a draft; publication and email submission have not been performed.
