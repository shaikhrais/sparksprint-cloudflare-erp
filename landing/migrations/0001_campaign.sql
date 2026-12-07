CREATE TABLE IF NOT EXISTS campaign_inquiries (
 request_id TEXT PRIMARY KEY, reference TEXT NOT NULL UNIQUE, conversion_id TEXT NOT NULL UNIQUE,
 received_at TEXT NOT NULL, inquiry_type TEXT NOT NULL CHECK(inquiry_type IN ('contact','free_audit','consultation','service_inquiry')),
 name TEXT NOT NULL, phone TEXT NOT NULL, email TEXT, website TEXT, message TEXT, source TEXT NOT NULL DEFAULT 'campaign_web',
 callback_permission INTEGER NOT NULL CHECK(callback_permission=1), marketing_consent INTEGER NOT NULL DEFAULT 0 CHECK(marketing_consent=0),
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','in_progress','resolved','closed')),
 test INTEGER NOT NULL CHECK(test IN (0,1)), payload TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS campaign_followups (id TEXT PRIMARY KEY, inquiry_reference TEXT NOT NULL UNIQUE REFERENCES campaign_inquiries(reference), status TEXT NOT NULL DEFAULT 'pending', created_at TEXT NOT NULL);
CREATE TRIGGER IF NOT EXISTS campaign_inquiry_followup AFTER INSERT ON campaign_inquiries BEGIN
 INSERT INTO campaign_followups(id,inquiry_reference,created_at) VALUES(NEW.reference||'-followup',NEW.reference,NEW.received_at);
END;
CREATE TABLE IF NOT EXISTS campaign_rate (fingerprint TEXT NOT NULL, window_start INTEGER NOT NULL, hits INTEGER NOT NULL, PRIMARY KEY(fingerprint,window_start));
CREATE INDEX IF NOT EXISTS campaign_by_date ON campaign_inquiries(received_at DESC);
