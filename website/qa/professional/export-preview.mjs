// Original public-content-only design preview from an exact reconciled
// candidate; no Worker source, scripts, credentials or live actions included.
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
if(process.argv.length!==4)throw Error('Usage: node export-preview.mjs owner-local/candidate.mjs owner-local/public-preview');
const [source,dir]=process.argv.slice(2).map(x=>path.resolve(x));
if(path.dirname(source)!==path.dirname(dir)||(fs.statSync(path.dirname(dir)).mode&0o077)!==0)throw Error('Owner-local preview directory required');
globalThis.fetch=async()=>new Response('Offline synthetic origin',{status:404});
const {default:worker}=await import(pathToFileURL(source));
const origin='https://sparksprint.ca';
const get=async p=>worker.fetch(new Request(origin+p),{},{});
const map={'/':'index.html','/solutions/clinics/':'clinics.html','/solutions/home-services/':'home-services.html','/solutions/local-retail/':'local-retail.html'};
const titles={'/':'Home','/solutions/clinics/':'Clinics','/solutions/home-services/':'Trades & home services','/solutions/local-retail/':'Local retail'};
const originalCss=await(await get('/assets/ss-professional-website-v1.css')).text();
const microResponse=await get('/assets/ss-professional-micro-v1.css');
const css=originalCss+(microResponse.status===200?'\n'+await microResponse.text():'');
const scriptResponse=await get('/assets/ss-professional-micro-v1.mjs');
const microScript=scriptResponse.status===200?await scriptResponse.text():'';
if(microScript&&(microScript!==fs.readFileSync(new URL('../../src/professional-micro-client.mjs',import.meta.url),'utf8')||/<\/script|\r|\bfetch\s*\(|XMLHttpRequest|sendBeacon|WebSocket/i.test(microScript)))throw Error('unexpected preview script');
const scriptHash=microScript?createHash('sha256').update(microScript).digest('base64'):'';
const extra='body{margin:0;background:#07111f;color:#f4f7fd;font:16px/1.5 system-ui,sans-serif}.preview-header{background:#102039;border-bottom:1px solid #617d9d55;padding:16px 24px;display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap}.preview-header strong{font-size:1.08rem}.preview-header nav{display:flex;gap:16px;flex-wrap:wrap}.preview-header a{color:#a6c6ff;text-decoration:none}.preview-notice{background:#183149;color:#f4f7fd;padding:12px 24px;font-size:.85rem}.preview-header a:focus-visible{outline:3px solid #65e5f1}.preview-footer{padding:24px;color:#b9c9dc;text-align:center;font-size:.85rem}';
if(!css.includes('ss-pro-home')||/@import|url\(|<\/style/i.test(css))throw Error('unexpected preview stylesheet');
const combined=css+'\n'+extra;
if(combined.includes('\r'))throw Error('unexpected CR in hashed inline style');
const styleHash=createHash('sha256').update(combined).digest('base64');
fs.mkdirSync(dir,{mode:0o700});
fs.writeFileSync(path.join(dir,'professional.css'),combined,{mode:0o600,flag:'wx'});
for(const [route,file] of Object.entries(map)){
 const r=await get(route);if(r.status!==200)throw Error('preview route unavailable');
 const html=await r.text(),parts=html.match(/<main\b[^>]*>[\s\S]*?<\/main>/gi)||[];
 if(parts.length!==1||!parts[0].includes('ss-pro-home')||/<(?:script|iframe|form|dialog|object|embed|img)\b/i.test(parts[0]))throw Error('unexpected preview body');
 const body=parts[0].replace(/\s+(?:data-ss-consultation|aria-haspopup="dialog"|aria-controls="ss-consultation-dialog")/g,'')
  .replace(/href="([^"]+)"/g,(_,h)=>'href="'+(h.startsWith('#')?h:map[h]||'#preview-notice')+'"');
 if(/href="(?:https?:|\/|javascript:)|<script\b|<form\b|<iframe\b|\son[a-z]+=|src="/i.test(body))throw Error('unexpected active preview content');
 const nav=Object.entries(map).map(([p,f])=>'<a href="'+f+'">'+titles[p].replaceAll('&','&amp;')+'</a>').join('');
 const hasScript=route==='/'&&microScript;
 const scriptPolicy=hasScript?"; script-src 'sha256-"+scriptHash+"'":'';
 const page='<!doctype html><html lang="en-CA"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'sha256-'+styleHash+'\''+scriptPolicy+'; base-uri \'none\'; form-action \'none\'"><title>Design preview — '+titles[route].replaceAll('&','&amp;')+'</title><style>'+combined+'</style></head><body class="public-home"><header class="preview-header"><strong>SPARK SPRINT MEDIA</strong><nav aria-label="Design preview pages">'+nav+'</nav></header><p class="preview-notice" id="preview-notice">Design preview only · no live AI, calls, data, forms or external requests. Swipe or use the carousel arrows and keyboard; expand the sample handoff. Navigation header is illustrative.</p>'+body+'<footer class="preview-footer">Spark Sprint Media Inc. · Owner design review · Not production</footer>'+(hasScript?'<script type="module">'+microScript+'</script>':'')+'</body></html>';
 fs.writeFileSync(path.join(dir,file),page,{mode:0o600,flag:'wx'});
}
fs.writeFileSync(path.join(dir,'README.txt'),'Open index.html for an offline public-content-only design preview. The three industry solution links and preview navigation work locally. All live assessment, consultation, privacy and contact actions are disabled. Header is illustrative; no recovered Worker source, credentials, external requests, form submissions, tracking or live services included. Inline CSS and the exact original carousel-only JavaScript have CSP SHA-256 hashes for standalone rendering. Native horizontal exploration, arrow buttons, keyboard navigation and details work offline; no other scripts included. Not proof of browser/layout acceptance.\n',{mode:0o600,flag:'wx'});
console.log('Created four offline public-content-only design preview pages');
