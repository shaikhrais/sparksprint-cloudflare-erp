"""Actual candidate worker + local Chromium; all browser network requests intercepted."""
import json,os,subprocess,urllib.request,urllib.error
from pathlib import Path
from playwright.sync_api import sync_playwright
server=Path(__file__).with_name('michael-chat-browser-server.mjs')
class NoRedirect(urllib.request.HTTPRedirectHandler):
 def redirect_request(self,*args,**kwargs): return None
opener=urllib.request.build_opener(NoRedirect())
proc=subprocess.Popen(['node',str(server)],stdout=subprocess.PIPE,text=True)
port=int(proc.stdout.readline().strip())
try:
 with sync_playwright() as p:
  browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_BIN','/tmp/chromium' if Path('/tmp/chromium').is_file() else '/usr/bin/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
  for width,height in [(1440,900),(390,844)]:
   context=browser.new_context(viewport={'width':width,'height':height})
   events=[]; inquiry_posts=[]; stalled=[]; audio_requests=[]
   def route_handler(route):
    from urllib.parse import urlsplit
    req=route.request;u=urlsplit(req.url)
    if u.scheme!='https' or u.netloc!='sparksprint.ca': return route.abort()
    target=f'http://127.0.0.1:{port}'+u.path+('?' + u.query if u.query else '')
    if u.path.startswith('/assets/michael-chat-voice/'): audio_requests.append(u.path)
    if u.path=='/api/michael/chat':
     payload=json.loads(req.post_data or '{}');events.append(payload)
     if payload.get('message')=='QA timeout test': stalled.append(route);return
    if u.path.endswith('/api/public/inquiries') and req.method=='POST': inquiry_posts.append(req.post_data);return route.abort()
    try:
     r=opener.open(urllib.request.Request(target,method=req.method,data=req.post_data_buffer,headers={k:v for k,v in req.headers.items() if k.lower() in ['content-type','accept','origin']}),timeout=5)
    except urllib.error.HTTPError as e:r=e
    body=r.read();heads={k:v for k,v in r.headers.items() if k.lower() not in ['content-length','transfer-encoding','connection','content-encoding']}
    route.fulfill(status=r.status,body=body,headers=heads)
   context.route('**/*',route_handler)
   page=context.new_page();page.clock.install();page.goto('https://sparksprint.ca/',wait_until='domcontentloaded')
   baseline_width=page.evaluate('document.documentElement.scrollWidth')
   launch=page.get_by_role('button',name='Ask Michael',exact=False);page.locator('#ss-privacy-banner').wait_for(state='attached')
   help_launch=page.get_by_role('link',name='Help with Michael chat')
   assert not help_launch.is_visible()
   page.clock.fast_forward(31000);help_launch.wait_for(timeout=4000)
   assert help_launch.locator('.ss-michael-help-arrow').evaluate('(el)=>getComputedStyle(el).animationIterationCount')=='3'
   page.emulate_media(reduced_motion='reduce')
   assert help_launch.locator('.ss-michael-help-arrow').evaluate('(el)=>getComputedStyle(el).animationName')=='none'
   page.emulate_media(reduced_motion='no-preference');page.screenshot(path=f'/tmp/michael-website-candidate/help-launch-{width}.png');help_launch.click(timeout=8000)
   assert page.locator('[data-michael-help-panel]').is_visible() and not help_launch.is_visible()
   assert page.locator('[data-michael-help-retry]').is_disabled() and events==[]
   page.screenshot(path=f'/tmp/michael-website-candidate/help-{width}.png')
   page.get_by_role('button',name='Close Michael chat').click();launch.click(timeout=8000)
   page.screenshot(path=f'/tmp/michael-website-candidate/menu-{width}.png');assert 'Voice assistant' in page.locator('.ss-michael-mode-unavailable').inner_text()
   assert 'Live voice not available yet' in page.locator('.ss-michael-mode-unavailable').inner_text()
   page.get_by_role('button',name='Text chat',exact=False).click()
   assert page.locator('[data-michael-preconnect]').is_visible();page.screenshot(path=f'/tmp/michael-website-candidate/promo-{width}.png')
   assert events==[] and audio_requests==[]
   page.locator('[data-michael-play-intro]').click()
   page.wait_for_timeout(300);assert len(audio_requests)==1 and 'public-wait-slogan-' in audio_requests[0]
   skip=page.get_by_role('button',name='Skip · Connect now',exact=False)
   if skip.is_visible():
    try: skip.click(timeout=750)
    except Exception: pass
   page.locator('[data-michael-chat]').wait_for(timeout=5000)
   assert page.locator('[data-michael-chat]').is_visible() and not page.locator('[data-michael-audio-panel]').is_visible()
   assert page.locator('[data-michael-audio-panel] audio').get_attribute('src') is None
   question=page.get_by_label('Your question');question.fill('What services does Spark Sprint offer?')
   page.evaluate("""() => { window.fixturePromoObserved=false; let promo=document.querySelector('[data-michael-promo]'); new MutationObserver(()=>{if(!promo.hidden)window.fixturePromoObserved=true}).observe(promo,{attributes:true,attributeFilter:['hidden']}); }""")
   page.locator('#ss-michael-dialog .ss-michael-compose button[type=submit]').click()
   page.get_by_text('Answer received.',exact=True).wait_for(timeout=10000)
   assert len(events)==1 and events[0]=={'message':'What services does Spark Sprint offer?'}
   assert page.locator('.ss-michael-assistant').count()==2
   play_answer=page.locator('.ss-michael-answer-play');play_answer.wait_for(timeout=4000);assert len(audio_requests)==1
   play_answer.click();media=page.locator('[data-michael-audio-panel] audio');media.wait_for(state='visible',timeout=8000);assert (media.get_attribute('src') or '').startswith('blob:')
   assert len(audio_requests)==2 and 'public-services-' in audio_requests[1]
   for _ in range(40):
    if media.evaluate('(el)=>el.readyState>=1'): break
    page.wait_for_timeout(100)
   assert media.evaluate('(el)=>el.readyState>=1')
   assert page.locator('[data-michael-audio-panel] audio').evaluate('(el)=>el.duration')>0
   page.screenshot(path=f'/tmp/michael-website-candidate/audio-{width}.png')
   page.locator('[data-michael-stop-audio]').click();assert not page.locator('[data-michael-audio-panel]').is_visible()
   assert page.locator('[data-michael-audio-panel] audio').get_attribute('src') is None
   assert page.evaluate('window.fixturePromoObserved') and not page.locator('[data-michael-promo]').is_visible()
   actual_width=page.evaluate('document.documentElement.scrollWidth')
   assert actual_width<=max(baseline_width,width)+1, (width,baseline_width,actual_width)
   assert page.locator('#ss-michael-dialog').evaluate('(el)=>el.scrollWidth <= el.clientWidth+1')
   box=page.locator('#ss-michael-dialog').bounding_box()
   assert box and box['x']>=0 and box['x']+box['width']<=width+1 and box['y']>=0 and box['height']<=height
   assert page.locator('#ss-michael-dialog .ss-michael-compose button').is_visible()
   page.screenshot(path=f'/tmp/michael-website-candidate/chat-{width}.png')
   # Real provider response succeeded above; deliberately hold a second request in this test route only.
   question.fill('QA timeout test');page.locator('#ss-michael-dialog .ss-michael-compose button[type=submit]').click()
   page.wait_for_timeout(100);assert stalled and len(events)==2 and len(audio_requests)==2
   page.locator('[data-michael-play-wait]').click();page.wait_for_timeout(250);assert len(audio_requests)==3 and 'public-wait-slogan-' in audio_requests[2]
   page.clock.fast_forward(31000);assert not page.locator('[data-michael-audio-panel]').is_visible() and page.locator('[data-michael-audio-panel] audio').get_attribute('src') is None
   page.locator('[data-michael-help-callout]').wait_for(timeout=4000)
   assert 'No reply within 30 seconds' in page.locator('[data-michael-status]').inner_text()
   assert question.input_value()=='QA timeout test' and not question.is_disabled()
   assert page.locator('.ss-michael-assistant').count()==2
   page.screenshot(path=f'/tmp/michael-website-candidate/help-stalled-{width}.png')
   try: stalled[0].fulfill(status=200,content_type='application/json',body=json.dumps({'ok':True,'answer':'Stale test answer','sourceIds':[]}))
   except Exception: pass # Browser may cancel the synthetic route on abort.
   page.wait_for_timeout(100);assert page.locator('.ss-michael-assistant').count()==2
   page.locator('[data-michael-help-open]').click();assert page.locator('[data-michael-help-panel]').is_visible()
   assert not page.locator('[data-michael-help-callout]').is_visible()
   page.locator('[data-michael-help-retry]').click();assert question.input_value()=='QA timeout test' and len(events)==2
   page.get_by_role('button',name='All modes',exact=False).click()
   page.get_by_role('button',name='Text chat',exact=False).click()
   assert page.locator('[data-michael-chat]').is_visible()
   page.get_by_role('button',name='All modes',exact=False).click()
   page.get_by_role('button',name='Text chat',exact=False).click()
   page.locator('[data-michael-chat]').wait_for(timeout=5000)
   assert len(events)==2
   page.get_by_role('button',name='Clear chat').click()
   assert page.locator('.ss-michael-message').count()==1
   page.get_by_role('button',name='Close Michael chat').click()
   assert launch.is_visible()
   launch.click();page.get_by_role('button',name='Request a follow-up',exact=False).click()
   contact=page.locator('[data-michael-contact-form]');page.screenshot(path=f'/tmp/michael-website-candidate/contact-{width}.png')
   contact.get_by_label('First name').fill('QA');contact.get_by_label('Last name').fill('Fixture')
   contact.get_by_label('Mobile (10 digits)').fill('123')
   contact.get_by_label('Email').fill('qa@example.invalid')
   contact.get_by_role('button',name='Review and continue',exact=False).click()
   assert contact.is_visible() and not contact.get_by_label('Mobile (10 digits)').evaluate('(el)=>el.validity.valid')
   contact.get_by_label('Mobile (10 digits)').fill('2895550100')
   contact.get_by_role('button',name='Review and continue',exact=False).click()
   existing=page.locator('#ss-consultation-dialog')
   existing.wait_for(timeout=5000)
   assert existing.locator('input[name=name]').input_value()=='QA Fixture'
   assert existing.locator('input[name=phone]').input_value()=='2895550100'
   assert existing.locator('input[name=email]').input_value()=='qa@example.invalid'
   assert not existing.locator('input[name=permission]').is_checked()
   assert inquiry_posts==[] and events==[{'message':'What services does Spark Sprint offer?'},{'message':'QA timeout test'}]
   context.close()
   print(f'PASS {width}×{height} actual homepage, menu, intro skip/timeout, typed answer, promo, clear, close, approved Michael MP3 explicit playback/stop/promo cancellation, 30s idle/timeout Help, stale answer ignored, optional contact prefill/no-send, no additional horizontal overflow')
  browser.close()
finally:
 proc.terminate();proc.wait(timeout=5)
