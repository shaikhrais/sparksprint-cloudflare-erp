import fs from 'node:fs';
import path from 'node:path';
const here=path.dirname(new URL(import.meta.url).pathname);
const assets=JSON.parse(fs.readFileSync(path.join(here,'base-assets.json'),'utf8'));
for(const name of fs.readdirSync(path.join(here,'../public/images')))if(name.endsWith('.webp'))assets['/images/'+name]=[fs.readFileSync(path.join(here,'../public/images',name)).toString('base64'),'image/webp'];
const core=fs.readFileSync(path.join(here,'worker-core.mjs'),'utf8');
fs.mkdirSync(path.join(here,'../dist'),{recursive:true});
fs.writeFileSync(path.join(here,'../dist/published-worker.mjs'),'const ASSETS='+JSON.stringify(assets)+';\n'+core);
console.log('Built campaign recovery release with '+Object.keys(assets).length+' assets');

