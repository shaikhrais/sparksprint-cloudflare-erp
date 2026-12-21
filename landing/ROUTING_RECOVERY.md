# Website and campaign route separation

The complete public website remains on Cloudflare Pages project `sparksprint`, originally restored from production deployment `e78ddcd1-d70c-4839-8578-20c22f7727a8` on December 8, 2026. Its 90-file manifest is preserved in `website-recovery-manifest.json`.

The campaign is a separate Worker, `sparksprint-campaign-production`. Only these main-domain routes are assigned to it:

- `sparksprint.ca/offers`
- `sparksprint.ca/offers/*`
- `sparksprint.ca/guides/*`

Never attach `sparksprint.ca/*` to the campaign Worker and never upload the campaign bundle as the Pages site's root. The campaign adapter returns 404 outside the allowed route families if accidentally invoked elsewhere. The former campaign custom hostname redirects to the same page slug on the main domain. `/dsfs/` was an example, is not a final route, and its temporary route mappings have been removed.

## Deployment adapter

Keep the existing campaign module and all its runtime bindings. Rename its default export to `campaignWorker`, append the contents of `src/path-mount.mjs` (without its named `export`), and default-export `mountCampaign(campaignWorker)`. This preserves the existing intake validation, consent controls and live CRM integration. No secrets are embedded in the adapter. No provider or phone routing changes are involved.

The campaign's original internal SITE_ORIGIN stays unchanged. The adapter verifies the actual browser Origin before adapting its internal request; it never accepts another origin for writes. Client modules, canonical tags, sitemap URLs, CSS assets and offer/guide links are mapped to main-domain URLs. No campaign route owns Home, About, Contact or Services.

## Verification completed

- All 25 campaign public pages return HTTP 200 and the expected main-domain canonical URL.
- 34 live campaign page/asset/status checks passed.
- 22 local campaign tests passed, including 5 adapter regression checks.
- Browser validation rejects an empty enquiry form without creating a record.
- The full website's original production deployment and all 90 original files remain available for recovery.

Website link, email, indexing-header and enquiry-form repairs are prepared separately and are not part of this Worker deployment. Do not claim those repairs are published until the complete Pages bundle has been uploaded and verified. The prepared candidate retains all 90 original files plus 5 support files, with 1,905 links and 231 asset references checked locally.
