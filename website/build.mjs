import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
const here = path.dirname(fileURLToPath(import.meta.url));
const read = file => fs.readFileSync(path.join(here, file), 'utf8');
const manifest = JSON.parse(read('release-manifest.json'));
const assets = read('public-assets.json');
const editorial = read('src/community-e06.mjs')+'\n'+read('src/community-e09.mjs')+'\n'+read('src/community-e10.mjs')+'\n'+read('src/community-e11.mjs');
const e06Cover = fs.readFileSync(path.join(here,'assets/blog/community-06-membership-1200.webp'));
const e09Cover = fs.readFileSync(path.join(here,'assets/blog/community-09-reconnect-1200.webp'));
if(createHash('sha256').update(e09Cover).digest('hex')!=='e7224972b4314e000abbd2a44d74cd9ce1d8da05e0c464ed4aa3fa43184da68e')throw Error('Episode 09 cover digest differs');
const e10Cover=fs.readFileSync(path.join(here,'assets/blog/community-10-partnerships-1200.webp'));
if(createHash('sha256').update(e10Cover).digest('hex')!=='f650d274524cdaffb724b8955a6418fffb8388be29c04420d378381a23f1aa3a')throw Error('Episode 10 cover digest differs');
const e11Cover=fs.readFileSync(path.join(here,'assets/blog/community-11-automation-1200.webp'));
if(createHash('sha256').update(e11Cover).digest('hex')!=='99a76c32cb9904e1b5a5e14e633a946f13b370e651ed5e86d602d98b1f94f651')throw Error('Episode 11 cover digest differs');
const editorialMarker = 'for(const [path,item] of Object.entries(updates)){';
const baseTail = read('src/production-worker-tail.mjs');
if (baseTail.split(editorialMarker).length !== 2) throw Error('Editorial insertion point changed');
const tail = baseTail.replace(editorialMarker, 'addCommunityEpisode6(output, updates, '+JSON.stringify(e06Cover.toString('base64'))+');\naddCommunityEpisode9(output, updates, '+JSON.stringify(e09Cover.toString('base64'))+');\naddCommunityEpisode10(output, updates, '+JSON.stringify(e10Cover.toString('base64'))+');\n'+'addCommunityEpisode11(output, updates, '+JSON.stringify(e11Cover.toString('base64'))+');\n'+editorialMarker);
const popup = read('src/consultation-popup.mjs').replace(/^export /,'');
const campaignAssets=JSON.parse(read('../landing/published/base-assets.json'));
const formModule=campaignAssets['/form.mjs'][0].replace("'./intake.mjs'","'/assets/ss-consultation-intake-v4.mjs'");
const intakeModule=campaignAssets['/intake.mjs'][0].replace("'/api/public/inquiries'","'/offers/assets/api/public/inquiries'");
if(!formModule.includes('/assets/ss-consultation-intake-v4.mjs')||!intakeModule.includes('/offers/assets/api/public/inquiries'))throw Error('Published inquiry dependency contract changed');
const formerArtifact = editorial + '\n' + 'const BLOG_CARD_IMAGES=' + read('blog-card-images.json').trim() + ';\nconst CONSULTATION_POPUP_CLIENT=' + JSON.stringify(read('src/consultation-popup-client.mjs')) + ';\nconst CONSULTATION_POPUP_CSS=' + JSON.stringify(read('src/consultation-popup.css')) + ';\nconst CONSULTATION_POPUP_FORM=' + JSON.stringify(formModule) + ';\nconst CONSULTATION_POPUP_INTAKE=' + JSON.stringify(intakeModule) + ';\n' + popup + '\nconst WEBSITE_ASSETS=' + assets + tail;
const entry = 'export default withConsultationPopup(';
if(formerArtifact.split(entry).length !== 2) throw Error('Reviewed website wrapper entry changed');
const gold = fs.readFileSync(path.join(here,'assets/brand/made-in-canada-gold-v1.webp'));
const goldHash = createHash('sha256').update(gold).digest('hex');
if (goldHash !== '4320f0764eb2c5c9551662af0e38bd54e7b288dcca10255a6d62c4d14b880f1d') throw Error('Approved brand asset digest differs');
const brandCSS = read('assets/brand/emblem-v1.css');
const brandPaths = JSON.parse(read('assets/brand/public-paths.json'));
if (brandPaths.length !== manifest.publicSitemapCount || new Set(brandPaths).size !== brandPaths.length) throw Error('Approved public path set changed');
const baseArtifact = formerArtifact.replace(entry,'const PUBLIC_WEBSITE = withConsultationPopup(') + '\n' + read('src/canadian-emblem.mjs') + '\nexport default withCanadianEmblem(PUBLIC_WEBSITE, ' + JSON.stringify(gold.toString('base64')) + ', ' + JSON.stringify(brandCSS) + ', ' + JSON.stringify(brandPaths) + ');\n' + manifest.baseProvenanceComment + '\n';
const baseHash = createHash('sha256').update(baseArtifact).digest('hex');
if(baseHash!==manifest.baseCandidateSha256)throw Error('Reviewed pre-chat website artifact changed: '+baseHash);
const stripExports=source=>source.replace(/^export\s+(?=(?:async\s+)?function\s|const\s)/gm,'');
const kernel=stripExports(read('src/michael-chat.mjs'));
const publicKnowledge=stripExports(read('src/michael-public-knowledge.mjs'));
const wrapper=stripExports(read('src/michael-chat-wrapper.mjs'));
const stockSource=read('src/michael-chat-stock-voice.mjs'),stock=stripExports(stockSource);
const stockModule=await import('./src/michael-chat-stock-voice.mjs');
const publicCorpus=(await import('./src/michael-public-knowledge.mjs')).publicKnowledge;
const voiceManifest=JSON.parse(read('assets/michael-chat-voice/manifest.json'));
if(voiceManifest.version!==1||voiceManifest.provider!=='pocket-tts'||voiceManifest.voice!=='michael'||voiceManifest.audience!=='public')throw Error('Invalid public-only voice manifest');
const publicVoiceAssets=Object.create(null);
for(const [id,entry] of Object.entries(voiceManifest.entries)){
 const answer=id==='public-wait-slogan'?stockModule.WAIT_SLOGAN:publicCorpus.find(x=>x.id===id&&x.audience==='public')?.answer;
 if(!answer||createHash('sha256').update(answer).digest('hex')!==entry.answerSha256)throw Error('Public voice answer digest changed: '+id);
 const url=stockModule.voiceAssetPath('public',id,entry.answerSha256);
 const bytes=fs.readFileSync(path.join(here,'assets/michael-chat-voice',path.basename(url)));
 if(bytes.length!==entry.bytes||createHash('sha256').update(bytes).digest('hex')!==entry.audioSha256||bytes.length>3*1024*1024)throw Error('Public voice asset digest/size changed: '+id);
 publicVoiceAssets[url]={base64:bytes.toString('base64'),bytes:bytes.length};
}
const waitBody=stockModule.waitSloganReply('public');
const waitVoice=await stockModule.selectMichaelStockVoice(waitBody,'public',voiceManifest);
const waitReply=waitVoice?{...waitBody,voice:waitVoice}:null;
const clientSource='const MICHAEL_WAIT_REPLY='+JSON.stringify(waitReply)+';\n'+read('src/michael-chat-client.mjs');
const finalEntry='export default withCanadianEmblem(';
if(baseArtifact.split(finalEntry).length!==2)throw Error('Reviewed final wrapper entry changed');
const michaelArtifact=baseArtifact.replace(finalEntry,'const MICHAEL_BASE_WEBSITE = withCanadianEmblem(')
 + '\nconst MICHAEL_PUBLIC_ENGINE=(()=>{\n'+kernel+'\n'+publicKnowledge+'\nreturn {handleMichaelChat,createCloudflareRateLimiter,createServiceRateLimiter,publicKnowledge};\n})();\n'
 + '\nconst MICHAEL_VOICE_ENGINE=(()=>{\n'+stock+'\nreturn {selectMichaelStockVoice};\n})();\n'+ wrapper+'\nexport default withMichaelWebsiteChat(MICHAEL_BASE_WEBSITE,{handle:MICHAEL_PUBLIC_ENGINE.handleMichaelChat,createLimiter:MICHAEL_PUBLIC_ENGINE.createCloudflareRateLimiter,createServiceLimiter:MICHAEL_PUBLIC_ENGINE.createServiceRateLimiter,knowledge:MICHAEL_PUBLIC_ENGINE.publicKnowledge,client:'+JSON.stringify(clientSource)+',stylesheet:'+JSON.stringify(read('src/michael-chat.css'))+',publicPaths:'+JSON.stringify(brandPaths)+',voiceManifest:'+JSON.stringify(voiceManifest)+',voiceAssets:'+JSON.stringify(publicVoiceAssets)+',stockClient:'+JSON.stringify(stockSource)+',selectVoice:MICHAEL_VOICE_ENGINE.selectMichaelStockVoice});\n'+manifest.pwaBaseProvenanceComment+'\n';
const prePwaDigest=createHash('sha256').update(michaelArtifact).digest('hex');
if(prePwaDigest!==manifest.pwaBaseCandidateSha256)throw Error('Verified Michael website candidate changed before PWA wrapping: '+prePwaDigest);
const iconManifest=JSON.parse(read('assets/pwa/icon-manifest.json'));
const iconFiles={'icon-32-v1.png':'image/png','apple-touch-icon-v1.png':'image/png','icon-192-v1.png':'image/png','icon-512-v1.png':'image/png','maskable-192-v1.png':'image/png','maskable-512-v1.png':'image/png','favicon-v1.ico':'image/x-icon','spark-icon-v1.svg':'image/svg+xml'};
const pwaAssets=Object.create(null);
for(const [name,e] of Object.entries(iconManifest)){
 const bytes=fs.readFileSync(path.join(here,'assets/pwa',name));
 if(bytes.length!==e.bytes||createHash('sha256').update(bytes).digest('hex')!==e.sha256)throw Error('PWA icon asset digest differs: '+name);
 if(Object.hasOwn(iconFiles,name))pwaAssets['/pwa/'+name]={body:bytes.toString('base64'),bytes:bytes.length,type:iconFiles[name]};
}
if(Object.keys(pwaAssets).length!==Object.keys(iconFiles).length)throw Error('PWA icon asset missing');
const pwaEntry='export default withMichaelWebsiteChat(';
if(michaelArtifact.split(pwaEntry).length!==2)throw Error('Reviewed Michael wrapper entry changed');
const layoutBaseArtifact=michaelArtifact.replace(pwaEntry,'const PWA_BASE_WEBSITE=withMichaelWebsiteChat(')
 + '\n'+read('src/pwa-wrapper.mjs')+'\nexport default withSparkSprintPwa(PWA_BASE_WEBSITE,{publicPaths:'+JSON.stringify(brandPaths)+',assets:'+JSON.stringify(pwaAssets)+',serviceWorker:'+JSON.stringify(read('src/pwa-service-worker.js'))+',manifest:'+JSON.stringify(read('assets/pwa/manifest.webmanifest'))+',client:'+JSON.stringify(read('src/pwa-install.mjs'))+',stylesheet:'+JSON.stringify(read('src/pwa-install.css'))+',offline:'+JSON.stringify(read('assets/pwa/offline-v1.html'))+'});\n'+manifest.layoutBaseProvenanceComment+'\n';
const layoutBaseDigest=createHash('sha256').update(layoutBaseArtifact).digest('hex');
if(layoutBaseDigest!==manifest.layoutBaseCandidateSha256)throw Error('Reviewed pre-spacing website artifact changed: '+layoutBaseDigest);
const spacingEntry='export default withSparkSprintPwa(';
if(layoutBaseArtifact.split(spacingEntry).length!==2)throw Error('Reviewed spacing wrapper entry changed');
const artifact=layoutBaseArtifact.replace(spacingEntry,'const SPACING_BASE_WEBSITE=withSparkSprintPwa(')
 + '\n'+read('src/website-spacing.mjs')+'\nexport default withWebsiteSpacing(SPACING_BASE_WEBSITE,{publicPaths:'+JSON.stringify(brandPaths)+',stylesheet:'+JSON.stringify(read('src/website-spacing.css'))+'});\n'+manifest.provenanceComment+'\n';
if(gzipSync(artifact).length>3*1024*1024)throw Error('Candidate exceeds reviewed 3 MiB compressed build budget');
const sha256 = createHash('sha256').update(artifact).digest('hex');
if (sha256 !== manifest.candidateSha256) throw Error('Release artifact digest differs from manifest. Computed '+sha256+'. Review changes and update candidateSha256 before release.');
fs.mkdirSync(path.join(here, 'dist'), { recursive: true });
fs.writeFileSync(path.join(here, 'dist/worker.mjs'), artifact);
fs.writeFileSync(path.join(here, 'dist/worker.js'), artifact);
console.log('Built production Worker from ' + Object.keys(JSON.parse(assets)).length + ' base assets and all recovered live wrappers; SHA256 ' + sha256);

