import Database from "better-sqlite3";

const db = new Database("data/fitness.db");

db.pragma("journal_mode = WAL");

db.exec(`
  CREATE TABLE IF NOT EXISTS workout_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT NOT NULL,
    date TEXT NOT NULL,
    exercise TEXT NOT NULL,
    sets INTEGER NOT NULL,
    reps INTEGER NOT NULL,
    load REAL NOT NULL,
    perceived_difficulty REAL DEFAULT 0.0,
    completed INTEGER DEFAULT 1,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS plan_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT NOT NULL,
    week_start TEXT NOT NULL,
    date TEXT NOT NULL,
    exercise TEXT NOT NULL,
    sets INTEGER NOT NULL,
    reps INTEGER NOT NULL,
    rest_seconds INTEGER NOT NULL,
    intensity REAL NOT NULL,
    notes TEXT DEFAULT '',
    source TEXT DEFAULT 'ml',
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS user_profiles (
    user_id TEXT PRIMARY KEY,
    age INTEGER,
    gender TEXT,
    level TEXT,
    goals TEXT,
    daily_minutes INTEGER,
    dream_body TEXT,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
  );
`);

function hasColumn(tableName, columnName) {
  const rows = db.prepare(`PRAGMA table_info(${tableName})`).all();
  return rows.some((row) => row.name === columnName);
}

if (!hasColumn("plan_items", "completed")) {
  db.exec("ALTER TABLE plan_items ADD COLUMN completed INTEGER DEFAULT 0");
}

if (!hasColumn("plan_items", "original_date")) {
  db.exec("ALTER TABLE plan_items ADD COLUMN original_date TEXT DEFAULT ''");
}

if (!hasColumn("plan_items", "rescheduled")) {
  db.exec("ALTER TABLE plan_items ADD COLUMN rescheduled INTEGER DEFAULT 0");
}

export default db;
