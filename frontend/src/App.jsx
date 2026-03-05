import { useEffect, useMemo, useState } from "react";
import {
  deletePlanItem,
  generatePlan,
  getPlan,
  getProfile,
  markDayDone,
  movePlanItem,
  skipDayToWeekend
} from "./api";

const DAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function getWeekStartISO(date = new Date()) {
  const d = new Date(date);
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return d.toISOString().slice(0, 10);
}

function addDays(iso, days) {
  const d = new Date(iso);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function deriveCompletedDays(planItems) {
  const grouped = planItems.reduce((acc, item) => {
    if (!acc[item.date]) acc[item.date] = [];
    acc[item.date].push(Number(item.completed || 0));
    return acc;
  }, {});
  return Object.keys(grouped)
    .filter((date) => grouped[date].every((value) => value === 1))
    .sort();
}

export default function App() {
  const [userId, setUserId] = useState(() => localStorage.getItem("fitness_user_id") || "demo-user");
  const [weekStart, setWeekStart] = useState(() => localStorage.getItem("fitness_week_start") || getWeekStartISO());
  const [items, setItems] = useState([]);
  const [completedDays, setCompletedDays] = useState([]);
  const [forecast, setForecast] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  const [profile, setProfile] = useState({
    age: 22,
    gender: "Male",
    level: "Basic",
    goals: "Build muscles and lose fat",
    dailyMinutes: 45,
    dreamBody: "Athlete"
  });

  const weekDays = useMemo(
    () => DAY_LABELS.map((label, i) => ({ label, date: addDays(weekStart, i) })),
    [weekStart]
  );

  async function refreshPlan() {
    setLoading(true);
    setError("");
    try {
      const plan = await getPlan(userId, weekStart);
      setItems(plan);
      setCompletedDays(deriveCompletedDays(plan));
    } catch (e) {
      setError(String(e.message || e));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refreshPlan();
  }, [userId, weekStart]);

  useEffect(() => {
    localStorage.setItem("fitness_user_id", userId);
  }, [userId]);

  useEffect(() => {
    localStorage.setItem("fitness_week_start", weekStart);
  }, [weekStart]);

  useEffect(() => {
    async function loadProfile() {
      try {
        const saved = await getProfile(userId);
        if (saved) {
          setProfile({
            age: saved.age || 22,
            gender: saved.gender || "Male",
            level: saved.level || "Basic",
            goals: saved.goals || "Build muscles and lose fat",
            dailyMinutes: saved.daily_minutes || 45,
            dreamBody: saved.dream_body || "Athlete"
          });
        }
      } catch (_err) {
        // Keep defaults when no saved profile exists.
      }
    }
    loadProfile();
  }, [userId]);

  async function handleGenerate() {
    setLoading(true);
    setError("");
    setInfo("");
    try {
      const result = await generatePlan(userId, weekStart, profile);
      setItems(result.items);
      setCompletedDays(deriveCompletedDays(result.items));
      setForecast(result.forecast);
      setInfo("Bodyweight weekly plan generated from your profile.");
    } catch (e) {
      setError(String(e.message || e));
    } finally {
      setLoading(false);
    }
  }

  async function onDrop(dayDate, e) {
    e.preventDefault();
    const id = e.dataTransfer.getData("text/plain");
    if (!id) return;
    try {
      await movePlanItem(id, dayDate);
      await refreshPlan();
    } catch (err) {
      setError(String(err.message || err));
    }
  }

  async function handleDeleteItem(id) {
    try {
      await deletePlanItem(id);
      await refreshPlan();
    } catch (err) {
      setError(String(err.message || err));
    }
  }

  async function handleDayDone(date) {
    try {
      setInfo("");
      await markDayDone(userId, weekStart, date);
      await refreshPlan();
      setInfo(`Workout marked done for ${date}.`);
    } catch (err) {
      setError(String(err.message || err));
    }
  }

  async function handleDaySkip(date) {
    try {
      setInfo("");
      const result = await skipDayToWeekend(userId, weekStart, date);
      await refreshPlan();
      setInfo(`Skipped day moved to weekend (${result.movedTo}).`);
    } catch (err) {
      setError(String(err.message || err));
    }
  }

  return (
    <div className="app-shell">
      <div className="app">
        <header className="hero">
          <h1>Adaptive Fitness Planner</h1>
        </header>

        <section className="panel">
          <h2>User Fitness Profile</h2>
          <div className="toolbar">
            <label className="field">
              <span>Age</span>
              <input
                type="number"
                min="12"
                max="90"
                value={profile.age}
                onChange={(e) => setProfile((p) => ({ ...p, age: Number(e.target.value) }))}
              />
            </label>
            <label className="field">
              <span>Gender</span>
              <select value={profile.gender} onChange={(e) => setProfile((p) => ({ ...p, gender: e.target.value }))}>
                <option>Male</option>
                <option>Female</option>
                <option>Other</option>
              </select>
            </label>
            <label className="field">
              <span>Workout Level</span>
              <select value={profile.level} onChange={(e) => setProfile((p) => ({ ...p, level: e.target.value }))}>
                <option>Basic</option>
                <option>Intermediate</option>
                <option>Advanced</option>
              </select>
            </label>
            <label className="field">
              <span>Daily Time (minutes)</span>
              <input
                type="number"
                min="15"
                max="180"
                value={profile.dailyMinutes}
                onChange={(e) => setProfile((p) => ({ ...p, dailyMinutes: Number(e.target.value) }))}
              />
            </label>
            <label className="field">
              <span>Goal</span>
              <input value={profile.goals} onChange={(e) => setProfile((p) => ({ ...p, goals: e.target.value }))} />
            </label>
            <label className="field">
              <span>Dream Body</span>
              <input
                value={profile.dreamBody}
                onChange={(e) => setProfile((p) => ({ ...p, dreamBody: e.target.value }))}
                placeholder="Athlete, bodybuilder, slim"
              />
            </label>
          </div>
        </section>

        <section className="panel">
          <h2>Plan Controls</h2>
          <div className="toolbar">
            <label className="field">
              <span>User ID</span>
              <input value={userId} onChange={(e) => setUserId(e.target.value)} />
            </label>
            <label className="field">
              <span>Week Start</span>
              <input type="date" value={weekStart} onChange={(e) => setWeekStart(e.target.value)} />
            </label>
            <button className="primary-btn" onClick={handleGenerate} disabled={loading}>
              Generate Adaptive Plan
            </button>
          </div>
          <p className="panel-note">
            Generated plans are bodyweight-only and scale exercise count based on your available daily time.
          </p>
        </section>

        {forecast && (
          <section className="forecast">
            <h2>Load Forecast</h2>
            <p>
              <strong>Predicted Weekly Load:</strong> {forecast.predictedWeeklyLoad}
            </p>
            <p>
              <strong>Overtraining Risk:</strong> {forecast.overtrainingRisk ? "Yes" : "No"}
            </p>
            <p>{forecast.message}</p>
          </section>
        )}

        {error && <p className="error">{error}</p>}
        {info && <p className="info">{info}</p>}
        {loading && <p className="loading">Syncing data...</p>}

        <section className="panel">
          <h2>Completed Workout Days</h2>
          {completedDays.length === 0 ? <p className="panel-note">No completed days yet for this week.</p> : null}
          <div className="completed-days">
            {completedDays.map((date) => (
              <span className="completed-pill" key={date}>
                {date}
              </span>
            ))}
          </div>
        </section>

        <div className="calendar">
          {weekDays.map((day) => (
            <div
              key={day.date}
              className="day-column"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => onDrop(day.date, e)}
            >
              <h4>{day.label}</h4>
              <small>{day.date}</small>
              <div className="day-actions">
                <button className="day-done-btn" onClick={() => handleDayDone(day.date)}>
                  Done
                </button>
                <button className="day-skip-btn" onClick={() => handleDaySkip(day.date)}>
                  Skip to Weekend
                </button>
              </div>
              {completedDays.includes(day.date) ? <span className="completed-tag">Completed</span> : null}
              {items
                .filter((item) => item.date === day.date)
                .map((item) => (
                  <div
                    className="card"
                    key={item.id}
                    draggable
                    onDragStart={(e) => e.dataTransfer.setData("text/plain", String(item.id))}
                  >
                    <div className="card-title">{item.exercise}</div>
                    <div className="card-meta">
                      {item.sets} x {item.reps} - Rest {item.rest_seconds}s - Intensity {item.intensity}
                    </div>
                    <small>
                      {item.notes}
                      {item.rescheduled ? " | Rescheduled to weekend" : ""}
                    </small>
                    <button className="delete-btn" onClick={() => handleDeleteItem(item.id)}>
                      Delete
                    </button>
                  </div>
                ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
