// An owner-local candidate from the exact current source. Do not place
// recovered/proposed artifacts in a public-repository checkout or commit.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {professionalHome} from './src/professional-home.mjs';
import {deduplicateWebsiteAssets} from './src/professional-asset-dedup.mjs';
import {professionalIndustries,linkProfessionalIndustries} from './src/professional-industry.mjs';
const here=path.dirname(fileURLToPath(import.meta.url));
const digest=s=>createHash('sha256').update(s).digest('hex');
const exactSha='16d191add693202401e54474c00fa1d0514a8d0054a504d8c996cd6ec882a2e3';
const version='47176c86-2191-4829-a494-cc84c4426fbc';
if(![4,5].includes(process.argv.length)||(process.argv.length===5&&process.argv[4]!=='--industry'))throw Error('Usage: node website/professional-live-candidate.mjs /owner-local/worker.js /owner-local/candidate.mjs [--industry]');
const industry=process.argv[4]==='--industry';
const [input,output]=process.argv.slice(2,4).map(p=>path.resolve(p));
if(!output.endsWith('.mjs')||input===output||path.dirname(input)!==path.dirname(output)||(fs.statSync(path.dirname(output)).mode&0o077)!==0||input.startsWith(here+path.sep)||output.startsWith(here+path.sep))throw Error('Owner-only backup and output directory required');
const bytes=fs.readFileSync(input);
if(bytes.length!==4966601||digest(bytes)!==exactSha)throw Error('Exact reviewed current Worker digest mismatch');
const baseline=bytes.toString('utf8');
if(!Buffer.from(baseline).equals(bytes))throw Error('Source UTF8 conversion mismatch');
const dedup=deduplicateWebsiteAssets(baseline);
const marker='export default withSparkDeviceVoice(';
if(dedup.source.split(marker).length!==2)throw Error('Live outer export changed');
const read=p=>fs.readFileSync(path.join(here,p),'utf8');
const publicPaths=JSON.parse(read('assets/brand/public-paths.json')).concat(JSON.parse(read('community-growth-e01.json')).path);
if(new Set(publicPaths).size!==43)throw Error('Reviewed canonical paths changed');
const wrapper=read('src/professional-wrapper.mjs').replace(/^export function /m,'function ');
const style=read('src/professional-home.css')+(industry?'\n#main.ss-pro-home{background:#07111f;color:#f4f7fd}.ss-pro-home .ss-pro-hero h1{max-width:17ch}':'');
let candidate=dedup.source.replace(marker,'const PROFESSIONAL_BASE_WEBSITE=withSparkDeviceVoice(')+'\n'+wrapper+'\nexport default withProfessionalWebsite(PROFESSIONAL_BASE_WEBSITE,'+JSON.stringify({home:industry?linkProfessionalIndustries(professionalHome):professionalHome,stylesheet:style,publicPaths})+');\n';
if(industry){
 const industryMarker='export default withProfessionalWebsite(PROFESSIONAL_BASE_WEBSITE,';
 if(candidate.split(industryMarker).length!==2)throw Error('professional export marker mismatch');
 const industrySource=read('src/professional-industry.mjs').split('export function withProfessionalIndustries(')[1];
 if(!industrySource)throw Error('industry wrapper source mismatch');
 candidate=candidate.replace(industryMarker,'const PROFESSIONAL_HOME_WEBSITE=withProfessionalWebsite(PROFESSIONAL_BASE_WEBSITE,')+'\nfunction withProfessionalIndustries('+industrySource+'\nexport default withProfessionalIndustries(PROFESSIONAL_HOME_WEBSITE,'+JSON.stringify(professionalIndustries)+','+JSON.stringify(publicPaths)+');\n';
}
const gzipBytes=gzipSync(candidate).length;
if(gzipBytes>3*1024*1024)throw Error('Reviewed compressed size budget exceeded: '+gzipBytes);
const receipt={activeVersion:version,activeSha256:exactSha,activeBytes:bytes.length,activeGzipBytes:gzipSync(bytes).length,assetCount:dedup.assetCount,dictionaryCount:dedup.dictionaryCount,dedupGzipBytes:gzipSync(dedup.source).length,candidateSha256:digest(candidate),candidateBytes:Buffer.byteLength(candidate),candidateGzipBytes:gzipBytes,industryRoutes:industry?professionalIndustries.map(r=>r.path):[],source:'owner-local exact-source candidate; no deployment'};
fs.writeFileSync(output,candidate,{flag:'wx',mode:0o600});
fs.writeFileSync(output+'.receipt.json',JSON.stringify(receipt,null,2)+'\n',{flag:'wx',mode:0o600});
console.log(receipt);
