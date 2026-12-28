-- Isolated QA additive schema; apply after schema.sql.
CREATE TABLE ssos_corrective_action (
 id TEXT PRIMARY KEY, source_key TEXT NOT NULL, reason TEXT NOT NULL,
 owner_id TEXT NOT NULL, due_at TEXT NOT NULL, created_at TEXT NOT NULL,
 status TEXT NOT NULL CHECK(status IN ('open','investigating','review','closed')),
 revision INTEGER NOT NULL DEFAULT 0 CHECK(revision>=0),
 root_cause TEXT, resolution TEXT, evidence_id TEXT REFERENCES ssos_evidence(id),
 verified_by TEXT,
 CHECK(status NOT IN ('review','closed') OR (root_cause IS NOT NULL AND length(trim(root_cause))>0 AND resolution IS NOT NULL AND length(trim(resolution))>0 AND evidence_id IS NOT NULL)),
 CHECK(status!='closed' OR (verified_by IS NOT NULL AND verified_by<>owner_id))
);
CREATE UNIQUE INDEX ssos_corrective_active_source ON ssos_corrective_action(source_key,reason) WHERE status!='closed';
CREATE INDEX ssos_corrective_due ON ssos_corrective_action(status,due_at);
