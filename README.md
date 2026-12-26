# Spark Sprint Cloudflare ERP — inquiry module (QA only)

**Source status:** This repository contains a sanitized standalone inquiry module. The existing ERP frontend and backend have not yet been recovered from Cloudflare. It is not a replacement for the existing ERP. All deployed identifiers, secrets and contact records are excluded. No live service is configured.

This standalone Cloudflare Worker is a reversible integration package. It adds an **inquiries** table to the existing QA D1 database without touching suite_records or suite_activity. The UI is a dedicated staff dashboard (not yet incorporated into the existing ERP navigation), protected by a distinct admin token. The database stores synthetic records only, and no production routing, real caller information, live callback, outreach, booking, or marketing is enabled.

## Structure
- src/contract.mjs: single field and routing contract (21 handoff fields + businessName/customerReference, 29 classifications including wrong-number/spam which is never stored)
- contract.json: generated field dictionary for integration
- migrations/0001_inquiries.sql: additive schema and indexes
- src/worker.mjs: D1 CRUD read/list/create/status and reports, Vapi authenticated webhook, same contract validation and role routing
- src/ui.mjs: responsive list, filters, detail view, status updates, create synthetic inquiry and aggregate reports
- test/integration.mjs: local real SQLite tests, using a D1-compatible adapter

## Test
Run `node generate.mjs` and `node --test test/integration.mjs` from this directory with Node 24+. The local tests verify Vapi-shaped webhook -> SQLite -> API -> reports, repeat idempotency, consent and role restrictions, synthetic fixture input, filters, and UI document wiring. No actual Cloudflare deployment or device/browser UI test is claimed yet.

## Deploy only to QA
Copy wrangler.example.toml to an ignored local wrangler.toml and supply a new test-only D1 database identifier. Replace the synthetic assistant IDs in a private deployment configuration; the public sample uses fictitious IDs. Do not deploy against the existing or production database. Use an authenticated Cloudflare environment with Wrangler.
1. `npx wrangler d1 migrations apply synthetic-inquiries-qa --remote` — only after verifying the binding and existing data backup.
2. `npx wrangler deploy`
3. Set two **separate** >=32-character secrets, VAPI_SECRET and ADMIN_SECRET, using Wrangler secret put or the Cloudflare secret UI. Never commit or log them. Do not reuse the existing QA CRM credential unless explicitly choosing it for this new endpoint and maintaining isolation.
4. Open /health; configured must be true, liveIntake false. Use /inquiries with the admin token. Do not share the token through chat or URLs.
5. Create the dedicated Vapi function from vapi-tool.json, configure its server URL to the deployed Worker's /vapi, use the X-Vapi-Secret custom credential, and attach to the seven test assistants only after checking role permission. Do not replace existing tools until the acceptance test passes. For each actionable inquiry, call this new function once with approved fixture-only arguments and explicit consent; avoid calling both it and an old write tool for one request. Old tools have separate effects and migration/compatibility must be approved before replacing. Configure synthetic field mapping, no real contact data.
6. Test a single synthetic call, verify Vapi tool returns SAVED_QA and the same reference appears in D1, API, UI and reports. Test wrong role, no consent, missing confirmed number and invalid date. Keep live intake disabled.
7. Integrate UI into the actual ERP navigation and use its existing identity/RBAC before allowing live users. Current ERP source and runtime access were unavailable, so this is a standalone QA module, not a claim of completed ERP integration.

## API
- GET /health: QA status; no customer info
- GET /inquiries: staff UI, requires admin token to show data
- GET /api/schema: contract; Authorization Bearer ADMIN_SECRET
- GET /api/inquiries: paginated list; optional customerType, inquiryType, department, status, callerCity, offerInterest
- POST /api/inquiries: manual synthetic record; requires Idempotency-Key and consent:true
- GET /api/inquiries/:id: inquiry detail and current durable audit revision.
- PATCH /api/inquiries/:id: requires `{status, expectedRevision}` from the most recent detail review (pending/in_progress/resolved/closed). Stale status/follow-up revision returns 409; reopen and review before submitting a new status. This is a deliberate standalone QA contract tightening, not a live ERP change.
- GET /api/reports: grouped counts of type, customer, department, status, city, offer, meeting preference, urgency, callback date
- POST /vapi: authenticated Vapi tool-calls envelope; restricted to known assistant IDs and routing. X-Vapi-Secret. 

## Notification settings (QA)
Migration 0002 adds a singleton notification_settings table. GET/PUT /api/notification-settings requires the same staff admin token. Staff can edit owner email and WhatsApp and choose requested email, owner WhatsApp, and consent-only client WhatsApp notifications. GET provides a durable revision (0 before any saved preferences); PUT must include `expectedRevision` from that reviewed snapshot. Conflicts return 409 without mutation, and staff must reload saved preferences before editing again. Identical current values preserve the original update timestamp and audit revision. No delivery occurs in QA: deliveryEnabled is always false and cannot be switched by the UI/API. Configure INITIAL_OWNER_EMAIL and INITIAL_OWNER_WHATSAPP as deployment variables (not committed to source) for prefill; staff saves the values in D1. Production must verify the email sender and recipient, WhatsApp business sender/utility template, explicit client opt-in and separately implement reliable delivery/outbox and audit. No client contact or email delivery is attempted by this code.
 
## Dashboard and follow-up workflow (v3 source)
Migration 0003 is additive and stores staff follow-up outcome history. GET /api/dashboard returns Toronto-date KPIs, open callback work queue and recent inquiry counts. GET/POST /api/inquiries/:id/followups uses authenticated, idempotent outcomes; new outcomes require `{outcome, expectedRevision}` from detail GET and a current open consented confirmed callback record. A stale review returns 409; an already-saved same inquiry/key/outcome retry is receipt-only and does not create history, even after later changes. No outbound calls or messages are placed. The front-end shows six KPI cards and a callback queue with outcome history. Main ERP integration requires the actual ERP source; Cloudflare Pages lists no Git connection. This public module has not been deployed.

## Follow-up consistency update (v4 candidate)
Migration 0004 adds an atomic status synchronization trigger. History and status update together, and reusing an idempotency key with a different outcome is rejected. Preserve the original deployed ERP; this module is standalone QA, not a full ERP source backup. Keep every release in version control and a separate source archive. Apply migrations only after an authorized QA database backup and verification. No production deployment or messages are enabled.

## QA inquiry audit and API composition (v5 candidate)

This is an **isolated QA-only server improvement**, not the public website Worker or SSM production ERP. It does not install, change, or activate any hosted provider or database. Existing fixtures, fields, routing and follow-up workflow stay intact. Only the user-authorized deployment owner may apply the additive migration and publish a verified candidate to an isolated QA database.

### Fixed gaps and verification

| Existing gap | Candidate correction and evidence |
| --- | --- |
| Same inquiry request identity with different normalized payload silently returned the previous row as success | Compare every canonical fixture field, department and source. Matching retry reuses original reference; changed payload returns HTTP 409 for manual intake or a rejected tool result for Vapi. Concurrent inserts use the existing unique constraint and compare the saved row. Historical valid callback-date retry is checked relative to the original received date. |
| Manual status changes bypassed lifecycle history, missing IDs incorrectly returned 200 | Strict exact-ID route, 404 for missing record, no-op updated:0, unknown fields rejected. State changes share a SQL trigger transaction with an audit event. |
| Creation, follow-up and notification preference changes lacked unified provenance | Additive migration 0005 records creation, actual status transitions, follow-ups and changed notification settings. Existing rows receive clearly labelled migration snapshots, not fabricated histories. No free-form payload, caller detail, destination, secret or raw request identity is copied into audit records; follow-up UUID connects evidence. |
| Unexpected DB and malformed JSON messages could expose input or implementation details | Return controlled validation errors only, generic 500 for unexpected failures, stream-bound UTF-8 request cap, strict filters/settings/webhook identities, and fail closed if the separate >=32-character credentials are not configured. |
| Staff on callback queue could inspect only the partial queue row; no audit or contract UI | Fetch authenticated exact inquiry detail, display its actual history and the latest 100 audit rows; separate paginated global audit register and readable OpenAPI JSON panel. Clear record/audit DOM and invalidate outstanding response session on sign-out; no token or record storage. |
| No machine-readable endpoint composition | Authenticated OpenAPI 3.1 document covers all 17 implemented HTTP operations. Full synthetic composition calls actual Worker handlers and validates successful/error response contracts against SQLite-backed fixture state. |

Audit actors are **credential scopes** (`qa_admin`, `qa_vapi`, and `migration_snapshot`), not attributed individuals; the unchanged shared QA admin token cannot establish personal identity. Audit records are append-only via SQL application guards, not a tamper-proof claim against a database owner. Legacy follow-up history remains available; no reconstructed audit events are invented. Do not expose this register publicly, log customer data, use it as a live identity system or apply the migration to a production database.

### OpenAPI endpoint and feature composition

| Method | Path | Access and purpose |
| --- | --- | --- |
| GET | /, /inquiries | Public QA login shell only; no record data |
| GET | /health | QA readiness; no credentials disclosed, live intake false |
| POST | /vapi | Dedicated Vapi secret; synthetic assistant route and fixtures, per-tool result |
| GET | /api/schema | Admin; intake field/role dictionary |
| GET | /api/openapi | Admin; all 17 HTTP operations and I/O schemas |
| GET, POST | /api/inquiries | Admin list/filter; idempotent synthetic create |
| GET, PATCH | /api/inquiries/{id} | Admin complete record detail; actual status transition |
| GET, POST | /api/inquiries/{id}/followups | Admin callback outcome history and idempotent synthetic outcome |
| GET, PUT | /api/notification-settings | Admin destination/preferences, delivery remains disabled |
| GET | /api/dashboard | Admin callback work queue and counters |
| GET | /api/reports | Admin aggregate fixture counts |
| GET | /api/audit | Admin paginated audit by entity and exclusive sequence cursor |

The tested composition is Vapi synthetic intake + manual intake → complete details/list → status change and confirmed follow-up → dashboard/reports → notification preference save (no delivery) → protected audit read. Repeat keys and no-ops do not create duplicate history. Database failure injection confirms state changes roll back if audit writing fails. The staff browser composition checks the actual UI, all local data on a loopback in-memory SQLite D1-compatible adapter, two viewport sizes and no external requests. Hosted CI runs it separately from the public website/campaign build and tests.

Run from a temporary source checkout with Node 24:

```sh
node --test test/*.mjs
node generate.mjs
node tool-schema.mjs
git diff --exit-code -- contract.json vapi-tool.json migrations/0001_inquiries.sql
# With a local approved Chromium binary or Playwright's installed browser:
CHROMIUM_BIN=/path/to/chromium python qa-omnichannel/audit-browser/test.py
```

This evidence does not certify a live Cloudflare D1 binding or authenticated production UI. Hosted QA must verify the exact reviewed migration and Worker on a dedicated synthetic D1 test database before any activation. No production database, chat, public PWA, paid provider, payment or real customer intake is modified.
