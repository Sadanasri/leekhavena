const Database = require('better-sqlite3');
const path = require('path');

const DB_PATH = process.env.DB_PATH || path.join(__dirname, 'lekhavaani.db');
const db = new Database(DB_PATH);

// Enable WAL mode for better performance
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// ── Schema ────────────────────────────────────────────────────────────────────
db.exec(`
  CREATE TABLE IF NOT EXISTS customers (
    id          TEXT PRIMARY KEY,
    name        TEXT NOT NULL,
    phone       TEXT,
    address     TEXT,
    balance     REAL NOT NULL DEFAULT 0,
    created_at  TEXT NOT NULL DEFAULT (datetime('now','localtime')),
    updated_at  TEXT NOT NULL DEFAULT (datetime('now','localtime'))
  );

  CREATE TABLE IF NOT EXISTS transactions (
    id              TEXT PRIMARY KEY,
    customer_id     TEXT REFERENCES customers(id),
    type            TEXT NOT NULL CHECK(type IN ('sale_cash','sale_credit','payment','expense')),
    amount          REAL NOT NULL,
    description     TEXT,
    balance_before  REAL NOT NULL DEFAULT 0,
    balance_after   REAL NOT NULL DEFAULT 0,
    created_at      TEXT NOT NULL DEFAULT (datetime('now','localtime'))
  );

  CREATE INDEX IF NOT EXISTS idx_txn_customer ON transactions(customer_id);
  CREATE INDEX IF NOT EXISTS idx_txn_created  ON transactions(created_at);
`);

module.exports = db;
