# Production CRM integration mapping (read-only verified)

Verified 2026-12-07 from the `sparksprint-crm-production` D1 schema. No record values were read or changed.

Existing tables: `suite_records` (id, module, data JSON, status, revision, created_at, updated_at, created_by, updated_by); `suite_activity` (id, actor, module, record_id, action, revision, occurred_at). Current module/status conventions: `leads/new` and `workflows/open`. The observed records are marked as test data. 

| Campaign intake | Existing CRM mapping |
|---|---|
| Name | leads.data.callerName |
| Phone | leads.data.contactNumber |
| Website / email / requested service | leads.data.serviceNeeded and notes, with dedicated fields only if actual UI contract confirms support |
| Permission | leads.data.contactPermission (true) |
| Marketing consent | leads.data.marketingConsent (false unless a separate approved mechanism exists) |
| Unique receipt | leads.data.reference |
| Source | leads.data.source = campaign_web |
| Test indicator | leads.data.test |
| Follow-up | workflows.data.sourceRecordId, title, reference, kind, dueDate, preferredCallbackTime, test |

Do not fabricate a preferred callback time; use a pending follow-up convention after confirming the actual ERP display contract. Do not treat web queries as calls or invent a call ID; confirm optional field handling with the ERP implementation. In production, save the lead, linked workflow, and audit activities in a single D1 transaction; stable request identity prevents duplicate leads on retry. Only return SAVED with a confirmed reference after success. No Meta event before a successful save and optional consent. Existing CRM and QA remain distinct. No production schema changes or real customer data writes have been made.

Remaining: verify actual ERP UI/API source and required field semantics, implement and test the adapter, back up production, use a separate production campaign worker and scoped bindings, verify consented provider test events and rollback before enabling public intake. Do not start ads.
