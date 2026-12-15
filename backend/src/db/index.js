import initSqlJs from "sql.js";
import path from "path";
import { fileURLToPath } from "url";
import fs from "fs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dbPath = process.env.DB_PATH
  ? path.resolve(process.env.DB_PATH)
  : path.join(__dirname, "agroguard.sqlite");
fs.mkdirSync(path.dirname(dbPath), { recursive: true });

const SQL = await initSqlJs();

let filebuffer = null;
if (fs.existsSync(dbPath)) {
  filebuffer = fs.readFileSync(dbPath);
}
const _db = new SQL.Database(filebuffer);
_db.run("PRAGMA foreign_keys = ON;");

function cleanParams(params) {
  return params.map((p) => (p === undefined ? null : p));
}

function persist() {
  const data = _db.export();
  fs.writeFileSync(dbPath, Buffer.from(data));
}

export const db = {
  dbPath,
  pragma: (stmt) => {
    _db.run(`PRAGMA ${stmt};`);
  },
  transaction: (fn) => {
    _db.run("BEGIN TRANSACTION;");
    try {
      const out = fn();
      _db.run("COMMIT;");
      persist();
      return out;
    } catch (err) {
      try { _db.run("ROLLBACK;"); } catch {}
      throw err;
    }
  },
  exec: (sql) => {
    _db.run(sql);
    persist();
  },
  prepare: (sql) => {
    return {
      get: (...params) => {
        const stmt = _db.prepare(sql);
        stmt.bind(cleanParams(params));
        let result = undefined;
        if (stmt.step()) result = stmt.getAsObject();
        stmt.free();
        return result;
      },
      all: (...params) => {
        const stmt = _db.prepare(sql);
        stmt.bind(cleanParams(params));
        const results = [];
        while (stmt.step()) {
          results.push(stmt.getAsObject());
        }
        stmt.free();
        return results;
      },
      run: (...params) => {
        _db.run(sql, cleanParams(params));
        persist();
        return { changes: _db.getRowsModified(), lastInsertRowid: 1 };
      },
    };
  },
};

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  full_name TEXT,
  email TEXT UNIQUE,
  mobile TEXT UNIQUE,
  role TEXT DEFAULT 'Farmer',
  location TEXT DEFAULT 'Maharashtra',
  state_name TEXT DEFAULT 'Maharashtra',
  district TEXT DEFAULT 'Pune',
  region TEXT DEFAULT 'Maharashtra',
  soil_type TEXT DEFAULT 'Black',
  latitude REAL,
  longitude REAL,
  language TEXT DEFAULT 'en',
  dark_mode INTEGER DEFAULT 0,
  safety_accepted INTEGER DEFAULT 0,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS otp_codes (
  id TEXT PRIMARY KEY,
  identifier TEXT NOT NULL,
  code TEXT NOT NULL,
  purpose TEXT DEFAULT 'login',
  expires_at TEXT NOT NULL,
  used INTEGER DEFAULT 0,
  attempts INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS farms (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  name TEXT NOT NULL,
  cultivated_acres REAL DEFAULT 12.5,
  total_panels INTEGER DEFAULT 12,
  operational INTEGER DEFAULT 11,
  offline INTEGER DEFAULT 1,
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS zones (
  id TEXT PRIMARY KEY,
  farm_id TEXT NOT NULL,
  name TEXT NOT NULL,
  crop TEXT NOT NULL,
  status TEXT NOT NULL,
  health_pct INTEGER NOT NULL,
  temperature REAL DEFAULT 27.5,
  humidity REAL DEFAULT 66,
  moisture REAL DEFAULT 62,
  disease_risk TEXT DEFAULT 'Low',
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
  affected_area TEXT,
  recommended_fertilizer TEXT,
  recommended_pesticide TEXT,
  image_name TEXT,
  image_url TEXT,
  source TEXT DEFAULT 'mock',
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS yield_predictions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  crop TEXT NOT NULL,
  area REAL NOT NULL,
  unit_area TEXT DEFAULT 'Acres',
  soil TEXT,
  irrigation TEXT,
  fertilizer TEXT,
  season TEXT DEFAULT 'Kharif',
  expected_yield REAL NOT NULL,
  yield_per_unit REAL,
  expected_profit REAL DEFAULT 0,
  harvest_date TEXT,
  confidence REAL DEFAULT 96.9,
  yield_category TEXT DEFAULT 'GOOD',
  recommendations TEXT,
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

CREATE TABLE IF NOT EXISTS alerts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  category TEXT NOT NULL,
  priority TEXT NOT NULL,
  title TEXT NOT NULL,
  location TEXT,
  severity TEXT NOT NULL,
  description TEXT NOT NULL,
  recommended_action TEXT NOT NULL,
  is_read INTEGER DEFAULT 0,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS farm_transactions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  type TEXT NOT NULL,
  category TEXT NOT NULL,
  crop TEXT,
  amount REAL NOT NULL,
  notes TEXT,
  tx_date TEXT NOT NULL,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS scheme_applications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  scheme_id TEXT NOT NULL,
  status TEXT DEFAULT 'Submitted',
  applied_at TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS favorite_crops (
  user_id TEXT NOT NULL,
  crop TEXT NOT NULL,
  PRIMARY KEY (user_id, crop)
);
`);

function ensureColumn(table, column, definition) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all();
  if (!cols.some((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

ensureColumn("users", "state_name", "TEXT DEFAULT 'Maharashtra'");
ensureColumn("users", "district", "TEXT DEFAULT 'Pune'");
ensureColumn("users", "region", "TEXT DEFAULT 'Maharashtra'");
ensureColumn("users", "soil_type", "TEXT DEFAULT 'Black'");
ensureColumn("users", "latitude", "REAL");
ensureColumn("users", "longitude", "REAL");
ensureColumn("users", "language", "TEXT DEFAULT 'en'");
ensureColumn("users", "dark_mode", "INTEGER DEFAULT 0");
ensureColumn("users", "safety_accepted", "INTEGER DEFAULT 0");

ensureColumn("farms", "cultivated_acres", "REAL DEFAULT 12.5");

ensureColumn("zones", "temperature", "REAL DEFAULT 27.5");
ensureColumn("zones", "humidity", "REAL DEFAULT 66");
ensureColumn("zones", "moisture", "REAL DEFAULT 62");
ensureColumn("zones", "disease_risk", "TEXT DEFAULT 'Low'");

ensureColumn("disease_reports", "affected_area", "TEXT");
ensureColumn("disease_reports", "recommended_fertilizer", "TEXT");
ensureColumn("disease_reports", "recommended_pesticide", "TEXT");
ensureColumn("disease_reports", "image_url", "TEXT");
ensureColumn("disease_reports", "source", "TEXT DEFAULT 'mock'");

ensureColumn("yield_predictions", "season", "TEXT DEFAULT 'Kharif'");
ensureColumn("yield_predictions", "expected_profit", "REAL DEFAULT 0");
ensureColumn("yield_predictions", "harvest_date", "TEXT");
ensureColumn("otp_codes", "attempts", "INTEGER DEFAULT 0");

persist();

export default db;
