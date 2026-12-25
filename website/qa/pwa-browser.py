"""Actual PWA Worker via local secure-context loopback; no production/browser external requests."""
import os,subprocess,json
from pathlib import Path
from playwright.sync_api import sync_playwright
server=Path(__file__).with_name('pwa-browser-server.mjs')
proc=subprocess.Popen(['node',str(server)],stdout=subprocess.PIPE,text=True)
port=int(proc.stdout.readline().strip());origin=f'http://127.0.0.1:{port}'
try:
 with sync_playwright() as p:
  browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_BIN','/tmp/chromium' if Path('/tmp/chromium').is_file() else '/usr/bin/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1','--no-proxy-server'])
  for width,height in [(1440,900),(390,844)]:
   context=browser.new_context(viewport={'width':width,'height':height},service_workers='allow')
   context.route('**/*',lambda route:route.continue_() if route.request.url.startswith(origin+'/') else route.abort())
   page=context.new_page();page.goto(origin+'/',wait_until='domcontentloaded')
   panel=page.locator('[data-ss-pwa-install]');panel.wait_for(timeout=10000)
   panel.locator('summary').click();assert panel.get_by_text('How to install').is_visible();panel.screenshot(path=f'/tmp/sparksprint-pwa-candidate/pwa-install-{width}.png')
   ready=page.evaluate("""async () => Promise.race([navigator.serviceWorker.ready.then(reg=>({scope:reg.scope,active:reg.active?.scriptURL})),new Promise(resolve=>setTimeout(()=>resolve(null),10000))])""")
   assert ready and ready['scope']==origin+'/' and ready['active']==origin+'/sw.js',ready
   page.reload(wait_until='domcontentloaded')
   assert page.evaluate("() => !!navigator.serviceWorker.controller")
   cache=page.evaluate("""async () => {let names=await caches.keys();let c=await caches.open('spark-sprint-pwa-static-v1');return {names,files:(await c.keys()).map(r=>new URL(r.url).pathname).sort()}}""")
   assert cache['names']==['spark-sprint-pwa-static-v1'],cache
   assert len(cache['files'])==10 and all(x.startswith('/pwa/') for x in cache['files']),cache
   cdp=context.new_cdp_session(page)
   result=cdp.send('Page.getAppManifest');assert not result.get('errors'),result.get('errors')
   data=json.loads(result['data']);assert data['display']=='standalone' and data['start_url']=='/' and len(data['icons'])==4
   try: installability=cdp.send('Page.getInstallabilityErrors').get('installabilityErrors',[])
   except Exception: installability=['CDP method unavailable']
   print(f'{width}×{height} manifest/browser installability diagnostics: {installability}',flush=True)
   assert not any(isinstance(x,dict) and x.get('errorId') in ['manifest-missing-suitable-icon','manifest-empty','start-url-not-valid','manifest-display-not-supported','no-manifest','not-in-scope'] for x in installability),installability
   # Synthetic POST is gated off; do not send any contact details.
   status=page.evaluate("""async () => (await fetch('/api/michael/chat',{method:'POST',headers:{'content-type':'application/json'},body:'{"message":"synthetic check"}'})).status""")
   assert status==503
   page.goto(origin+'/contact-us/',wait_until='domcontentloaded');assert page.locator('[data-ss-pwa-install]').count()==1
   cache_after=page.evaluate("""async () => (await (await caches.open('spark-sprint-pwa-static-v1')).keys()).map(r=>new URL(r.url).pathname).sort()""")
   assert cache_after==cache['files']
   context.set_offline(True);page.goto(origin+'/',wait_until='domcontentloaded');assert page.get_by_role('heading',name='You’re offline').is_visible();assert page.get_by_text('Chat and contact forms require a connection.',exact=False).is_visible();page.screenshot(path=f'/tmp/sparksprint-pwa-candidate/pwa-offline-{width}.png')
   context.set_offline(False);page.goto(origin+'/',wait_until='domcontentloaded');assert panel.count()==1
   print(f'PASS {width}×{height}: actual active service worker, manifest, static-only CacheStorage, chat/contact untouched, offline home, online recovery',flush=True)
   context.close()
  browser.close()
finally:
 proc.terminate();proc.wait(timeout=5)
