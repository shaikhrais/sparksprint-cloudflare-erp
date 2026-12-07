CREATE TABLE IF NOT EXISTS qa_channel_events(
 id TEXT PRIMARY KEY,
 channel TEXT NOT NULL CHECK(channel IN('phone','sms','whatsapp','email','website','social','chat','other')),
 event_ref TEXT NOT NULL,
 received_at TEXT NOT NULL,
 summary TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'new' CHECK(status IN('new','in_progress','resolved')),
 test INTEGER NOT NULL DEFAULT 1 CHECK(test=1),
 UNIQUE(channel,event_ref)
);
CREATE INDEX IF NOT EXISTS qa_channel_events_received ON qa_channel_events(received_at);
