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
- PATCH /api/inquiries/:id: status (pending/in_progress/resolved/closed)
- GET /api/reports: grouped counts of type, customer, department, status, city, offer, meeting preference, urgency, callback date
- POST /vapi: authenticated Vapi tool-calls envelope; restricted to known assistant IDs and routing. X-Vapi-Secret. 

## Notification settings (QA)
Migration 0002 adds a singleton notification_settings table. GET/PUT /api/notification-settings requires the same staff admin token. Staff can edit owner email and WhatsApp and choose requested email, owner WhatsApp, and consent-only client WhatsApp notifications. No delivery occurs in QA: deliveryEnabled is always false and cannot be switched by the UI/API. Configure INITIAL_OWNER_EMAIL and INITIAL_OWNER_WHATSAPP as deployment variables (not committed to source) for prefill; staff saves the values in D1. Production must verify the email sender and recipient, WhatsApp business sender/utility template, explicit client opt-in and separately implement reliable delivery/outbox and audit. No client contact or email delivery is attempted by this code.
 
## Dashboard and follow-up workflow (v3 source)
Migration 0003 is additive and stores staff follow-up outcome history. GET /api/dashboard returns Toronto-date KPIs, open callback work queue and recent inquiry counts. GET/POST /api/inquiries/:id/followups uses authenticated, idempotent outcomes; only consented confirmed callback records can be updated. No outbound calls or messages are placed. The front-end shows six KPI cards and a callback queue with outcome history. Main ERP integration requires the actual ERP source; Cloudflare Pages lists no Git connection. This public module has not been deployed.

## Follow-up consistency update (v4 candidate)
Migration 0004 adds an atomic status synchronization trigger. History and status update together, and reusing an idempotency key with a different outcome is rejected. Preserve the original deployed ERP; this module is standalone QA, not a full ERP source backup. Keep every release in version control and a separate source archive. Apply migrations only after an authorized QA database backup and verification. No production deployment or messages are enabled.
