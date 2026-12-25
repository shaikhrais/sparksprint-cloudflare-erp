# Michael website assistant — gated release candidate

Scope: existing `sparksprint.ca/*` website Worker only. No campaign changes, no SSM private data, no new canonical pages, no mail or lead submission, no paid API, no deployment. Candidate base `d5f826f58719303f12a6e528b0097ed6ba7e0dfe`. Existing prior reviewed candidate SHA is retained in `release-manifest.json` as `baseCandidateSha256` and validated before appending the chat wrapper. The final candidate SHA is separately pinned as before. Existing editorial/consultation/Canadian brand routing is preserved.

## Product behaviour
- Accessible floating **Ask Michael** control opens a mode menu: text chat, unavailable voice (clearly disabled), existing website audit and optional follow-up form.
- First and every third selection of text chat in the current page lifetime shows a three-second Spark Sprint house introduction. Visible countdown and **Skip · Connect now** bypass. No network request or artificial delay after text composer opens; no ads, no tracking, no automatic sound.
- Optional follow-up captures first name, last name, 10-digit mobile and email solely in the local form, then pre-fills the existing approved consultation popup via its existing fields. It refuses to overwrite any conflicting draft or previously checked consent. The existing form requires its own explicit reply consent and separate user submission; no contact info is transferred to the chat provider or stored by the widget. If the popup is absent, show clear no-send guidance and canonical consultation link. Ordinary text chat requires no contact details.
- Text chat POSTs only `{message}` to `/api/michael/chat` on the same origin, max 500 characters. Answers and source IDs are rendered as plain text, never HTML. The waiting card shows Spark Sprint's own services while the request is pending. No localStorage, conversation storage, analytics or unsolicited requests are added. Users can clear the transient chat.
- UI discloses AI, website information scope, no voice enabled, no private or payment data entry. Consultation links use the existing popup or canonical route; chat never submits that form.
- Private/noindex, preview host, noncanonical, campaign, error, redirect, and non-HTML responses are not injected.

## Release gate
Default off and fail closed: both `MICHAEL_CHAT_ENABLED='true'` and a valid server-side Cloudflare `MICHAEL_CHAT_RATE_LIMIT` native binding must be present. The route is intercepted and does not proxy to the legacy site even when off. Missing/broken limiter or denied capacity returns explicit safe failure. No production binding configured. Validate account plan, approved hard limits and separate rollout before enabling. Do not enable on preview/public routes without separate approval.

The website build packages only the provider's public kernel and verified public knowledge. It does not include private SSM knowledge or provider credentials. No cross-origin client script or paid LLM/voice calls. The wrapper changes CSP only for existing exact `script-src 'none'` / `connect-src 'none'` directives on gated canonical pages (to same-origin), preserving other controls; skips incompatible explicit CSP. No inline JS/style or external origin is permitted.

## Verification
- Existing build: `node website/build.mjs`, syntax check, `node landing/published/build.mjs`, `node --test website/test/*.mjs landing/test/path-mount.mjs landing/test/canadian-brand.mjs`.
- Actual browser fixture: `python website/qa/michael-chat-browser.py`; starts the built Worker on random local loopback. Set CHROMIUM_BIN to a reviewed local Chromium executable if needed. Chromium browser requests are isolated to the simulation bridge and all outside origins are blocked. No real outbound data or live production requests. The artificial 350ms delay is in the test-only fixture limiter, not the website source, solely to exercise the waiting card.
- Candidate is to be reviewed before any deployment/main merge. Existing active/rollback Cloudflare version IDs preserved in the release manifest. No production changes in this task.

## Candidate verification result (Dec. 25, 2026)
- Pinned provider source commit: `38f8a6e32e8a2c52bdc6d29b6ca2f048af2fb0fb` (public kernel/public knowledge only).
- Final website candidate artifact SHA-256: `5ae56435e2bdf17b5286f3fbb33c52c16651d95fbe2d4fdd745bd3b03b6b81a2`.
- 44 website/campaign regression tests passed, including 36 gated canonical pages, and 15 additional root synthetic API/SQLite regression tests passed.
- Chromium 1440×900 and 390×844 actual candidate widget tests passed: launcher, mode menu, unavailable voice, first/third short promo skip and timeout, actual public knowledge reply, pending promo, clear, close, optional contact invalid-mobile rejection and fictional prefill with consent unchecked and zero inquiry POST, dialog bounds, and no new horizontal overflow. Fixed actual mobile collision with privacy choices by positioning the launcher above the banner while it is visible; no consent changes. Widget baseline site HTML was actual candidate; original Pages-origin fallback assets were deliberately blocked to maintain network isolation, so screenshots verify widget, not the full production site appearance. No production browser/device run claimed.
