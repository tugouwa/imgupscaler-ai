-- shipsite_contact_messages to the backend contract (backend/api.mjs contact(),
-- migrations/0001): (id, email, message, ip, created_at) plus the rate-limit
-- index. The table a database already holds was created by the retired
-- platform runtime in a different shape (no ip, no email column — inserts of
-- this backend failed with "no such column"), so 0001's IF NOT EXISTS never
-- reshaped it. Every insert of this backend fails against it, so its rows are
-- unreadable by this site; the table is dropped and rebuilt to the contract.
DROP TABLE IF EXISTS shipsite_contact_messages;
CREATE TABLE IF NOT EXISTS shipsite_contact_messages (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  message TEXT NOT NULL,
  ip TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_contact_rate
  ON shipsite_contact_messages (ip, created_at);
