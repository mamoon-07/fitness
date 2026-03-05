from fastapi import FastAPI

from .models import RecommendRequest, RecommendResponse
from .training import build_adaptive_plan

app = FastAPI(title="Fitness ML Service", version="1.0.0")


@app.get("/health")
def health():
    return {"ok": True}


@app.post("/recommend", response_model=RecommendResponse)
def recommend(req: RecommendRequest):
    payload = build_adaptive_plan(req.logs, req.week_start)
    return RecommendResponse(**payload)
