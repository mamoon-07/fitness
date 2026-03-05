from typing import List

from pydantic import BaseModel


class WorkoutLog(BaseModel):
    date: str
    exercise: str
    sets: int
    reps: int
    load: float
    perceived_difficulty: float = 0.0
    completed: int = 1


class PlanItem(BaseModel):
    date: str
    exercise: str
    sets: int
    reps: int
    restSeconds: int
    intensity: float
    notes: str = ""


class Forecast(BaseModel):
    predictedWeeklyLoad: float
    overtrainingRisk: bool
    message: str


class RecommendRequest(BaseModel):
    logs: List[WorkoutLog]
    week_start: str


class RecommendResponse(BaseModel):
    planItems: List[PlanItem]
    forecast: Forecast
