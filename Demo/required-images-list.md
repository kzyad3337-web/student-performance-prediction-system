# Genuine Application Capture Checklist

No screenshots have been fabricated or retouched. The local React server runs in the project environment, but the Edge/browser automation environment could not reach its loopback URL. Capture these screens after running the project locally in a browser that can reach the server:

1. **Dashboard** — database-connected badge, real student count, actual model score, and saved prediction trend.
2. **Student roster** — a page of actual UCI records, course filter, and previous-period grades.
3. **Add/edit student form** — the actual live form with its fields populated; do not show personal information.
4. **Prediction history** — the genuine UCI example `UCI-MAT-0001`, Random Forest classification, pass probability, and timestamp.
5. **Analytics** — grade distribution and course summary returned from MongoDB.
6. **Model performance** — actual model comparison table, 835/209 split, and 10/20 threshold.
7. **API health / docs** — FastAPI health response indicating a connected database (optional appendix evidence).

Use PNG or JPEG captures directly from the live application. Avoid editing chart values, student identifiers, test counts, or the model metrics. The dashboard and detailed metrics should be captured after the model has been trained and the database populated. The application record and metric result used in the final report are in `prediction-example.json` and `test-results.json`.
