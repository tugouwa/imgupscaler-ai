-- Image Upscaler's D1 schema (QA's smoke seeds a fresh database from this
-- file; production and preview apply migrations/0001_init.sql +
-- migrations/0002_events.sql, which land on the same shapes).
-- Tables the backend contract names: sessions, orders, plans, upscale_jobs,
-- shipsite_contact_messages, shipsite_events (owner-accounts.md, "Events").

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  email TEXT NOT NULL,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  tier_id TEXT NOT NULL,
  amount_usd REAL NOT NULL DEFAULT 0,
  status TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS plans (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  price_usd REAL NOT NULL,
  billing_period TEXT NOT NULL,
  cloud_credits INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS upscale_jobs (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  status TEXT NOT NULL,
  scale INTEGER NOT NULL,
  provider_job_id TEXT,
  result_url TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS shipsite_contact_messages (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  message TEXT NOT NULL,
  ip TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_contact_rate ON shipsite_contact_messages (ip, created_at);

-- The measurement table's final shape, after migrations/0002_events.sql
-- reshaped 0001's (id, name, created_at, props).
CREATE TABLE IF NOT EXISTS shipsite_events (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  path TEXT,
  props TEXT,
  occurred_at TEXT NOT NULL,
  sid TEXT
);

CREATE INDEX IF NOT EXISTS idx_shipsite_events_occurred_at ON shipsite_events (occurred_at);

-- The pricing contract's tiers (content/pricing.json, .shipsite/plan/pricing.md).
INSERT OR IGNORE INTO plans (id, name, price_usd, billing_period, cloud_credits) VALUES
  ('pro',           'Pro',          9.90,  'monthly', 100),
  ('pro-yearly',    'Pro yearly',   99.00, 'yearly',  100),
  ('studio',        'Studio',       19.90, 'monthly', 400),
  ('studio-yearly', 'Studio yearly',199.00,'yearly',  400),
  ('pack-50',       '50 Credits',   9.00,  'one_time', 50),
  ('pack-150',      '150 Credits',  24.00, 'one_time', 150);
