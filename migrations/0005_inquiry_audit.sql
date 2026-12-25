-- QA-only durable audit; deliberately excludes caller details, destinations, secrets,
-- request payloads and raw transport IDs. All new events share their mutation's SQL transaction.
CREATE TABLE IF NOT EXISTS inquiry_audit (
 seq INTEGER PRIMARY KEY AUTOINCREMENT,
 entity_type TEXT NOT NULL CHECK(entity_type IN ('inquiry','notification_settings')),
 entity_id TEXT NOT NULL,
 action TEXT NOT NULL CHECK(action IN ('baseline','created','status_changed','followup_recorded','settings_changed')),
 actor_scope TEXT NOT NULL CHECK(actor_scope IN ('qa_admin','qa_vapi','migration_snapshot')),
 source TEXT CHECK(source IN ('inbound_phone','manual_qa')),
 department TEXT CHECK(department IN ('sales','booking','support','technical','billing','reception','followup')),
 previous_status TEXT CHECK(previous_status IN ('pending','in_progress','resolved','closed')),
 status TEXT CHECK(status IN ('pending','in_progress','resolved','closed')),
 outcome TEXT CHECK(outcome IN ('attempted','no_answer','reached','resolved')),
 related_id TEXT,
 recorded_at_utc TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS inquiry_audit_entity ON inquiry_audit(entity_type,entity_id,seq);
-- Do not invent past events or actors when upgrading an existing QA fixture DB.
INSERT INTO inquiry_audit(entity_type,entity_id,action,actor_scope,source,department,status)
SELECT 'inquiry',id,'baseline','migration_snapshot',source,department,status FROM inquiries AS i
WHERE test=1 AND NOT EXISTS (SELECT 1 FROM inquiry_audit AS a WHERE a.entity_type='inquiry' AND a.entity_id=i.id);
INSERT INTO inquiry_audit(entity_type,entity_id,action,actor_scope)
SELECT 'notification_settings','1','baseline','migration_snapshot' FROM notification_settings
WHERE id=1 AND NOT EXISTS (SELECT 1 FROM inquiry_audit WHERE entity_type='notification_settings' AND entity_id='1');
CREATE TRIGGER IF NOT EXISTS inquiry_audit_create AFTER INSERT ON inquiries
WHEN NEW.test=1
BEGIN
 INSERT INTO inquiry_audit(entity_type,entity_id,action,actor_scope,source,department,status)
 VALUES('inquiry',NEW.id,'created',CASE NEW.source WHEN 'inbound_phone' THEN 'qa_vapi' ELSE 'qa_admin' END,NEW.source,NEW.department,NEW.status);
END;
CREATE TRIGGER IF NOT EXISTS inquiry_audit_status AFTER UPDATE OF status ON inquiries
WHEN NEW.test=1 AND NEW.status<>OLD.status
BEGIN
 INSERT INTO inquiry_audit(entity_type,entity_id,action,actor_scope,source,department,previous_status,status)
 VALUES('inquiry',NEW.id,'status_changed','qa_admin',NEW.source,NEW.department,OLD.status,NEW.status);
END;
CREATE TRIGGER IF NOT EXISTS inquiry_audit_followup AFTER INSERT ON inquiry_followups
BEGIN
 INSERT INTO inquiry_audit(entity_type,entity_id,action,actor_scope,source,department,outcome,related_id)
 SELECT 'inquiry',i.id,'followup_recorded','qa_admin',i.source,i.department,NEW.outcome,NEW.id
 FROM inquiries AS i WHERE i.id=NEW.inquiry_id AND i.test=1;
END;
CREATE TRIGGER IF NOT EXISTS inquiry_audit_settings_create AFTER INSERT ON notification_settings
WHEN NEW.id=1
BEGIN
 INSERT INTO inquiry_audit(entity_type,entity_id,action,actor_scope)
 VALUES('notification_settings','1','settings_changed','qa_admin');
END;
CREATE TRIGGER IF NOT EXISTS inquiry_audit_settings_update AFTER UPDATE ON notification_settings
WHEN NEW.id=1 AND (OLD.owner_email<>NEW.owner_email OR OLD.owner_whatsapp<>NEW.owner_whatsapp
 OR OLD.email_requested<>NEW.email_requested OR OLD.owner_whatsapp_requested<>NEW.owner_whatsapp_requested
 OR OLD.client_whatsapp_requested<>NEW.client_whatsapp_requested)
BEGIN
 INSERT INTO inquiry_audit(entity_type,entity_id,action,actor_scope)
 VALUES('notification_settings','1','settings_changed','qa_admin');
END;
-- Application-level append-only guard; not a substitute for operator-level DB access controls.
CREATE TRIGGER IF NOT EXISTS inquiry_audit_no_update BEFORE UPDATE ON inquiry_audit
BEGIN SELECT RAISE(ABORT,'Audit rows are append-only'); END;
CREATE TRIGGER IF NOT EXISTS inquiry_audit_no_delete BEFORE DELETE ON inquiry_audit
BEGIN SELECT RAISE(ABORT,'Audit rows are append-only'); END;
