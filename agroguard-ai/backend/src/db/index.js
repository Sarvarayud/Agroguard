import initSqlJs from "sql.js";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dbPath = path.join(__dirname, "agroguard.sqlite");

const SQL = await initSqlJs();

let raw;
if (fs.existsSync(dbPath)) {
  raw = new SQL.Database(fs.readFileSync(dbPath));
} else {
  raw = new SQL.Database();
}

function persist() {
  const data = raw.export();
  fs.writeFileSync(dbPath, Buffer.from(data));
}

// Wraps sql.js's Statement API so callers can use the same
// better-sqlite3-style calls used throughout the codebase:
//   db.prepare(sql).get(...params)
//   db.prepare(sql).all(...params)
//   db.prepare(sql).run(...params)
function prepare(sql) {
  return {
    get(...params) {
      const stmt = raw.prepare(sql);
      stmt.bind(params);
      let row;
      if (stmt.step()) row = stmt.getAsObject();
      stmt.free();
      return row;
    },
    all(...params) {
      const stmt = raw.prepare(sql);
      stmt.bind(params);
      const rows = [];
      while (stmt.step()) rows.push(stmt.getAsObject());
      stmt.free();
      return rows;
    },
    run(...params) {
      raw.run(sql, params);
      persist();
      return { changes: raw.getRowsModified() };
    },
  };
}

function exec(sql) {
  raw.run(sql);
  persist();
}

export const db = { prepare, exec };

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  full_name TEXT,
  email TEXT UNIQUE,
  mobile TEXT UNIQUE,
  role TEXT DEFAULT 'Farmer',
  location TEXT DEFAULT 'Not set',
  latitude REAL,
  longitude REAL,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS otp_codes (
  id TEXT PRIMARY KEY,
  identifier TEXT NOT NULL,
  code TEXT NOT NULL,
  purpose TEXT DEFAULT 'login',
  expires_at TEXT NOT NULL,
  used INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS farms (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  name TEXT NOT NULL,
  total_panels INTEGER DEFAULT 0,
  operational INTEGER DEFAULT 0,
  offline INTEGER DEFAULT 0,
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS zones (
  id TEXT PRIMARY KEY,
  farm_id TEXT NOT NULL,
  name TEXT NOT NULL,
  crop TEXT NOT NULL,
  status TEXT NOT NULL,
  health_pct INTEGER NOT NULL,
  note TEXT,
  FOREIGN KEY (farm_id) REFERENCES farms(id)
);

CREATE TABLE IF NOT EXISTS disease_reports (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  zone_id TEXT,
  crop TEXT,
  disease_id TEXT,
  disease_name TEXT,
  confidence REAL,
  severity TEXT,
  image_name TEXT,
  source TEXT DEFAULT 'mock',
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS activity_log (
  id TEXT PRIMARY KEY,
  farm_id TEXT NOT NULL,
  zone_id TEXT,
  action TEXT NOT NULL,
  notes TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS seed_listings (
  id TEXT PRIMARY KEY,
  seller_id TEXT NOT NULL,
  seller_name TEXT NOT NULL,
  seller_type TEXT DEFAULT 'Farmer',
  crop TEXT NOT NULL,
  variety TEXT,
  price_per_kg REAL,
  quantity_kg REAL,
  location TEXT,
  description TEXT,
  recommended INTEGER DEFAULT 0,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (seller_id) REFERENCES users(id)
);
`);

export default db;
