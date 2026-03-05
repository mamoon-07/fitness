import "dotenv/config";
import express from "express";
import cors from "cors";
import db from "./db.js";

const app = express();
const PORT = process.env.PORT || 4000;

const BODYWEIGHT_LIBRARY = {
  push: [
    "Push-ups",
    "Decline Push-ups",
    "Diamond Push-ups",
    "Pike Push-ups",
    "Wide Push-ups",
    "Triceps Dips (Chair)",
    "Hindu Push-ups",
    "Pseudo Planche Push-ups",
    "Shoulder Taps",
    "Plank to Push-up"
  ],
  lower: [
    "Bodyweight Squats",
    "Jump Squats",
    "Reverse Lunges",
    "Walking Lunges",
    "Step-ups",
    "Glute Bridges",
    "Single-leg Glute Bridge",
    "Wall Sit",
    "Calf Raises",
    "Bulgarian Split Squats"
  ],
  pullCore: [
    "Superman Hold",
    "Prone Y Raises",
    "Reverse Snow Angels",
    "Bird-Dog",
    "Dead Bug",
    "Plank",
    "Side Plank",
    "Hollow Body Hold",
    "Mountain Climbers",
    "Bicycle Crunches"
  ],
  cardio: [
    "Burpees",
    "High Knees",
    "Jumping Jacks",
    "Skater Jumps",
    "Butt Kicks",
    "Fast Feet",
    "Squat Thrusts",
    "Bear Crawl",
    "Inchworm Walkout",
    "Lateral Shuffle"
  ],
  mobility: [
    "Cat-Cow",
    "Hip Openers",
    "World's Greatest Stretch",
    "Thoracic Rotation",
    "Ankle Mobility Drill",
    "Hamstring Dynamic Stretch"
  ]
};

function addDays(isoDate, offset) {
  const d = new Date(`${isoDate}T00:00:00`);
  d.setDate(d.getDate() + offset);
  return d.toISOString().slice(0, 10);
}

function pickExercises(pool, count, cursor) {
  const selected = [];
  let idx = cursor;
  while (selected.length < count) {
    selected.push(pool[idx % pool.length]);
    idx += 1;
  }
  return { selected, nextCursor: idx };
}

function getLevelConfig(level, dailyMinutes) {
  const normalized = String(level || "Basic").toLowerCase();
  const base = Math.max(8, Math.min(28, Math.round(Number(dailyMinutes || 30) / 3)));
  if (normalized.startsWith("adv")) return { sets: 4, reps: 18, rest: 30, exercisesPerDay: base + 4, intensity: 0.9 };
  if (normalized.startsWith("inter")) return { sets: 3, reps: 14, rest: 35, exercisesPerDay: base + 2, intensity: 0.78 };
  return { sets: 3, reps: 10, rest: 45, exercisesPerDay: base, intensity: 0.65 };
}

function getFocusOrder(goals, dreamBody) {
  const g = String(goals || "").toLowerCase();
  const d = String(dreamBody || "").toLowerCase();
  if (g.includes("lose") || d.includes("slim")) return ["cardio", "lower", "push", "pullCore"];
  if (g.includes("muscle") || d.includes("bodybuilder")) return ["push", "lower", "pullCore", "cardio"];
  if (d.includes("athlete")) return ["lower", "cardio", "push", "pullCore"];
  return ["push", "lower", "pullCore", "cardio"];
}

function buildBodyweightPlan(profile, weekStart) {
  const cfg = getLevelConfig(profile.level, profile.dailyMinutes);
  const focusOrder = getFocusOrder(profile.goals, profile.dreamBody);
  const cursors = { push: 0, lower: 0, pullCore: 0, cardio: 0, mobility: 0 };
  const planItems = [];

  for (let dayOffset = 0; dayOffset < 5; dayOffset += 1) {
    const date = addDays(weekStart, dayOffset);
    const focus = focusOrder[dayOffset % focusOrder.length];
    const secondFocus = focusOrder[(dayOffset + 1) % focusOrder.length];
    const mainCount = Math.floor(cfg.exercisesPerDay * 0.55);
    const secondaryCount = Math.floor(cfg.exercisesPerDay * 0.30);
    const mobilityCount = Math.max(2, cfg.exercisesPerDay - mainCount - secondaryCount);

    const main = pickExercises(BODYWEIGHT_LIBRARY[focus], mainCount, cursors[focus]);
    cursors[focus] = main.nextCursor;
    const secondary = pickExercises(BODYWEIGHT_LIBRARY[secondFocus], secondaryCount, cursors[secondFocus]);
    cursors[secondFocus] = secondary.nextCursor;
    const mobility = pickExercises(BODYWEIGHT_LIBRARY.mobility, mobilityCount, cursors.mobility);
    cursors.mobility = mobility.nextCursor;

    const dayExercises = [...main.selected, ...secondary.selected, ...mobility.selected];
    for (const exercise of dayExercises) {
      planItems.push({
        date,
        exercise,
        sets: cfg.sets,
        reps: cfg.reps,
        restSeconds: cfg.rest,
        intensity: cfg.intensity,
        notes: `${focus.toUpperCase()} focus. Bodyweight only.`
      });
    }
  }

  return {
    planItems,
    forecast: {
      predictedWeeklyLoad: 0,
      overtrainingRisk: false,
      message: "Bodyweight profile plan generated from your goals, level, and daily available time."
    }
  };
}

app.use(cors());
app.use(express.json());

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

app.post("/api/logs", (req, res) => {
  const { userId, date, exercise, sets, reps, load, perceivedDifficulty = 0, completed = true } = req.body;

  if (!userId || !date || !exercise) {
    return res.status(400).json({ error: "userId, date, exercise are required." });
  }

  const stmt = db.prepare(`
    INSERT INTO workout_logs (user_id, date, exercise, sets, reps, load, perceived_difficulty, completed)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const result = stmt.run(userId, date, exercise, sets, reps, load, perceivedDifficulty, completed ? 1 : 0);
  return res.status(201).json({ id: result.lastInsertRowid });
});

app.get("/api/logs/:userId", (req, res) => {
  const logs = db
    .prepare(
      `
      SELECT *
      FROM workout_logs
      WHERE user_id = ?
      ORDER BY date ASC, id ASC
    `
    )
    .all(req.params.userId);

  return res.json(logs);
});

app.post("/api/plans/generate", async (req, res) => {
  try {
    const { userId, weekStart, profile = {} } = req.body;
    if (!userId || !weekStart) {
      return res.status(400).json({ error: "userId and weekStart are required." });
    }

    const normalizedProfile = {
      age: Number(profile.age || 0),
      gender: String(profile.gender || ""),
      level: String(profile.level || "Basic"),
      goals: String(profile.goals || "General fitness"),
      dailyMinutes: Number(profile.dailyMinutes || 30),
      dreamBody: String(profile.dreamBody || "Athlete")
    };

    db.prepare(
      `
      INSERT INTO user_profiles (user_id, age, gender, level, goals, daily_minutes, dream_body, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
      ON CONFLICT(user_id) DO UPDATE SET
        age = excluded.age,
        gender = excluded.gender,
        level = excluded.level,
        goals = excluded.goals,
        daily_minutes = excluded.daily_minutes,
        dream_body = excluded.dream_body,
        updated_at = CURRENT_TIMESTAMP
    `
    ).run(
      userId,
      normalizedProfile.age,
      normalizedProfile.gender,
      normalizedProfile.level,
      normalizedProfile.goals,
      normalizedProfile.dailyMinutes,
      normalizedProfile.dreamBody
    );

    const generated = buildBodyweightPlan(normalizedProfile, weekStart);
    const { planItems = [], forecast = {} } = generated;

    db.prepare("DELETE FROM plan_items WHERE user_id = ? AND week_start = ?").run(userId, weekStart);

    const insert = db.prepare(`
      INSERT INTO plan_items (user_id, week_start, date, exercise, sets, reps, rest_seconds, intensity, notes, source, completed, original_date, rescheduled)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const insertMany = db.transaction((items) => {
      for (const item of items) {
        insert.run(
          userId,
          weekStart,
          item.date,
          item.exercise,
          item.sets,
          item.reps,
          item.restSeconds,
          item.intensity,
          item.notes || "",
          "profile-bodyweight",
          0,
          item.date,
          0
        );
      }
    });

    insertMany(planItems);

    const saved = db
      .prepare(
        `
      SELECT *
      FROM plan_items
      WHERE user_id = ? AND week_start = ?
      ORDER BY date ASC, id ASC
    `
      )
      .all(userId, weekStart);

    return res.status(201).json({ items: saved, forecast });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

app.get("/api/plans/:userId/:weekStart", (req, res) => {
  const { userId, weekStart } = req.params;
  const items = db
    .prepare(
      `
      SELECT *
      FROM plan_items
      WHERE user_id = ? AND week_start = ?
      ORDER BY date ASC, completed ASC, id ASC
    `
    )
    .all(userId, weekStart);
  return res.json(items);
});

app.get("/api/profiles/:userId", (req, res) => {
  const profile = db
    .prepare(
      `
      SELECT user_id, age, gender, level, goals, daily_minutes, dream_body
      FROM user_profiles
      WHERE user_id = ?
    `
    )
    .get(req.params.userId);
  return res.json(profile || null);
});

app.get("/api/plans/:userId/:weekStart/completed-days", (req, res) => {
  const { userId, weekStart } = req.params;
  const rows = db
    .prepare(
      `
      SELECT date
      FROM plan_items
      WHERE user_id = ? AND week_start = ?
      GROUP BY date
      HAVING MIN(completed) = 1
      ORDER BY date ASC
    `
    )
    .all(userId, weekStart);
  return res.json(rows.map((row) => row.date));
});

app.post("/api/plans/:userId/:weekStart/:date/done", (req, res) => {
  const { userId, weekStart, date } = req.params;
  const result = db
    .prepare(
      `
      UPDATE plan_items
      SET completed = 1
      WHERE user_id = ? AND week_start = ? AND date = ?
    `
    )
    .run(userId, weekStart, date);
  return res.json({ ok: true, updated: result.changes });
});

app.post("/api/plans/:userId/:weekStart/:date/skip", (req, res) => {
  const { userId, weekStart, date } = req.params;
  const saturday = addDays(weekStart, 5);
  const sunday = addDays(weekStart, 6);
  const saturdayCount = db
    .prepare("SELECT COUNT(*) AS count FROM plan_items WHERE user_id = ? AND week_start = ? AND date = ?")
    .get(userId, weekStart, saturday).count;
  const sundayCount = db
    .prepare("SELECT COUNT(*) AS count FROM plan_items WHERE user_id = ? AND week_start = ? AND date = ?")
    .get(userId, weekStart, sunday).count;
  const targetDate = saturdayCount <= sundayCount ? saturday : sunday;

  const result = db
    .prepare(
      `
      UPDATE plan_items
      SET
        original_date = CASE WHEN original_date = '' THEN date ELSE original_date END,
        date = ?,
        rescheduled = 1
      WHERE user_id = ? AND week_start = ? AND date = ? AND completed = 0
    `
    )
    .run(targetDate, userId, weekStart, date);

  return res.json({ ok: true, movedTo: targetDate, updated: result.changes });
});

app.patch("/api/plan-items/:id", (req, res) => {
  const { id } = req.params;
  const { date } = req.body;
  if (!date) return res.status(400).json({ error: "date is required." });

  const result = db.prepare("UPDATE plan_items SET date = ? WHERE id = ?").run(date, id);
  if (result.changes === 0) {
    return res.status(404).json({ error: "Plan item not found." });
  }
  return res.json({ ok: true });
});

app.delete("/api/plan-items/:id", (req, res) => {
  const result = db.prepare("DELETE FROM plan_items WHERE id = ?").run(req.params.id);
  if (result.changes === 0) {
    return res.status(404).json({ error: "Plan item not found." });
  }
  return res.status(204).send();
});

app.listen(PORT, () => {
  console.log(`Node API running on http://localhost:${PORT}`);
});
