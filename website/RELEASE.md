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

### Verified production release

- Reviewed main source commit: `7474a20bac712493fa9a74beaf127007c45b57d9`; GitHub QA workflow run `50717412421` passed (generated-contract checks, synthetic SQLite integration checks, full production artifact and campaign routing tests).
- Local artifact SHA-256: `58f14912b627294790929c9b437cf355a0be16d15a04f55c1b955a303c61da24`; 18 local website/campaign tests passed. The dashboard editor content matched the build exactly before deployment, with zero editor problems.
- Published to the existing Worker as `acf2447a` on 2026-12-20 at 21:56:30 Toronto (2026-12-21 02:56:30 UTC). Dashboard confirmed 100% traffic, Ready. Previous version `c917ce7e` remains available for rollback.
- Live smoke checks: home and consent script, 34 URLs in the live public sitemap, terms (old notice absent, canonical and index/follow), Episode 4 (image loaded, canonical and index/follow), blog listing (Episode 4 present), and /offers/ (canonical and content intact). No real inquiry or conversion was submitted. Existing separate campaign deployment, route mappings, permissions and production bindings were unchanged.
- Cloudflare is currently deployed manually from the verified main artifact; no automatic production Git integration or new API credential has been enabled.

## Uniform blog cards — December 22, 2026 (Toronto)

Reconciled the active production source 7a49c03c before editing, preserving the Episode 05 article, image and 35 public sitemap URLs that were missing from main's older snapshot. Pre-change main: c243efff227fcc734f2acc8986327b53377242fe. Production rollback: 7a49c03c (100% Ready observed in Cloudflare).

The archive previously showed Episodes 2, 5, 4, 3, 1; only four of fourteen cards had images. Its image transformer targeted exactly two episodes and depended on exact class text. The shared archive transformation now handles all existing cards, preserves article destinations and available images, adds reviewed existing illustrative campaign photographs through website-owned image routes, and sorts numbered episodes ascending ahead of general guides. Cards share image-first markup, 16:9 cropping, responsive 3/2/1 columns and aligned actions. No new article URLs, tracking or conversion events were added.

Validation: the old production source fails three regression checks for uniform media, episode order and responsive image rules. The reviewed build passes 16/16 website tests, including all 35 canonical sitemap destinations, every card destination, image bytes and HEAD, Episode 05, consent, private pass-through and campaign sitemap preservation. Build SHA-256: db10f03f609337ef985ce9df577581effc1f3ff1e8ff012ed5d167ce07dedaec. Recovered source digest is the normalized captured production source, not the edited candidate. The artifact test checks the reviewed candidate digest; it no longer claims edited source is identical to the recovery checkpoint.

Publication verification is pending at this commit; a GitHub merge alone does not deploy Cloudflare. No task branch was created. Existing separate campaign routes and Worker configuration must remain unchanged.

CI caught a scratch-copy terminal newline mismatch in the candidate digest. Restored the unchanged base asset JSON exactly to the repository bytes, regenerated the reviewed digest, and reran all 16 website tests successfully. No production deployment preceded this correction.

Live verification of the initial repair a5ab8680 confirmed all 14 cards and Episodes 01–05. A browser had cached the previous day-long v2 CSS, so the final candidate versions the stylesheet URL to v3 and retains the v2 asset alias. This ensures the new layout is retrieved immediately. Final artifact digest: 2122e8ef372cef967984b43000bc50903cf1896e23a301535b87d033b4efc94c. Production rollback for this task remains 7a49c03c.

### Final live verification — December 22, 2026, 12:38:46 Toronto

This supersedes the pending publication note above. Final source commit: a7a627d7c4825efd91b79207a9fa120d6835713e. GitHub Inquiry QA run 51125338403 passed, including generated contracts, synthetic SQLite integrations, all website tests and campaign mount checks. The exact final build digest is b1dbbce1c8a61a6c918b258851c6822dc351d05ea7dc4a7a85729eb1e5c727cc. Cloudflare editor content was read back and matched the reviewed candidate before publication.

Production Worker 0070a55b is 100% Ready. Original task rollback remains 7a49c03c; intermediate versions a5ab8680 and f698eaab are retained in deployment history. The final v4 stylesheet also reconciles the legacy image selector so the browser's computed thumbnail aspect ratio is 16 / 9. Live archive has fourteen cards, all fourteen image files loaded successfully after scrolling, and Episodes 01, 02, 03, 04, 05 are first in that order. At 1536px the grid has three columns and no horizontal overflow. At 390px it has one column, computed 16:9 images and no horizontal overflow. Temporary viewport override was reset after verification. No real inquiry was submitted; no search indexing result is claimed. No task branches were created, retained or deleted.

## Consultation popup — December 22, 2026 (Toronto)

The owner requested a same-page consultation form instead of a chain of landing pages, plus the originating blog page on the enquiry. Public consultation links now open a native modal dialog using the existing approved form fields and contact permission. Close, Escape, focus return, draft preservation, configuration retry and duplicate attachment guards are supported. The direct consultation URL opens the same dialog and removes the old marketing content while preserving its canonical URL and sitemap entry.

The client uses the exact published form/intake modules from landing/published/base-assets.json, with only same-origin module paths and the already-mounted /offers/assets/api/public/inquiries endpoint adapted. No private API or production database permissions changed. The existing consent-aware lead fetch helper is reused. source_page is captured as the canonical page URL without query strings or fragments and recorded as a readable Source page line in the CRM message/notes field, within the existing 1000-character limit. This works with the current strict API schema and does not claim a new database column or leak URL query values into notes.

Pre-change main: 811b92c6bb3a70ae34948435f1989210ba54e87e. Production rollback: 0070a55b, observed 100% Ready. Candidate digest: 7dab6183c9b86f51f6f68e14e2a41315960a4ce6a40323eb6a6e8a4f2b63396a. All 23 local website tests pass, including all 35 canonical sitemap destinations, existing blog layout/images, popup lifecycle and source attribution. Four popup regression assertions fail against the previous production artifact. No task branch created. Browser preview showed the direct popup; final live interaction and publication verification are pending at this commit. No production enquiry was submitted for testing.

### Verified consultation publication

Source commit e30c02f914eb79fef8ee06fb88b7713aa65919b3 passed GitHub Inquiry QA run 51129140453. Published artifact digest 7dab6183c9b86f51f6f68e14e2a41315960a4ce6a40323eb6a6e8a4f2b63396a was read back from the editor and matched before deployment. Production a95f983f is 100% Ready, published December 22, 2026 at 12:56:09 Toronto. Rollback: 0070a55b.

Live Article 02 consultation click opened the enabled form while its URL stayed /community-02-understand-small-business-customers/. Name/message drafts survived close and reopen; Escape closed it and returned focus to its trigger. Direct consultation URL automatically opened the same enabled form, with old marketing content removed. At 390px the dialog fit the viewport without horizontal overflow and could close and reopen. Temporary viewport override was reset, test draft text was cleared, and no production enquiry was submitted. Attribution payload validation is covered by the synthetic tests; this session does not claim a new CRM record or a live end-to-end submission receipt. No task branches were created or left open.

## Compact consultation form and submission acceptance — December 22, 2026

The owner authorized one clearly labelled production test enquiry and ERP verification of its originating blog page. Before that acceptance, the popup is reduced to name, phone, a short optional message, contact permission and Send request. Optional email and website remain in a collapsed details panel, which opens if native validation finds an invalid optional field. Repetitive introduction, availability copy and the long information paragraph are removed. Existing field validation, idempotent submission, permission, privacy link and canonical source attribution remain. On screens at least 760px wide, an existing illustrative consultation photograph appears beside the form; smaller screens show only the compact form.

Pre-change main: 1370f52c34930279ad79da5c3e741d72840ee117. Production rollback: a95f983f. Candidate digest: 2008678f5191bde32750b76e066e47f27609bbc88b6eec6676d0cb67de92a4ec. All 24 local website tests pass. No task branch created. Publication, desktop/mobile runtime checks, the actual test receipt and ERP source-page verification remain pending at this commit. All enquiries are accessible from the ERP's All leads · Unified inbox, with a consultation source filter; the separate Consultation requests module is an operational register rather than the complete intake list.

### Compact popup — verified production submission and ERP receipt

Source a603144e4bffac00c89fd5f8371979010731047f passed GitHub Inquiry QA run 51131578161. Candidate 2008678f5191bde32750b76e066e47f27609bbc88b6eec6676d0cb67de92a4ec matched the editor readback. Published Worker cb330312 at 13:08:11 Toronto on December 22, 2026; Cloudflare confirmed 100% Ready. Rollback a95f983f remains available.

Runtime checks: desktop width 1536px showed the loaded illustration beside a 740×389px dialog. Mobile width 390px showed only the compact form, approximately 374px high, without horizontal overflow or internal vertical scrolling. Optional fields were collapsed and the ready-status text was hidden. Temporary viewport override was reset.

One explicitly owner-authorized TEST ONLY enquiry was submitted from https://sparksprint.ca/community-02-understand-small-business-customers/ at 13:09:10 Toronto. Saved receipt: SS-34919047-1cb1-46ca-a123-37c332c85767. ERP live case: 1004. Its Caller request showed the test marker and the exact Source page URL for Episode 2. Analytics was declined through the website privacy UI before the synthetic submission. The test used a fictional reserved 555 number, and no callback or outreach was requested. After verification the test follow-up was completed with an accurate QA action note; case history remains available at https://ssm-38d.pages.dev/?callTask=campaign-34919047-1cb1-46ca-a123-37c332c85767-followup .

Navigation correction: live website and phone cases are under Cases & follow-ups. The All leads · Unified inbox currently combines the newer operational register and historical QA records; it does not display the production suite_records intake. The earlier navigation guidance in this document was incomplete and is superseded by this observed live-case location. No ERP access, binding, schema or inbox code was changed in this task. No task branches were created or left open.

## All consultation fields visible — December 22, 2026

The owner requested email remain visible and all fields be shown in desktop/mobile previews. Removed the collapsed optional-fields section: name, phone, email, website and message now appear immediately. Email and website retain their existing optional validation because the owner requested visibility rather than a new required-field rule. Desktop illustration and compact mobile form remain. The old details-only invalid-field listener and unused styling were removed.

Pre-change main: 4422c3b009923df1b870a74baea92325dab213e8. Production rollback: cb330312. Candidate digest: 202adb7ccb07733283384abb79502fe1a2969b898ac88f9b918872660e92094b. All 24 website tests passed, including immediate email/website visibility and existing source attribution. No new test enquiry is needed or authorized by this display-only request; prior case 1004 remains the end-to-end receipt. No task branch created. Final deployment and screenshot verification are pending at this commit.

### Verified all-fields publication and screenshots

Source 7d2c6793689cbf4900b5c679b833b248008239a3 passed Inquiry QA workflow 51138397841. Published d2f5fc89 at 13:39:21 Toronto on December 22, 2026, confirmed 100% Ready; rollback cb330312 remains available. Editor readback matched candidate 202adb7ccb07733283384abb79502fe1a2969b898ac88f9b918872660e92094b.

Live desktop at 1536px showed email and website immediately, no collapsed fields, enabled submit and the loaded illustration. Live mobile at 390px showed email and website immediately with the illustration hidden, an approximately 406px-high dialog, no horizontal overflow and no internal vertical scrolling. Viewport override reset. Empty-form screenshots were saved as SparkSprint-Consultation-Desktop-All-Fields.jpg and SparkSprint-Consultation-Mobile-All-Fields.jpg in the owner's saved files. No test enquiry was submitted for this display-only change. No task branches were created or left open.

## Required consultation email — December 22, 2026

The owner explicitly requested email be required and the optional label removed, while every field stays visible on desktop and mobile. The consultation email input retains type=email and now has required; its label is Email. Website and message retain their optional behavior. Existing browser validation runs before the approved submission handler. No other forms or backend schemas are changed.

Pre-change main: 010261a0fcf6da9063b46170b2be003ea4209469. Rollback: d2f5fc89. Reviewed artifact digest: 6ec6fc3e64430941e0399aae689703afdf3842d37011eac48328352cfde76b22. All 24 website tests pass, including required typed email with no optional label, immediately visible fields and source attribution. No task branch created. Live required-email validation and deployment verification pending at this commit; no further test enquiry is needed.

### Verified required-email release

Source c2621004a0315ee352449932582c4e4f8204f99e passed Inquiry QA run 51142951738. Published 46ab01c9 at 14:00:12 Toronto on December 22, 2026, confirmed 100% Ready. Rollback d2f5fc89 retained. Editor readback matched candidate 6ec6fc3e64430941e0399aae689703afdf3842d37011eac48328352cfde76b22.

Live desktop input label is Email, type=email and required=true. Native validation reports valueMissing for an empty email, typeMismatch for not-an-email, and valid for qa@example.invalid. Temporary test text was cleared without submission. At 390px the required Email label and all other fields remain immediately visible, with no horizontal overflow. Viewport override reset. No task branches created or left open.

## Navigation assessment button — December 22, 2026

Fixed the malformed shared navigation, where Free business assessments was a second sibling link inside the Services menu item. Services now owns only its existing submenu; a separate gold Free Assessment button beside the navigation opens the existing /offers/ assessment selector. Responsive rules keep the button visible beside the native mobile menu, use the mobile menu through 1180px to prevent crowded desktop links, and wrap the button on very narrow screens. Existing phone link, URLs, blog ordering, consent and required-email popup are preserved.

Pre-change main: d87ad8b9c60e61cf01632ff204463362ea03e3d3. Active production rollback: 46ab01c9, confirmed 100% Ready. Editor source was copied through the visible editor and matched the current main artifact after line-ending normalization. Reviewed candidate SHA256: 4a87d6680628681182113591f2186c054100f4c98d45f302a3091dd86a087307. All 25 website tests pass, including navigation on every one of the 35 public canonical pages. No task branch created. Live publication and responsive runtime verification pending.

### Verified navigation publication

Source 726b09793e91a0a93e69eb8f5465413b34253bb5 passed Inquiry QA run 51145114951. The complete editor readback matched the reviewed artifact after CRLF normalization. Worker 83180167 was published at 14:10:25 Toronto on December 22, 2026 and confirmed 100% Ready. Rollback 46ab01c9 remains Ready.

Live desktop at 1536px showed a single-row header and the gold Free Assessment button. Keyboard Tab from Services opened the submenu and made Social Media visible. At 390px the button remained visible beside Menu, the menu opened with every link inside the viewport, and there was no horizontal overflow. Also checked 320px (button wraps to a full-width row) and 1024px (mobile menu prevents crowded links), both without horizontal overflow. Clicking Free Assessment opened the existing /offers/ page with its enabled Request my free assessment form. No enquiry was submitted. Viewport override was reset and the homepage retained for review. No task branches were created, retained or deleted.

## Red bottom feature notice — December 22, 2026

Added the owner's requested fixed red bottom bar across public website pages: Some features are under construction. For any enquiries, please fill out our Contact Us form. We’ll reach you as soon as possible. The underlined contact link targets the existing /contact-us/#inquiry-form. White text on dark red, visible keyboard focus, mobile wrapping and reserved bottom space keep the notice usable without hiding footer content. Existing navigation, gold assessment button and required-email consultation remain intact. Stylesheet version v2 avoids stale cached styles; v1 remains available.

Pre-change main: 5f14d4d512869900f578c3038429abb99cdd2df3. Production rollback: 83180167, observed 100% Ready. Reviewed digest: 9067b9a0082314dd18272850786b02917f31beb20382072787a22f26162dc733. All 25 website tests pass. No task branch created. Publication and responsive live checks pending.

### Verified red bottom bar publication

Source 69d4fdbfa94b415a46a5194788fe86d234e8bf9f passed Inquiry QA run 51146981770. Corrected the navigation assertion's escaped v1 stylesheet reference to v2 before release; all 25 local tests and CI passed. Verified a single notice and contact link on all 35 public canonical pages. Complete editor readback matched the reviewed digest after line-ending normalization.

Published c9d5a71b at 14:20:11 Toronto on December 22, 2026; Cloudflare confirmed 100% Ready. Rollback 83180167 retained Ready. Live desktop showed the red notice fixed against the viewport bottom (approximately 47px high); mobile at 390px showed approximately 79px high with 130px reserved body padding and no horizontal overflow. Notice foreground is white on rgb(185,28,28). Clicking its contact link opened /contact-us/#inquiry-form and the contact form was present. No enquiry submitted. Viewport reset and updated homepage left for review. No task branches created, retained or deleted.

## Golden Made in Canada emblem — December 22, 2026

Owner approved the polished round gold maple-leaf emblem for Spark Sprint's own Canadian products. The shared source is the private original PNG, "Made in Canada Gold Medallion.png"; SHA-256 d876e8393a4db10bed32374b9a28acb8095e2803193387f9b8c5441210d89c2b. Public web derivative is the repository-owned transparent 256 × 256 WebP `website/assets/brand/made-in-canada-gold-v1.webp`, SHA-256 4320f0764eb2c5c9551662af0e38bd54e7b288dcca10255a6d62c4d14b880f1d. This represents country of origin, not a government award/endorsement, legal certification or hosting location.

Only the 35 existing public canonical website routes receive the emblem appended to the existing brand header. The local CSS keeps the existing menu, Free Assessment, phone and red bottom notice, with a two-row narrow layout. On campaign offers/guides the same asset is injected at build time and served by the existing mounted asset route. Existing public URLs, canonicals, consent, inquiry and private path pass-through are unchanged. No production inquiry is needed or authorized for this brand-only change. No external script, tracking nor access relaxation was added.

Pre-change main 45a29e853418eeac95153257dee63b2416d470fc. Website production rollback checkpoint from the last verified release: c9d5a71b. Website artifact SHA-256 3afdf58b56df409d1dfdd1976994df170ae70193d5752bd33dd40af73a4d917a. Existing campaign routes/bindings must remain unchanged; its actual active rollback version needs confirmation before publishing. Local combined website/campaign/inquiry suite 67/67 passed. New tests verify all 35 website canonical paths, every public campaign path, immutable/nosniff same-origin asset response, exact byte digest, private-page exclusion, prior public menu and notice. No new branch. Both production Workers are manual deployments; source commit alone does not publish.

### Live release reconciliation

Website Worker 622b759a became Active (previous c9d5a71b). Cloudflare preview loaded the 256px brand asset; production homepage loaded it with existing menu and privacy controls. The exact deployed editor readback matched the reviewed website digest.

Campaign Worker ea33805f was active at 100% Ready. Its full source SHA-256 was 24987ddc18ed74b7081132caf01e4027634dcb27b9307eb1456ad94dd9a4e811. Unlike the prior recovery build, it included existing consent-gated GA4 conversion logic; the complete live core was recovered verbatim into the published build, without secret values or changes to the existing bindings. Every existing HTML asset was verified unchanged except one emblem insertion in each public campaign header, with only appended CSS and one new image. Reconciled campaign artifact SHA-256 9b08871a349ea1994282152c8dbec4be8460a14e2a2b6781c857559f042ae04a. All 67 combined tests passed again. Rollback remains ea33805f. No real inquiry or analytics event submitted. No branches created.

Campaign production version 760fcc6a is Active; exact editor readback matched the reconciled artifact. The preview HTTP response returned 200 with the new header image and existing frame-deny/CSP. The live mounted /offers/ page displayed a loaded 256px emblem (62px display) and existing enquiry form. No actual enquiry submitted. Campaign rollback: ea33805f. The older sparksprint.pages.dev Pages origin is not the current canonical site; preserved as-is rather than replacing its legacy/private fallback content without a verified source package.


## Community Episode 06 — December 22, 2026 (Toronto)

Owner specifically authorized a controlled source-managed Cloudflare release of Episode 06 after the four social posts were verified. Saved approved article revision SSM-COMMUNITY-E06-WEB-R2, with connected Episode 05 links, original 1200×675 WebP cover, accessible six-section contents, metadata, ordered archive card, one canonical route and 36 public sitemap URLs. No new tracking, offer, data, permissions, route bindings or campaign deployment. Consent and CTA lifecycle preserved. Candidate artifact SHA-256 50ba296d061386584a29a66bb3aa9f4600907634c8c7891767d2ae7731e42b72. Before approval, local scoped checks 27/27 passed; after approval all 32 website source tests passed. The old baseline artifact digest 3afdf58b56df409d1dfdd1976994df170ae70193d5752bd33dd40af73a4d917a matches main's manifest and main checkpoint eda5b27204298710a5ee0cb3c6b76f5088d83bea. Cloudflare dashboard observed active production Worker 622b759a (previous c9d5a71b). This commit prepares the authorized source candidate only; CI, exact verified preview, production publication, and responsive/live verification are pending. No production enquiry. No new task branch.


## Community Episode 09 — December 25, 2026 (Toronto)

Candidate only: saved revision SSM-COMMUNITY-E09-WEB-R2, original first-party 1200×675 WebP cover, six sections, two accessible tables, real internal links, metadata/BlogPosting and exactly one new sitemap entry (37 total). Prior E07/E08 absent; not released on an incorrect date. Public offers and analytics unchanged. Source main 02f25b1ac7c01a25b71f31f322225f4696bbd7e2; verified current Cloudflare rollback 27bdf274; baseline SHA256 0a581e8d143e88a6085d34c43a25b315797bc0e05157505b35fe2092e919dcca; candidate SHA256 b42d8086f3266e46da68a27c63e38f621381d6ec546e76871f9c4c345f918bcc. Baseline 50/50 website tests; initial candidate 48/50 due to sitemap allowlist order and old pinned wrapper digest, corrected without relaxing verification. Final 54/54 offline website tests passed. Additional baseline comparison 70 exact prior canonical body/header pairs in two feature states plus five unchanged extra routes; archive/sitemap only prior-page changes, no removals. Gzip 2,814,381 bytes below 3 MiB. Hosted CI, preview, production release and post-deployment checks pending. No production enquiry or tracking event, no social retry. Original media retained; SociaMonials inaccessible this run.

### Verified Episode 09 publication

PR #6 source a373e8ca7299ba942fc0360497fb1e14376ee491 passed Inquiry QA run 51862408996 (both test and qa-staff-browser jobs); non-force merge e1a35ce2a98e81bc16eb64b110e90b4144e28706 exactly preserved candidate tree 8926c4ad94877404f8a697313ad25658aa30d0dc. Main workflow 51862847138 passed. Cloudflare's private dashboard editor candidate readback matched SHA256 b42d8086f3266e46da68a27c63e38f621381d6ec546e76871f9c4c345f918bcc exactly; hosted preview HTTP 200, x-robots-tag noindex,nofollow, one E09 canonical, 1200x675 loaded cover, six TOC links, two tables, no horizontal overflow at 529px. Preview sitemap HTTP 200, 37 locations with E09 exactly once and E07/E08 absent; homepage privacy choices present. Cloudflare 0cd7ac9b deployed Dec 25 18:16:14 Toronto (23:16:14 UTC), 100% Ready, rollback 27bdf274 Ready. Live article verified canonical, meta description, index,follow, one H1, BlogPosting date 2026-12-25, OpenGraph image, loaded cover, six TOC links, two tables, manifest, 1348px no horizontal overflow. Live sitemap 37 unique entries; archive includes E01–06 and E09 only. Homepage consent script/preferences, PWA and Michael launcher remain available. No production enquiry, analytics event or chat message submitted. Google indexing and GA4/GSC metrics not verified. SociaMonials browser connection failed, no retry/repost; original Dec 25 6 PM queue record remains historical, Sent unverified. Private commercial offer terms held.

## Community Episode 10 — December 26, 2026 (Toronto)

Candidate only: saved revision SSM-COMMUNITY-E10-WEB-R2, exact article body, 1,075 words in rendered article body, six sections and two accessible tables, original 1200×675 WebP cover SHA256 f650d274524cdaffb724b8955a6418fffb8388be29c04420d378381a23f1aa3a; illustrative AI-generated editorial image, not a real client. Title, canonical, BlogPosting, OpenGraph, live internal destinations and archive card are covered by tests. E07/E08 intentionally not released out of date. ERP Dec 26 topic “Turn customer FAQs into helpful blog topics” preserved. Baseline main 6ac3613f00c3c5defc6b5db991a0d72f79f32d7a, verified current live rollback 0cd7ac9b; baseline SHA256 b42d8086f3266e46da68a27c63e38f621381d6ec546e76871f9c4c345f918bcc; candidate SHA256 c177a689cdd5d4ebe9188039cf3c2e1f5f6d8bd095313adabd1cde54a281c3b6. Baseline 54/54 tests, candidate 58/58 website tests. Expected digest guards failed closed at the three build layers before exact reviewed hashes were updated; no relaxation. 72 exact body/header pairs for 36 other canonical pages in two feature states, five extra routes unchanged; only the archive and sitemap change among prior pages, new route once, no removals. 38 sitemap locations. Gzip 2,982,937 bytes below 3 MiB. Hosted CI, dashboard preview, deployment and live verification still pending. SociaMonials connection failed net::ERR_HTTP2_PROTOCOL_ERROR; no retry, no queue alteration or duplicate post. Original social portrait/MP4 historical queue not fresh-verified; no new music. No pricing/free offer, tracking events, inquiry or consent changes. No current provider traffic data.
