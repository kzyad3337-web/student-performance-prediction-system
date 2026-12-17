from datetime import datetime, timezone
from pathlib import Path
import joblib
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import RandomForestClassifier
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, precision_score, recall_score, f1_score
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

FEATURES = ["school", "sex", "age", "address", "famsize", "pstatus", "medu", "fedu",
            "mjob", "fjob", "reason", "guardian", "traveltime", "studytime", "failures",
            "schoolsup", "famsup", "paid", "activities", "nursery", "higher", "internet",
            "romantic", "famrel", "freetime", "goout", "dalc", "walc", "health", "absences", "g1", "g2"]
CATEGORICAL = ["school", "sex", "address", "famsize", "pstatus", "mjob", "fjob", "reason", "guardian",
               "schoolsup", "famsup", "paid", "activities", "nursery", "higher", "internet", "romantic"]
NUMERIC = [c for c in FEATURES if c not in CATEGORICAL]
THRESHOLD = 10


def _pipeline(estimator):
    prep = ColumnTransformer([
        ("num", Pipeline([("impute", SimpleImputer(strategy="median")), ("scale", StandardScaler())]), NUMERIC),
        ("cat", Pipeline([("impute", SimpleImputer(strategy="most_frequent")),
                          ("onehot", OneHotEncoder(handle_unknown="ignore"))]), CATEGORICAL),
    ])
    return Pipeline([("prepare", prep), ("model", estimator)])


def train_and_compare(rows: list[dict], model_path: str) -> tuple[dict, dict]:
    """Train on documents queried from MongoDB, using G3 >= 10 as pass."""
    frame = pd.DataFrame(rows)
    if len(frame) < 40 or "g3" not in frame:
        raise ValueError("At least 40 labeled student documents are required to train and test.")
    frame = frame.dropna(subset=["g3"])
    y = (pd.to_numeric(frame["g3"]) >= THRESHOLD).astype(int)
    X = frame.reindex(columns=FEATURES)
    if y.nunique() != 2 or y.value_counts().min() < 2:
        raise ValueError("The database must contain examples of both pass and at-risk outcomes.")
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y
    )
    candidates = {
        "Logistic Regression": _pipeline(LogisticRegression(max_iter=1500, class_weight="balanced", random_state=42)),
        "Random Forest": _pipeline(RandomForestClassifier(n_estimators=300, min_samples_leaf=2,
                                                            class_weight="balanced", random_state=42)),
    }
    metrics, fitted = {}, {}
    for name, pipeline in candidates.items():
        pipeline.fit(X_train, y_train)
        pred = pipeline.predict(X_test)
        metrics[name] = {
            "model_name": name,
            "accuracy": float(accuracy_score(y_test, pred)),
            "precision": float(precision_score(y_test, pred, zero_division=0)),
            "recall": float(recall_score(y_test, pred, zero_division=0)),
            "f1_score": float(f1_score(y_test, pred, zero_division=0)),
            "train_rows": len(X_train), "test_rows": len(X_test), "test_size": 0.2,
            "threshold": THRESHOLD, "evaluated_at": datetime.now(timezone.utc),
        }
        fitted[name] = pipeline
    winner = max(metrics, key=lambda n: (metrics[n]["f1_score"], metrics[n]["recall"], metrics[n]["accuracy"]))
    target = Path(model_path)
    target.parent.mkdir(parents=True, exist_ok=True)
    temp = target.with_suffix(".tmp")
    joblib.dump({"pipeline": fitted[winner], "model_name": winner, "features": FEATURES,
                 "threshold": THRESHOLD, "trained_at": datetime.now(timezone.utc)}, temp)
    temp.replace(target)
    return metrics, {"model_name": winner, "path": str(target), "train_rows": len(X_train), "test_rows": len(X_test)}


def predict_student(student: dict, model_path: str) -> dict:
    bundle = joblib.load(model_path)
    X = pd.DataFrame([{key: student.get(key) for key in FEATURES}])
    pipe = bundle["pipeline"]
    class_idx = list(pipe.named_steps["model"].classes_).index(1)
    pass_probability = float(pipe.predict_proba(X)[0][class_idx])
    return {"model_name": bundle["model_name"], "pass_probability": pass_probability,
            "classification": "pass" if pass_probability >= 0.5 else "at_risk",
            "threshold": bundle["threshold"]}
