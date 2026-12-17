"""Exercise the running API against its real MongoDB and trained model."""
import json
from pathlib import Path
from uuid import uuid4
import httpx

BASE = "http://127.0.0.1:8000/api"


def main():
    with httpx.Client(base_url=BASE, timeout=60) as client:
        checks = []
        def check(label, condition, detail=""):
            if not condition:
                raise AssertionError(f"FAILED: {label} {detail}")
            checks.append({"check": label, "status": "PASS", "detail": detail})

        response = client.get("/health")
        check("FastAPI-to-MongoDB health", response.status_code == 200 and response.json()["database"] == "connected", response.text)
        dashboard = client.get("/dashboard").json()
        check("Real UCI data loaded from MongoDB", dashboard["students"] == 1044 and dashboard["labeled_students"] == 1044,
              f"students={dashboard['students']}, labeled={dashboard['labeled_students']}")

        trained = client.post("/model/train")
        check("Train/compare on database query", trained.status_code == 200, trained.text)
        results = trained.json()
        check("Both classifiers evaluated", {x["model_name"] for x in results["metrics"]} == {"Logistic Regression", "Random Forest"})
        check("Held-out test metrics present", all(all(k in x and 0 <= x[k] <= 1 for k in ("accuracy", "precision", "recall", "f1_score")) for x in results["metrics"]))
        check("Winner model artifact saved", results["winner"]["path"].endswith("student_risk.joblib"), results["winner"]["path"])

        code = "VERIFY-" + uuid4().hex[:10]
        payload = {"student_code": code, "course": "Math", "age": 17, "g1": 12, "g2": 13,
                   "studytime": 3, "failures": 0, "absences": 1}
        created = client.post("/students", json=payload)
        check("Create student", created.status_code == 201, created.text)
        student_id = created.json()["id"]
        prediction = client.post(f"/students/{student_id}/predict")
        check("Predict student outcome", prediction.status_code == 200, prediction.text)
        prediction_data = prediction.json()
        check("Save prediction to MongoDB", prediction_data["student_id"] == student_id and prediction_data["classification"] in ("pass", "at_risk"), json.dumps(prediction_data))
        check("Return pass probability without a fabricated numeric grade", "predicted_g3" not in prediction_data)
        history = client.get("/predictions").json()
        check("Prediction returned in history", any(x["id"] == prediction_data["id"] for x in history))

        payload["age"] = 18
        updated = client.put(f"/students/{student_id}", json=payload)
        check("Update student", updated.status_code == 200 and updated.json()["age"] == 18, updated.text)
        check("Analytics endpoint", client.get("/analytics").status_code == 200)
        check("Model metrics saved to MongoDB", client.get("/model/metrics").status_code == 200)
        deleted = client.delete(f"/students/{student_id}")
        check("Delete temporary verification student", deleted.status_code == 204)
        check("Prediction history retained after student deletion", any(x["id"] == prediction_data["id"] for x in client.get("/predictions").json()))
        summary = {"checks": checks, "count": len(checks), "model_metrics": results["metrics"], "winner": results["winner"]}
        output_path = Path(__file__).resolve().parents[2] / "docs" / "test-results.json"
        output_path.parent.mkdir(parents=True, exist_ok=True)
        output_path.write_text(json.dumps(summary, indent=2), encoding="utf-8")
        print(json.dumps(summary, indent=2))


if __name__ == "__main__":
    main()
