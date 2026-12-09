-- Reshape shipsite_events to the measurement contract (owner-accounts.md,
-- "Events"): columns (id, name, path, props, occurred_at, sid) and an index
-- on occurred_at, so the owner's data view reads the funnel by time.
ALTER TABLE shipsite_events ADD COLUMN path TEXT;
ALTER TABLE shipsite_events ADD COLUMN sid TEXT;
UPDATE shipsite_events SET path = '/' WHERE path IS NULL;
ALTER TABLE shipsite_events RENAME COLUMN created_at TO occurred_at;
CREATE INDEX IF NOT EXISTS idx_shipsite_events_occurred_at
  ON shipsite_events (occurred_at);
