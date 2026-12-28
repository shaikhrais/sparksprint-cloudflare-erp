-- Standalone QA schema. Do not apply to production without reviewed migration and backup.
PRAGMA foreign_keys=ON;
CREATE TABLE ssos_policy (
 id TEXT NOT NULL, version TEXT NOT NULL, kind TEXT NOT NULL CHECK(kind IN ('standard','protocol','procedure','workflow')),
 status TEXT NOT NULL CHECK(status IN ('draft','approved','retired')),
 owner_id TEXT NOT NULL, approved_by TEXT, review_due TEXT, definition TEXT NOT NULL CHECK(json_valid(definition)),
 PRIMARY KEY(id,version),
 CHECK(status!='approved' OR (approved_by IS NOT NULL AND approved_by<>owner_id AND review_due IS NOT NULL))
);
CREATE UNIQUE INDEX ssos_one_approved ON ssos_policy(id) WHERE status='approved';
CREATE TABLE ssos_run (
 id TEXT PRIMARY KEY, workflow_id TEXT NOT NULL, workflow_version TEXT NOT NULL,
 revision INTEGER NOT NULL DEFAULT 0 CHECK(revision>=0),
 status TEXT NOT NULL CHECK(status IN ('active','blocked','complete','cancelled')),
 state TEXT NOT NULL CHECK(json_valid(state)),
 FOREIGN KEY(workflow_id,workflow_version) REFERENCES ssos_policy(id,version)
);
CREATE TABLE ssos_evidence (
 id TEXT PRIMARY KEY, run_id TEXT NOT NULL REFERENCES ssos_run(id),
 task_id TEXT NOT NULL, actor_id TEXT NOT NULL, digest TEXT NOT NULL,
 verified_by TEXT, created_at TEXT NOT NULL,
 CHECK(verified_by IS NULL OR verified_by<>actor_id)
);
CREATE TABLE ssos_grant (
 id TEXT PRIMARY KEY, actor_id TEXT NOT NULL, action TEXT NOT NULL, resource TEXT NOT NULL,
 protocol_id TEXT NOT NULL, protocol_version TEXT NOT NULL, standard_id TEXT NOT NULL, standard_version TEXT NOT NULL,
 expires_at TEXT NOT NULL, revoked_at TEXT,
 FOREIGN KEY(protocol_id,protocol_version) REFERENCES ssos_policy(id,version),
 FOREIGN KEY(standard_id,standard_version) REFERENCES ssos_policy(id,version)
);
CREATE TABLE ssos_audit (
 seq INTEGER PRIMARY KEY AUTOINCREMENT, event_id TEXT NOT NULL UNIQUE,
 actor_id TEXT NOT NULL, action TEXT NOT NULL, resource TEXT NOT NULL,
 outcome TEXT NOT NULL, created_at TEXT NOT NULL, details TEXT NOT NULL CHECK(json_valid(details))
);
CREATE TRIGGER ssos_audit_no_update BEFORE UPDATE ON ssos_audit BEGIN SELECT RAISE(ABORT,'append-only audit'); END;
CREATE TRIGGER ssos_audit_no_delete BEFORE DELETE ON ssos_audit BEGIN SELECT RAISE(ABORT,'append-only audit'); END;
CREATE TABLE ssos_gap (
 id TEXT PRIMARY KEY, action TEXT NOT NULL, resource TEXT NOT NULL, reason TEXT NOT NULL,
 status TEXT NOT NULL CHECK(status IN ('open','review','closed')), created_at TEXT NOT NULL
);
CREATE INDEX ssos_run_status ON ssos_run(status);
CREATE INDEX ssos_evidence_task ON ssos_evidence(run_id,task_id);
CREATE INDEX ssos_grant_scope ON ssos_grant(actor_id,action,resource);
