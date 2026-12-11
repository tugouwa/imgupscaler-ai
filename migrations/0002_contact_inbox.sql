-- shipsite_contact_messages to the inbox shape (.shipsite/plan/owner-accounts.md):
-- (id TEXT PRIMARY KEY, path TEXT, payload TEXT, created_at TEXT) — id is
-- "msg_" + 16 lowercase hex, path the page the message was sent from, payload
-- a JSON object with name, email, message and any other form field, created_at
-- an ISO time. Rows in the older (id, email, message, ip, ...) shape never
-- reach the owner's Studio inbox, so the old rows carry over with their fields
-- folded into payload.

DROP INDEX IF EXISTS idx_contact_rate;

CREATE TABLE shipsite_contact_messages_new (
  id TEXT PRIMARY KEY,
  path TEXT,
  payload TEXT,
  created_at TEXT NOT NULL
);

INSERT INTO shipsite_contact_messages_new (id, path, payload, created_at)
SELECT 'msg_' || lower(hex(randomblob(8))),
       '/',
       json_object('name', '', 'email', email, 'message', message, 'ip', ip),
       created_at
FROM shipsite_contact_messages;

DROP TABLE shipsite_contact_messages;
ALTER TABLE shipsite_contact_messages_new RENAME TO shipsite_contact_messages;

-- Rate limiting per visitor (backend/api.mjs) reads the ip out of payload.
CREATE INDEX IF NOT EXISTS idx_contact_rate
  ON shipsite_contact_messages (json_extract(payload, '$.ip'), created_at);
