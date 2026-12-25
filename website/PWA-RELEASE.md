# Spark Sprint public PWA candidate

The website keeps its existing Business Growth & Automation Solutions content and canonical URLs. The existing public logo remains unchanged. The new original SVG app monogram reuses the brand's navy and radial spark motif; separate maskable icons retain the safe zone. The 1024px master PNG is repository-only.

## Release evidence

- Exact source base (Michael release): `19f6317670ca02f1995a9dd458ccc8c39d73d690`.
- The build checks the exact pre-PWA Worker SHA-256 `368d666740912bf671d803cba8d48286277e4240f065d04b8b6e15577238f772` before wrapping it.
- Candidate Worker SHA-256: `0a581e8d143e88a6085d34c43a25b315797bc0e05157505b35fe2092e919dcca`.
- 4,179,400 bytes uncompressed; 2,683,531 gzip bytes. The generated dist/worker.js and dist/worker.mjs are byte-identical. Build artifacts are not tracked.
- Independently verified 58 web regression tests and 15 root API tests. Local loopback Chromium at 1440x900 and 390x844 passed installability diagnostics, active root service worker, exact 10 public static cache entries, root offline fallback, and reconnection. No actual handset installation claimed.
- No operational credentials, private business data, trackers, third-party ads or external services introduced.
- Network-only website requests, contact forms, chat, all non-GET and API requests are excluded from the Cache API. Only exact versioned public static asset paths and the offline shell are cached. No private content caching or queued offline forms.
- Tests used an isolated loopback Worker bridge and synthetic provider responses. Existing live Worker had a different, older release at verification; this is a candidate, not a deployment. Deployment must preserve routes, bindings, flags, and explicit release verification.

## Reproduce

Run `node website/build.mjs`, `node --check website/dist/worker.mjs`, `node --test test/*.mjs`, `node landing/published/build.mjs`, then `node --test website/test/*.mjs landing/test/path-mount.mjs landing/test/canadian-brand.mjs`. The optional Chromium check uses `website/qa/pwa-browser.py` with the isolated bridge `website/qa/pwa-browser-server.mjs`; it does not exercise production.
