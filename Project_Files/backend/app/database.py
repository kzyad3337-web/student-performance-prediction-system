from motor.motor_asyncio import AsyncIOMotorClient
from app.config import settings

client: AsyncIOMotorClient | None = None
db = None


async def connect() -> None:
    global client, db
    client = AsyncIOMotorClient(settings.mongodb_uri, serverSelectionTimeoutMS=3000)
    await client.admin.command("ping")
    db = client[settings.mongodb_database]
    await db.students.create_index("student_code", unique=True)
    await db.students.create_index([("course", 1), ("source", 1)])
    await db.predictions.create_index([("created_at", -1)])
    await db.predictions.create_index([("student_id", 1), ("created_at", -1)])
    await db.model_metrics.create_index([("evaluated_at", -1)])


async def close() -> None:
    if client:
        client.close()
