import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
const here=path.dirname(new URL(import.meta.url).pathname);
const assets=JSON.parse(fs.readFileSync(path.join(here,'base-assets.json'),'utf8'));
for(const name of fs.readdirSync(path.join(here,'../public/images')))if(name.endsWith('.webp'))assets['/images/'+name]=[fs.readFileSync(path.join(here,'../public/images',name)).toString('base64'),'image/webp'];
// Reuse the exact reviewed website mark; the existing mount rewrites the local asset URL.
const brand=fs.readFileSync(path.join(here,'../../website/assets/brand/made-in-canada-gold-v1.webp'));
if(createHash('sha256').update(brand).digest('hex')!=='4320f0764eb2c5c9551662af0e38bd54e7b288dcca10255a6d62c4d14b880f1d')throw Error('Approved brand asset digest differs');
const brandImage='/images/made-in-canada-gold-v1.webp';
assets[brandImage]=[brand.toString('base64'),'image/webp'];
const emblem='<img class="ss-canada-emblem" src="'+brandImage+'" alt="Made in Canada" width="62" height="62" decoding="async">';
for(const [url,asset] of Object.entries(assets)){
 if(url!=='/'&&!/^\/(offers|guides)\/[a-z0-9-]+\/$/.test(url))continue;
 if(!asset[1].startsWith('text/html'))continue;
 const marker=/(<header>[\s\S]*?<a class="wordmark"[^>]*>[\s\S]*?<\/a>)/;
 if(!marker.test(asset[0]))throw Error('Missing public campaign header: '+url);
 asset[0]=asset[0].replace(marker,'$1'+emblem);
}
assets['/style.css'][0]+='\nheader .ss-canada-emblem{width:62px;height:62px;flex:none;object-fit:contain;margin-left:auto;display:block;filter:drop-shadow(0 4px 7px #0003)}@media(max-width:480px){header .ss-canada-emblem{width:52px;height:52px}header .header-cta{flex-basis:100%;text-align:center}}\n';
const core=fs.readFileSync(path.join(here,'worker-core.mjs'),'utf8');
fs.mkdirSync(path.join(here,'../dist'),{recursive:true});
fs.writeFileSync(path.join(here,'../dist/published-worker.mjs'),'const ASSETS='+JSON.stringify(assets)+';\n'+core);
console.log('Built campaign recovery release with '+Object.keys(assets).length+' assets');

