# From MongoDB Records to Student Risk Predictions: A Full-Stack ML Project

*Publication-ready draft. It has not been published to Medium.*

## Why this project

Course projects often show a model score in a notebook and leave the data source outside the application. This project follows each observation through a working database and web app: import real student records into MongoDB, retrieve those records directly for machine-learning training, compare classifiers on a held-out test set, and write new predictions back into the database for the React dashboard.

The source is the UCI Student Performance dataset, collected from two Portuguese secondary schools. Its Math and Portuguese files provide 1,044 course records in total. Each record contains prior-period grades and contextual attributes, with a final grade from zero to twenty as the observed target.

## Application architecture

The React interface talks to a Python FastAPI service through a JSON REST API. FastAPI connects to MongoDB, where the system stores student records, evaluation runs, and prediction history. Pandas and scikit-learn run in the backend. The React app uses Recharts to present outcome summaries and measured model performance.

The dataset importer downloads and parses the official ZIP archive in memory, then upserts the two course files into MongoDB. From that point on, the model-training workflow reads labeled documents from the `students` collection. It does not train from CSV. Predictions are saved as records in `predictions` before the API returns them to the interface.

## What the model predicts

This project treats the task as binary classification. A final grade (`G3`) of at least 10 out of 20 is labeled **Pass**; lower grades are labeled **At risk**. The target definition creates the historical label. At inference time, the model returns a class and estimated pass probability.

The feature set includes `G1` and `G2`, the first- and second-period grades, along with demographic, study, attendance, family, and school-support variables. That means the system is a later-term risk assessment. It is not a beginning-of-year forecast. UCI also warns that G1 and G2 strongly correlate with G3, so they materially influence the result.

## Real hold-out evaluation

Both models were trained and compared using the same stratified 80/20 split: 835 training records and 209 held-out records. The split used random seed 42. The preprocessing pipeline imputes missing numeric and categorical values, scales numeric features, and one-hot encodes categories. No test labels were used to fit the pipeline.

| Model | Accuracy | Precision | Recall | F1-score |
|---|---:|---:|---:|---:|
| Logistic Regression | 89.95% | 95.51% | 91.41% | 93.42% |
| Random Forest | 89.95% | 93.29% | 93.87% | 93.58% |

Random Forest won the configured comparison because its F1-score was highest. The backend saved the evaluation metrics in MongoDB and saved the fitted pipeline as a joblib artifact. These are measured results for one held-out split, not cross-validation estimates. Because prior grades are strong predictors, the high score should be read in that context.

## A database-first workflow

MongoDB stores the student observations as documents because each row is a complete course record and training reads whole records rather than joining multiple tables. A unique index protects visible student codes. Additional indexes support course filtering and newest-first history. Prediction records keep a student code and course snapshot so the result remains intelligible if the roster entry is later removed.

For the current dataset size, retrieving the selected documents into a Pandas DataFrame is small enough to preprocess in memory. The database remains the source of truth; it is not replaced by a CSV during training. The input flow is MongoDB → Pandas → scikit-learn. The output flow returns to MongoDB for both training metrics and individual predictions.

## Interface and evaluation workflow

The dashboard summarizes roster size, saved predictions, and the most recent measured model score. Students can be added, searched, edited, removed, and assessed. Analytics query historical grades from MongoDB, and the model page exposes the classification threshold, test protocol, measured metrics, and training history.

The live API integration run confirmed the MongoDB connection, the 1,044 imported records, both model comparisons, metrics persistence, student create/update/delete, prediction persistence, history retrieval, and analytics responses. The automated browser session could not connect to the local development server, so this draft does not claim a browser-recorded visual demo.

## Limits and next steps

The dataset represents two Portuguese schools and is historical. Its results should not be generalized to other schools or treated as a student's definitive outcome. Future work could add group-based validation, probability calibration, model explainability, school-specific retraining, and a genuinely early-term feature set that omits G1 and G2. Any real-world use should include human review and continued monitoring.

## References

Cortez, P. (2008). *Student Performance* [Dataset]. UCI Machine Learning Repository. https://doi.org/10.24432/C5TG7T

Cortez, P., & Silva, A. M. G. (2008). Using data mining to predict secondary school student performance. *Proceedings of the 5th Annual Future Business Technology Conference*.

UCI Machine Learning Repository. (n.d.). *Student Performance dataset documentation*. https://archive.ics.uci.edu/dataset/320/student
