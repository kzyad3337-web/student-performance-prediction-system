# MongoDB Design

## Collections

| Collection | Purpose | Main fields |
|---|---|---|
| `students` | Dataset observations and manually entered roster records | `_id` (string), `student_code` (string), `course` (string), source attributes, `g1`/`g2`/optional `g3` (integers), `source` (string), timestamps (date) |
| `predictions` | Append-only inference history | `_id` (string), `student_id` (string), `student_code` and `course` snapshots, `model_name`, `pass_probability` (double), `classification`, `threshold`, `created_at` |
| `model_metrics` | One row per model and training run | `model_name`, `accuracy`, `precision`, `recall`, `f1_score` (double), train/test counts (integer), `test_size`, threshold and evaluation date |

## Student document

The source has 32 input features used by the model: categorical school, sex, residence, family, parent job, guardian and support fields; integer demographics and study/health/absence fields; and prior grades `g1` and `g2`. Historical UCI observations also contain target `g3`; manual records do not have `g3` until an observed outcome is entered. Manual records are excluded from training until a labeled final grade exists. The `source` field distinguishes `uci_student_performance` from `manual` records.

The imported source row receives a stable string `_id` such as `UCI-MAT-0001`; a manually added record receives a random UUID string. `student_code` is separately unique and user-visible. Codes carry a course prefix in the public UCI import, so a student's Math and Portuguese course records remain distinct. The source provides course rows; those are not asserted to be unique people across subjects.

## Relationships and retention

`predictions.student_id` references `students._id` as an application-level relationship. MongoDB does not enforce a foreign key. The prediction document also snapshots the student code, course and model label so the history remains understandable if a student is later removed. The live verification confirms that this history is retained after a test student is deleted. `model_metrics` is not joined into student documents: independent training runs remain queryable and do not rewrite the roster.

The fitted preprocessing/model pipeline is persisted as a `joblib` artifact on the application filesystem or Docker named volume. MongoDB stores its evaluation metrics and prediction outputs, not the binary estimator itself.

## Indexes

- `students.student_code`: unique, enforcing one visible roster code per course record.
- `students(course, source)`: supports course filters and separating imported data.
- `predictions.created_at` descending: fast newest-first history.
- `predictions(student_id, created_at)` descending: student-specific history queries.
- `model_metrics.evaluated_at` descending: latest training runs first.

## Training query and document model rationale

Training issues one projection query against MongoDB for documents where `g3` exists. Only the feature fields plus `g3` are returned. This avoids transferring profile-only timestamps and avoids reading a CSV for training. Documents naturally preserve each course record as a single observation, which avoids joins between normalized SQL tables in this workflow. Indexing the label/feature projection query could be evaluated for a larger dataset; for the current ~1,000 records, the explicit indexes prioritize the interactive CRUD and history paths and the training read is small enough for an in-memory Pandas frame.

## Data flow

1. The seed script downloads the official ZIP and decodes its nested archive in memory.
2. The importer normalizes source column names and yes/no values, then idempotently upserts documents into `students`.
3. `POST /api/model/train` queries MongoDB for labeled rows, preprocesses in a scikit-learn pipeline, computes test metrics and saves both metrics to MongoDB.
4. `POST /api/students/{id}/predict` reads one saved student document, applies the saved model and inserts the result into `predictions` before returning it.
