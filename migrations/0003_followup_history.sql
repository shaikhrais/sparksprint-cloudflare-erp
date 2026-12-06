CREATE TABLE IF NOT EXISTS inquiry_followups (
 id TEXT PRIMARY KEY,
 inquiry_id TEXT NOT NULL REFERENCES inquiries(id),
 request_id TEXT NOT NULL,
 outcome TEXT NOT NULL CHECK(outcome IN ('attempted','no_answer','reached','resolved')),
 created_at TEXT NOT NULL,
 UNIQUE(inquiry_id,request_id)
);
CREATE INDEX IF NOT EXISTS inquiry_followups_by_inquiry ON inquiry_followups(inquiry_id,created_at);
