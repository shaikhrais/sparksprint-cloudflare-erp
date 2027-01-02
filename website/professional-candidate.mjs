// Isolated build only; never overwrites the reviewed upload artifact or changes
// its manifest. Reconcile a current production export before any release.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { professionalHome } from './src/professional-home.mjs';
const here=path.dirname(fileURLToPath(import.meta.url));
const read=p=>fs.readFileSync(path.join(here,p),'utf8');
const digest=s=>createHash('sha256').update(s).digest('hex');
const manifest=JSON.parse(read('release-manifest.json'));
const baseline=read('dist/worker.mjs');
if(digest(baseline)!==manifest.candidateSha256)throw Error('Rebuild and verify the reviewed base first');
const marker='export default withCommunityGrowth(';
if(baseline.split(marker).length!==2)throw Error('Reviewed base export changed; reconcile before applying');
const publicPaths=JSON.parse(read('assets/brand/public-paths.json')).concat(JSON.parse(read('community-growth-e01.json')).path);
if(new Set(publicPaths).size!==manifest.publicSitemapCount)throw Error('Reviewed path set differs');
const wrapper=read('src/professional-wrapper.mjs').replace(/^export function /m,'function ');
const output=baseline.replace(marker,'const PROFESSIONAL_BASE_WEBSITE=withCommunityGrowth(')+'\n'+wrapper+
 '\nexport default withProfessionalWebsite(PROFESSIONAL_BASE_WEBSITE,'+JSON.stringify({home:professionalHome,stylesheet:read('src/professional-home.css'),publicPaths})+');\n';
const compressed=gzipSync(output).length;
if(compressed>3*1024*1024)throw Error('Professional candidate exceeds reviewed 3 MiB compressed budget: '+compressed);
fs.writeFileSync(path.join(here,'dist/worker-professional.mjs'),output);
const receipt={baseSha256:manifest.candidateSha256,candidateSha256:digest(output),compressedBytes:compressed,source:'isolated candidate; no deployment'};
fs.writeFileSync(path.join(here,'dist/professional-build.json'),JSON.stringify(receipt,null,2)+'\n');
console.log(receipt);
