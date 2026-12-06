CREATE TABLE IF NOT EXISTS notification_settings (
  id INTEGER PRIMARY KEY CHECK(id=1),
  owner_email TEXT NOT NULL,
  owner_whatsapp TEXT NOT NULL,
  email_requested INTEGER NOT NULL CHECK(email_requested IN (0,1)),
  owner_whatsapp_requested INTEGER NOT NULL CHECK(owner_whatsapp_requested IN (0,1)),
  client_whatsapp_requested INTEGER NOT NULL CHECK(client_whatsapp_requested IN (0,1)),
  updated_at TEXT NOT NULL
);
