"""Idempotently import the official UCI files directly into MongoDB."""
import argparse
import asyncio
import io
import sys
import urllib.request
import zipfile
from datetime import datetime, timezone
from pathlib import Path

import pandas as pd
from motor.motor_asyncio import AsyncIOMotorClient
from pymongo import UpdateOne

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app.config import settings

URL = "https://archive.ics.uci.edu/static/public/320/student+performance.zip"
FIELDS = {
    "Pstatus": "pstatus", "Medu": "medu", "Fedu": "fedu", "Mjob": "mjob", "Fjob": "fjob",
    "Dalc": "dalc", "Walc": "walc", "G1": "g1", "G2": "g2", "G3": "g3",
}
BOOLS = {"schoolsup", "famsup", "paid", "activities", "nursery", "higher", "internet", "romantic"}


def documents(archive_bytes: bytes):
    with zipfile.ZipFile(io.BytesIO(archive_bytes)) as outer:
        inner_name = next((n for n in outer.namelist() if n.rsplit("/", 1)[-1] == "student.zip"), None)
        if not inner_name:
            raise ValueError("The downloaded UCI archive did not contain student.zip.")
        zf = zipfile.ZipFile(io.BytesIO(outer.read(inner_name)))
        names = {n.rsplit("/", 1)[-1]: n for n in zf.namelist()}
        for course, file_name, prefix in [("Math", "student-mat.csv", "MAT"),
                                          ("Portuguese", "student-por.csv", "POR")]:
            frame = pd.read_csv(zf.open(names[file_name]), sep=";")
            frame = frame.rename(columns=FIELDS)
            for col in BOOLS:
                frame[col] = frame[col].map({"yes": True, "no": False})
            frame = frame.where(pd.notna(frame), None)
            for idx, row in enumerate(frame.to_dict(orient="records"), 1):
                row["student_code"] = f"UCI-{prefix}-{idx:04d}"
                row["_id"] = row["student_code"]
                row["course"] = course
                row["source"] = "uci_student_performance"
                row["created_at"] = datetime.now(timezone.utc)
                row["updated_at"] = row["created_at"]
                yield row


async def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--url", default=URL)
    args = parser.parse_args()
    request = urllib.request.Request(args.url, headers={"User-Agent": "StudentPerformanceCourseProject/1.0"})
    with urllib.request.urlopen(request, timeout=45) as response:
        payload = response.read()
    client = AsyncIOMotorClient(settings.mongodb_uri, serverSelectionTimeoutMS=5000)
    await client.admin.command("ping")
    collection = client[settings.mongodb_database].students
    await collection.create_index("student_code", unique=True)
    docs = list(documents(payload))
    ops = [UpdateOne({"student_code": doc["student_code"]}, {"$setOnInsert": doc}, upsert=True) for doc in docs]
    if ops:
        result = await collection.bulk_write(ops, ordered=False)
    else:
        result = None
    total = await collection.count_documents({"source": "uci_student_performance"})
    print(f"UCI source: {args.url}")
    print(f"Parsed rows: {len(docs)}; inserted: {result.upserted_count if result else 0}; dataset rows in MongoDB: {total}")
    client.close()


if __name__ == "__main__":
    asyncio.run(main())
