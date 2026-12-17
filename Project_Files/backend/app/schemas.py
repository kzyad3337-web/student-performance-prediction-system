from datetime import datetime
from typing import Literal
from pydantic import BaseModel, Field, ConfigDict


class StudentIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    student_code: str = Field(min_length=1, max_length=40)
    course: Literal["Math", "Portuguese"] = "Math"
    school: Literal["GP", "MS"] = "GP"
    sex: Literal["F", "M"] = "F"
    age: int = Field(ge=15, le=22)
    address: Literal["U", "R"] = "U"
    famsize: Literal["LE3", "GT3"] = "GT3"
    pstatus: Literal["T", "A"] = "T"
    medu: int = Field(default=2, ge=0, le=4)
    fedu: int = Field(default=2, ge=0, le=4)
    mjob: Literal["teacher", "health", "services", "at_home", "other"] = "other"
    fjob: Literal["teacher", "health", "services", "at_home", "other"] = "other"
    reason: Literal["home", "reputation", "course", "other"] = "course"
    guardian: Literal["mother", "father", "other"] = "mother"
    traveltime: int = Field(default=1, ge=1, le=4)
    studytime: int = Field(default=2, ge=1, le=4)
    failures: int = Field(default=0, ge=0, le=4)
    schoolsup: bool = False
    famsup: bool = True
    paid: bool = False
    activities: bool = False
    nursery: bool = True
    higher: bool = True
    internet: bool = True
    romantic: bool = False
    famrel: int = Field(default=4, ge=1, le=5)
    freetime: int = Field(default=3, ge=1, le=5)
    goout: int = Field(default=3, ge=1, le=5)
    dalc: int = Field(default=1, ge=1, le=5)
    walc: int = Field(default=1, ge=1, le=5)
    health: int = Field(default=3, ge=1, le=5)
    absences: int = Field(default=0, ge=0, le=93)
    g1: int = Field(default=10, ge=0, le=20)
    g2: int = Field(default=10, ge=0, le=20)


class Student(StudentIn):
    id: str
    source: str = "manual"
    g3: int | None = None
    created_at: datetime
    updated_at: datetime


class Prediction(BaseModel):
    id: str
    student_id: str
    student_code: str
    course: str
    model_name: str
    pass_probability: float
    classification: Literal["pass", "at_risk"]
    threshold: float
    created_at: datetime


class ModelMetric(BaseModel):
    model_name: str
    accuracy: float
    precision: float
    recall: float
    f1_score: float
    train_rows: int
    test_rows: int
    test_size: float
    threshold: float
    evaluated_at: datetime
