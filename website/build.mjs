import fs from 'node:fs';
import path from 'node:path';
const here=path.dirname(new URL(import.meta.url).pathname);
const assets=JSON.parse(fs.readFileSync(path.join(here,'public-assets.json'),'utf8'));
const core=fs.readFileSync(path.join(here,'src/worker.mjs'),'utf8').replace('export function','function');
fs.mkdirSync(path.join(here,'dist'),{recursive:true});fs.writeFileSync(path.join(here,'dist/worker.mjs'),'const WEBSITE_ASSETS='+JSON.stringify(assets)+';\n'+core+'\nexport default makeWebsiteWorker(WEBSITE_ASSETS);');
console.log('Built website release with '+Object.keys(assets).length+' assets');

