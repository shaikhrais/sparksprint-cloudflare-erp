import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
const here = path.dirname(fileURLToPath(import.meta.url));
const read = file => fs.readFileSync(path.join(here, file), 'utf8');
const manifest = JSON.parse(read('release-manifest.json'));
const assets = read('public-assets.json');
const tail = read('src/production-worker-tail.mjs');
const artifact = 'const BLOG_CARD_IMAGES=' + read('blog-card-images.json').trim() + ';\nconst WEBSITE_ASSETS=' + assets + tail;
const sha256 = createHash('sha256').update(artifact).digest('hex');
if (sha256 !== manifest.candidateSha256) throw Error('Release artifact digest differs from manifest. Review changes and update candidateSha256 before release.');
fs.mkdirSync(path.join(here, 'dist'), { recursive: true });
fs.writeFileSync(path.join(here, 'dist/worker.mjs'), artifact);
console.log('Built production Worker from ' + Object.keys(JSON.parse(assets)).length + ' base assets and all recovered live wrappers; SHA256 ' + sha256);

