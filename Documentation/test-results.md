# Live System Verification

Run date: 2026-12-14. The following run was produced by `backend/scripts/verify_live.py` against the running FastAPI service and a real MongoDB server on localhost.

## Database-to-model evaluation

The importer fetched the official UCI archive and inserted 1,044 course records (395 Mathematics and 649 Portuguese) into MongoDB. The model-training endpoint queried MongoDB for records with an observed final grade. It used an 80/20 stratified split (835 train and 209 test rows), fixed `random_state=42`, and compared both classifiers on the same hold-out split. The pass label is `G3 >= 10`.

| Model | Accuracy | Precision | Recall | F1-score | Train / test |
|---|---:|---:|---:|---:|---:|
| Logistic Regression | 89.95% | 95.51% | 91.41% | 93.42% | 835 / 209 |
| Random Forest | 89.95% | 93.29% | 93.87% | 93.58% | 835 / 209 |

Random Forest was selected by the implemented rule: highest F1-score, then recall, then accuracy. These measurements are from the selected hold-out set; they are not cross-validation results. G1 and G2 are included as features. UCI notes that those preceding grades strongly correlate with G3, so these results describe a prediction made after the second grading period rather than an early-year forecast.

## Integration checks

All 16 checks in the final run passed:

1. FastAPI health endpoint reached MongoDB successfully.
2. Dashboard read 1,044 students and 1,044 labeled records from MongoDB.
3. Model training completed from the MongoDB document query.
4. Logistic Regression and Random Forest were both evaluated.
5. All four requested metrics were present and within the 0–1 range.
6. The winning estimator artifact was saved to the configured path.
7. A new student was created through the API.
8. A prediction was generated for that student using the saved pipeline.
9. The prediction was stored in MongoDB with a valid pass/at-risk class.
10. The response returned a pass probability without inventing a numeric final grade.
11. The saved prediction was returned by the history endpoint.
12. The student update endpoint changed the record.
13. The analytics endpoint returned successfully.
14. The model-metrics endpoint returned saved scores.
15. The temporary verification student was deleted successfully.
16. Its prediction remained in history after student deletion, as designed.

The exact structured output and run metrics are retained in `test-results.json`. API and database operations are verified. The browser automation environment could not reach the isolated development server on `127.0.0.1:5173`, so no visual-browser screenshot or recorded demo is claimed in this test result.
