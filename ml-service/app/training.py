from __future__ import annotations

from collections import defaultdict
from datetime import datetime, timedelta
from typing import Any, Dict, List

EXERCISE_TEMPLATE = [
    {"day_offset": 0, "exercise": "Back Squat", "sets": 4, "reps": 6, "rest": 120, "intensity": 0.78},
    {"day_offset": 1, "exercise": "Bench Press", "sets": 4, "reps": 8, "rest": 90, "intensity": 0.75},
    {"day_offset": 2, "exercise": "Deadlift", "sets": 3, "reps": 5, "rest": 150, "intensity": 0.80},
    {"day_offset": 3, "exercise": "Overhead Press", "sets": 4, "reps": 8, "rest": 90, "intensity": 0.72},
    {"day_offset": 4, "exercise": "Front Squat", "sets": 3, "reps": 6, "rest": 120, "intensity": 0.74},
]

ALTERNATIVES = {
    "Back Squat": "Goblet Squat",
    "Front Squat": "Leg Press",
    "Deadlift": "Romanian Deadlift",
}


def _safe_float(value: Any, default: float = 0.0) -> float:
    try:
        return float(value)
    except Exception:
        return default


def _safe_int(value: Any, default: int = 0) -> int:
    try:
        return int(value)
    except Exception:
        return default


def _parse_date(value: str) -> datetime:
    return datetime.strptime(value, "%Y-%m-%d")


def _session_load(log: Dict[str, Any]) -> float:
    return _safe_int(log.get("sets"), 0) * _safe_int(log.get("reps"), 0) * _safe_float(log.get("load"), 0.0)


def _forecast_weekly_load(logs: List[Dict[str, Any]]) -> Dict[str, Any]:
    if not logs:
        return {
            "predictedWeeklyLoad": 0.0,
            "overtrainingRisk": False,
            "message": "No history yet. Forecast begins after a few sessions.",
        }

    weekly_totals: Dict[str, float] = defaultdict(float)
    for log in logs:
        date = _parse_date(str(log["date"]))
        week_key = (date - timedelta(days=date.weekday())).date().isoformat()
        weekly_totals[week_key] += _session_load(log)

    ordered = [weekly_totals[key] for key in sorted(weekly_totals.keys())]
    if not ordered:
        return {
            "predictedWeeklyLoad": 0.0,
            "overtrainingRisk": False,
            "message": "Insufficient data for forecast.",
        }

    if len(ordered) == 1:
        pred = ordered[0]
    else:
        trend = ordered[-1] - ordered[-2]
        pred = max(0.0, ordered[-1] + trend * 0.5)

    recent_window = ordered[-3:] if len(ordered) >= 3 else ordered
    recent_mean = sum(recent_window) / len(recent_window)
    risk = pred > recent_mean * 1.15 if recent_mean > 0 else False
    message = (
        "Predicted load increase is high; deload or extra recovery is recommended."
        if risk
        else "Load trend looks sustainable."
    )

    return {
        "predictedWeeklyLoad": round(pred, 2),
        "overtrainingRisk": bool(risk),
        "message": message,
    }


def build_adaptive_plan(logs: List[Any], week_start: str) -> Dict[str, Any]:
    normalized_logs = [dict(log) for log in logs]
    struggle_scores: Dict[str, float] = {}
    grouped: Dict[str, List[Dict[str, Any]]] = defaultdict(list)

    for log in normalized_logs:
        grouped[str(log.get("exercise", ""))].append(log)

    for exercise, records in grouped.items():
        if not records:
            continue
        struggle_count = 0
        for record in records:
            completed = _safe_int(record.get("completed"), 1)
            difficulty = _safe_float(record.get("perceived_difficulty"), 0.0)
            if completed == 0 or difficulty >= 8.0:
                struggle_count += 1
        struggle_scores[exercise] = struggle_count / len(records)

    start = _parse_date(week_start)
    plan_items: List[Dict[str, Any]] = []

    for base in EXERCISE_TEMPLATE:
        date = (start + timedelta(days=base["day_offset"])).date().isoformat()
        exercise = base["exercise"]
        sets = int(base["sets"])
        reps = int(base["reps"])
        rest = int(base["rest"])
        intensity = float(base["intensity"])
        notes = "Adaptive recommendation generated."

        struggle_score = struggle_scores.get(exercise, 0.0)
        if struggle_score > 0.35:
            intensity = round(intensity * 0.9, 2)
            rest += 30
            alt = ALTERNATIVES.get(exercise)
            if alt:
                exercise = alt
                notes = "Exercise swapped due to recent struggle trend."
            else:
                notes = "Intensity reduced due to recent struggle trend."

        plan_items.append(
            {
                "date": date,
                "exercise": exercise,
                "sets": sets,
                "reps": reps,
                "restSeconds": rest,
                "intensity": intensity,
                "notes": notes,
            }
        )

    forecast = _forecast_weekly_load(normalized_logs)
    return {"planItems": plan_items, "forecast": forecast}
