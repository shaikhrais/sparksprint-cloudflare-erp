// QA-only generator. Do not upload or modify the approved build.
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const hash=s=>createHash('sha256').update(s).digest('hex');
const manifest=JSON.parse(read('./release-manifest.json'));
const original=read('./dist/worker-before-growth.mjs'),entry='export default withBlogEducation(';
if(hash(original)!==manifest.growthBaseCandidateSha256||original.split(entry).length!==2)throw Error('Approved education artifact changed');
const g=JSON.parse(read('./community-growth-e01.json'));
const newFile=original.replace(entry,'const GROWTH_BASE_WEBSITE=withBlogEducation(')+'\n'+read('./src/community-growth.mjs').replace('export function ','function ')+'\nexport default withCommunityGrowth(GROWTH_BASE_WEBSITE,'+JSON.stringify(g)+');\n';
if(hash(newFile)!==manifest.candidateSha256)throw Error('Candidate differs from exact release artifact');
const bytes=gzipSync(newFile).length;if(bytes>3*1024*1024)throw Error('Growth candidate exceeds reviewed 3 MiB compressed build budget: '+bytes);
writeFileSync(new URL('./dist/growth-qa-candidate.mjs',import.meta.url),newFile);
console.log('QA ONLY: growth candidate SHA256 '+hash(newFile)+'; gzip '+bytes+'; date '+g.date+'; approved upload unchanged.');
