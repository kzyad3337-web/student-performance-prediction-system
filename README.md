# Student Performance Prediction System

A database-integrated student analytics and outcome-risk prediction project. The application uses React, FastAPI, MongoDB, and a scikit-learn pipeline trained from records queried from MongoDB.

## Project contents

- `Project_Files/` — runnable application source, Docker Compose configuration, and setup instructions.
- `Documentation/` — database design, architecture, evaluation evidence, and demo checklist.
- `Architecture/` — editable Mermaid and SVG diagrams plus a PNG rendering.
- `Database_Data/` — sample MongoDB export and restore instructions.
- `Demo/` — run sheet and checklist for capturing genuine screenshots and a recording.

Academic reports and student-specific submission documents remain in the local delivery folder and are excluded from this public repository.

## Run locally with Docker

Start Docker Desktop, then from `Project_Files/` run:

```powershell
docker compose up -d --build
docker compose exec api python scripts/seed_uci.py
```

Open the app at <http://localhost:5173> and the API at <http://localhost:8000/docs>. The importer fetches the UCI Student Performance dataset and stores 1,044 course records in MongoDB. Training reads labeled records from MongoDB; it does not use a CSV as the training database.

See [`Project_Files/README.md`](Project_Files/README.md) for local setup and feature details. Historical test evidence is in [`Documentation/test-results.md`](Documentation/test-results.md); it records a prior run and must not be treated as a test of the current machine.

## Prediction definition

The target is pass when the observed final grade `G3` is at least 10 out of 20. Inputs include `G1` and `G2`, so this is a prediction after the second grading period, not a beginning-of-year forecast. Results are intended to support academic review.

## Data source

Cortez, P. (2008). *Student Performance* [Dataset]. UCI Machine Learning Repository. <https://doi.org/10.24432/C5TG7T>. CC BY 4.0.
