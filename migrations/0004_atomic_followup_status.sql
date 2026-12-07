-- Keep history and status in the same SQLite statement transaction.
CREATE TRIGGER IF NOT EXISTS inquiry_followups_sync_status
AFTER INSERT ON inquiry_followups
BEGIN
  UPDATE inquiries
  SET status=CASE WHEN NEW.outcome='resolved' THEN 'resolved' ELSE 'in_progress' END
  WHERE id=NEW.inquiry_id AND test=1 AND status IN ('pending','in_progress');
END;
