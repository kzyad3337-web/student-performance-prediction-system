from contextlib import asynccontextmanager
from datetime import datetime, timezone
from pathlib import Path
from uuid import uuid4
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pymongo.errors import DuplicateKeyError
from app import database
from app.config import settings
from app.ml import FEATURES, predict_student, train_and_compare
from app.schemas import StudentIn


@asynccontextmanager
async def lifespan(app: FastAPI):
    await database.connect()
    yield
    await database.close()


app = FastAPI(title="Student Performance API", version="1.0.0", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=[settings.frontend_origin, "http://localhost:5173", "http://127.0.0.1:5173"],
                   allow_credentials=True, allow_methods=["*"], allow_headers=["*"])


def public(doc: dict) -> dict:
    doc["id"] = str(doc.pop("_id"))
    return doc


def serialize_student(doc: dict) -> dict:
    doc = public(doc)
    return {"id": doc["id"], **{k: v for k, v in doc.items() if k != "id"}}


def get_db():
    if database.db is None:
        raise HTTPException(503, "MongoDB is not connected")
    return database.db


@app.get("/api/health")
async def health():
    db = get_db()
    await db.command("ping")
    return {"status": "ok", "database": "connected"}


@app.get("/api/students")
async def list_students(search: str = "", course: str = "", page: int = Query(1, ge=1),
                        limit: int = Query(25, ge=1, le=100)):
    db = get_db()
    query = {}
    if search:
        query["student_code"] = {"$regex": search, "$options": "i"}
    if course in ("Math", "Portuguese"):
        query["course"] = course
    total = await db.students.count_documents(query)
    cursor = db.students.find(query).sort("updated_at", -1).skip((page - 1) * limit).limit(limit)
    return {"items": [serialize_student(x) async for x in cursor], "total": total, "page": page, "limit": limit}


@app.post("/api/students", status_code=201)
async def create_student(payload: StudentIn):
    db = get_db()
    now = datetime.now(timezone.utc)
    doc = payload.model_dump()
    doc.update({"_id": uuid4().hex, "source": "manual", "created_at": now, "updated_at": now})
    try:
        await db.students.insert_one(doc)
    except DuplicateKeyError:
        raise HTTPException(409, "Student code already exists; choose a unique code.")
    return serialize_student(doc)


@app.put("/api/students/{student_id}")
async def update_student(student_id: str, payload: StudentIn):
    db = get_db()
    values = payload.model_dump()
    values["updated_at"] = datetime.now(timezone.utc)
    try:
        doc = await db.students.find_one_and_update({"_id": student_id}, {"$set": values}, return_document=True)
    except DuplicateKeyError:
        raise HTTPException(409, "Student code already exists; choose a unique code.")
    if not doc:
        raise HTTPException(404, "Student not found")
    return serialize_student(doc)


@app.delete("/api/students/{student_id}", status_code=204)
async def delete_student(student_id: str):
    result = await get_db().students.delete_one({"_id": student_id})
    if result.deleted_count == 0:
        raise HTTPException(404, "Student not found")


@app.get("/api/dashboard")
async def dashboard():
    db = get_db()
    total = await db.students.count_documents({})
    labeled = await db.students.count_documents({"g3": {"$exists": True}})
    predictions = await db.predictions.count_documents({})
    recent = [public(x) async for x in db.predictions.find().sort("created_at", -1).limit(5)]
    pass_count = await db.predictions.count_documents({"classification": "pass"})
    return {"students": total, "labeled_students": labeled, "predictions": predictions,
            "pass_rate": round(pass_count / predictions, 4) if predictions else None,
            "recent_predictions": recent}


@app.get("/api/analytics")
async def analytics():
    db = get_db()
    by_course = await db.students.aggregate([
        {"$match": {"g3": {"$exists": True}}},
        {"$group": {"_id": "$course", "students": {"$sum": 1}, "average_grade": {"$avg": "$g3"},
                    "pass_count": {"$sum": {"$cond": [{"$gte": ["$g3", 10]}, 1, 0]}}}},
        {"$sort": {"_id": 1}},
    ]).to_list(length=None)
    distribution = await db.students.aggregate([
        {"$match": {"g3": {"$exists": True}}},
        {"$bucket": {"groupBy": "$g3", "boundaries": [0, 5, 10, 15, 21], "default": "other",
                      "output": {"count": {"$sum": 1}}}},
    ]).to_list(length=None)
    return {"by_course": by_course, "grade_distribution": distribution}


@app.get("/api/predictions")
async def prediction_history(limit: int = Query(50, ge=1, le=200)):
    db = get_db()
    return [public(x) async for x in db.predictions.find().sort("created_at", -1).limit(limit)]


@app.post("/api/model/train")
async def train_model():
    db = get_db()
    # This is intentionally a MongoDB query. The training workflow never reads a CSV.
    rows = await db.students.find({"g3": {"$exists": True}}, {**{f: 1 for f in FEATURES}, "g3": 1, "_id": 0}).to_list(length=None)
    if not rows:
        raise HTTPException(422, "No labeled students in MongoDB. Import the UCI dataset first.")
    try:
        metrics, winner = train_and_compare(rows, settings.model_path)
    except ValueError as exc:
        raise HTTPException(422, str(exc))
    for result in metrics.values():
        await db.model_metrics.insert_one(result.copy())
    return {"winner": winner, "metrics": list(metrics.values())}


@app.get("/api/model/metrics")
async def model_metrics(limit: int = Query(10, ge=1, le=50)):
    db = get_db()
    return [public(x) async for x in db.model_metrics.find().sort("evaluated_at", -1).limit(limit)]


@app.post("/api/students/{student_id}/predict")
async def predict(student_id: str):
    db = get_db()
    student = await db.students.find_one({"_id": student_id})
    if not student:
        raise HTTPException(404, "Student not found")
    if not Path(settings.model_path).exists():
        raise HTTPException(409, "Train a model using the MongoDB dataset first.")
    result = predict_student(student, settings.model_path)
    record = {"_id": uuid4().hex, "student_id": student_id, "student_code": student["student_code"],
              "course": student["course"], **result, "created_at": datetime.now(timezone.utc)}
    await db.predictions.insert_one(record)
    return public(record)


