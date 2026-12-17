# System Architecture

```mermaid
flowchart LR
  U[User] -->|HTTPS in deployment / HTTP locally| R[React + Vite]
  R -->|JSON REST API| A[FastAPI]
  A -->|MongoDB driver query| D[(MongoDB: students)]
  A -->|labeled records pulled directly| P[Pandas preprocessing]
  P --> M[Scikit-learn pipelines]
  M -->|metrics and saved estimator| A
  A -->|insert prediction record| H[(MongoDB: predictions)]
  A -->|JSON metrics/results| R
  D -->|UCI seed script imports into collection| D
  Q[UCI Student Performance ZIP] -->|one-time dataset import| D
```

The reference deployment runs on one local machine through Docker Compose. MongoDB stores source observations, trained-model metrics, and predictions. FastAPI provides the JSON REST interface. Training reads labeled documents from the `students` collection and never reads the source CSV at training time. Prediction requests load the trained scikit-learn pipeline, then persist the output in `predictions` before returning it to React. The UCI files are only parsed once by the import command to populate MongoDB.

Local demo uses HTTP; a public deployment should terminate HTTPS at a reverse proxy and restrict CORS and database credentials.
