# Website and campaign release — December 8, 2026

The main website uses sparksprint-public-website on sparksprint.ca/*. The separate sparksprint-campaign-production Worker retains the more specific /offers, /offers/* and /guides/* routes. No original URLs changed.

The website Worker falls through to the untouched sparksprint.pages.dev for assets, private pages and unknown routes. Original Pages deployment: e78ddcd1-d70c-4839-8578-20c22f7727a8. Removing only the website Worker route restores the original Pages response. Preserve the campaign's specific routes.

Build website: node website/build.mjs
Build exact published campaign: node landing/published/build.mjs
Keep existing production bindings and environment configuration unchanged. The snapshot includes 30 illustrative photographs in two WebP sizes, 21 valid QR codes and the monthly-support offer accepted by the existing intake backend. Do not represent generated photos as real clients or staff.

Public pages use index,follow; private account/cart pages retain noindex. The sitemap index includes 30 main public pages and 26 campaign/guide pages. It was successfully resubmitted through Search Console on December 8.

Live checks passed: 30 public pages, 1740 link/asset references, 128 unique paths, 60 photo variants, 26 campaign pages, 21 QR destinations. No real enquiry was submitted.

Search Console baseline: selected three-month report showed 5 clicks, 270 impressions, 1.9% CTR and average position 63.7. Coverage showed 19 indexed and 12 unindexed. Historical noindex examples were private pages; the current public noindex block was independently verified and fixed. Google must recrawl the changes; rankings are not guaranteed.

Next SEO priorities: track website design and social media query groups; add verified project examples and customer feedback when available; publish specific service scope and useful local guidance; review mobile performance and qualified enquiries. No prices or client results were invented.


## Visual layout follow-up

All new photo galleries are replaced by alternating one-image/short-text rows with three visual points and a relevant action. Mobile rows stack image first, then text. The original full public navigation and URLs remain intact. Website-design and social-media pages now explain their own services through concise steps and expandable questions. Home and service-list copy is shorter. All enquiry inputs and their cards receive stronger borders, including the separate monthly lead-card layout. The monthly form uses a padded white card. Existing form fields, names, live intake and all 30 illustrative photos are preserved.

Verified desktop left/right alternation and mobile stacking at 390px without horizontal overflow. The contact form and monthly form remain enabled with visible field/card borders. Campaign form anchors leave space below the sticky header. No real enquiry was submitted.


## Source consolidation — December 20, 2026

This branch is the original recovered public-website authoring source and has been prepared for integration into the repository's main branch. It is a December 8 baseline, not a byte-identical export of the latest Cloudflare production Worker; later content, animation, consent and technical changes may not be represented. Do not deploy the old baseline over production. The December 20 live terms page fix (Worker version b854490c; rollback 7871f537) was mirrored into only the terms entry in public-assets.json, removing one obsolete preview notice and preserving its legal text and all other asset entries. Source tests check the corrected terms, 30 archived canonical public URLs, the sitemap index's existing campaign sitemap reference, private/noindex origin pass-through and campaign path behavior. The QA workflow builds and parses the artifact without deploying or requesting credentials. Restore exact live source and reconcile all later changes, configuration, preview and rollback before any separately approved public production cutover. Git merge does not publish a Worker.

## Complete live-source recovery — December 20, 2026 (Toronto)

This supersedes the December 8 archived build. Recovered the full active public website Worker c917ce7e via the production source editor. The base asset JSON and production-worker-tail.mjs reconstruct the complete live source, including all current wrapper layers, community episodes 1–4, consent and public content changes. The candidate differs from the recovered source only by a single provenance comment. Build output is checked against the SHA-256 in release-manifest.json; the production test suite checks the candidate digest, 34 self-canonical public URLs, terms, latest blog article and image, campaign sitemap link, consent asset, alias, HEAD and preview/private noindex behavior with a mocked origin.

The Worker was at 100% traffic on c917ce7e, our rollback checkpoint. Runtime compatibility date 2026-12-08, no compatibility flags, zero bindings. Preserve all routes, settings and the separate campaign Worker. Do not enable tracking before consent. No live inquiry was submitted. CI validates the artifact, not production deployment; the Cloudflare Git integration is not connected. To publish, review the candidate, verify the active checkpoint has not changed, preview it, deploy the exact reviewed artifact, and check public routes. If regression occurs, restore c917ce7e using Cloudflare deployment rollback, without changing routes or bindings.
