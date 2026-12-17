# Consent-gated GA4 CRM conversion recovery

This isolated, sanitized module records the logic deployed on the public website
and campaign intake Worker. It does **not** replace the standalone QA ERP,
store a production source export, configure a cloud binding, or deploy anything.
The live deployment was performed in the Cloudflare dashboard. This public
repository intentionally excludes full production source bundles, measurement
identifiers, cloud account IDs, tokens, credentials and real CRM data.

## Behavior
- Website analytics preference version 2 re-requests consent for measuring
  completed inquiries; decline and withdrawal work without blocking inquiries.
- The four public inquiry types use the existing form and CRM handler. Only
  opted-in, same-origin requests receive the pseudonymous analytics headers.
- The existing strict form CSP stays unchanged. Google scripts are not added
  to inquiry forms. Page tracking operates only on eligible non-form pages
  after opt-in; advertising remains disabled.
- A successful HTTP 201 with a confirmed SAVED receipt starts asynchronous
  measurement. A D1 hashed-receipt claim prevents repeat delivery. No CRM
  reference or customer fields enter the GA payload; ad consent is denied.
- In a fresh tab with no available GA session context, the opted-in form
  creates a pseudonymous session-only context. Attribution may therefore be
  incomplete. Failed or uncertain deliveries are not automatically replayed.
- The server relay sends GA4's standard generate_lead event with an inquiry_type
  category. Google-side key event and dimension configuration are separate.
- An HTTP success from Measurement Protocol is a transport acknowledgment, not
  proof the event appeared in a report. Verify a genuine consented lead in GA4;
  do not submit fictitious production leads.

## Test
Run `node --test relay.test.mjs release-patch.test.mjs` in this directory
(Node.js 24 recommended). All records are synthetic and fetch/D1 are mocked;
the tests do not contact Google or Cloudflare.

## Offline recovery
The currently deployed source is ahead of this repository's QA application.
Obtain verified, authorized pre-change Worker exports from the appropriate
Cloudflare version history, keeping them outside this public repository.
Run:

```sh
node release-patch.mjs /private/public-before.js /private/campaign-before.mjs /private/new-output-dir
node --check /private/new-output-dir/public-worker.mjs
node --check /private/new-output-dir/campaign-worker.mjs
```

The patcher rejects unfamiliar baselines, preserves all original Worker
functions and extracts the pre-existing public tag's measurement ID locally.
It writes to a new directory only. The relay module is parameterized for
local testing; the patcher inlines the existing public stream ID, as in the
dashboard deployment. The resulting candidates require review and a
controlled deployment; this is not a claim of byte-for-byte source archival.
Use an encrypted production Worker secret named `GA4_MP_SECRET_V2`; never
hardcode it, commit it, place it in a URL visible to users, or log it.
No secrets or actual customer data are included in this directory.

Do not use a QA Worker as a production replacement. Keep the previous
Cloudflare versions as rollback checkpoints and confirm route ownership,
bindings, live form readiness, CSP, withdrawal and genuine conversion delivery
before any subsequent release.
