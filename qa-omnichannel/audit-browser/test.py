"""Actual Worker QA staff UI, Chromium with two viewport sizes, no external requests."""
import os, subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
for width,height in [(1440,900),(390,844)]:
    proc=subprocess.Popen(['node',str(Path(__file__).with_name('server.mjs'))],stdout=subprocess.PIPE,text=True)
    origin='http://127.0.0.1:'+proc.stdout.readline().strip()
    try:
        with sync_playwright() as p:
            executable=os.environ.get('CHROMIUM_BIN')
            options={'headless':True,'args':['--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1','--no-proxy-server']}
            if executable:options['executable_path']=executable
            browser=p.chromium.launch(**options)
            ctx=browser.new_context(viewport={'width':width,'height':height},service_workers='block')
            external=[];errors=[];held=[];delay_status=[False]
            def route_request(route):
                if route.request.url.startswith(origin+'/'):
                    if delay_status[0] and route.request.method=='PATCH' and '/api/inquiries/' in route.request.url:
                        delay_status[0]=False
                        held.append((route,route.fetch()))
                    else:route.continue_()
                else:external.append(route.request.url);route.abort()
            ctx.route('**/*',route_request)
            page=ctx.new_page();page.on('pageerror',lambda e:errors.append(str(e)))
            page.goto(origin+'/',wait_until='domcontentloaded')
            expect(page.locator('#login')).to_be_visible()
            assert page.locator('#app').is_hidden()
            assert page.locator('meta[name=robots]').get_attribute('content')=='noindex, nofollow'
            page.locator('#token').fill('a'*40);page.locator('#unlock').click()
            expect(page.locator('#auditStatus')).to_have_text('No events logged')
            page.locator('#formFields-inquiryType').select_option('new_service')
            page.locator('#formFields-callbackPermission').select_option('yes')
            page.locator('#formFields-numberConfirmed').select_option('yes')
            page.locator('#consent').check()
            page.get_by_role('button',name='Save test inquiry').click()
            expect(page.locator('#auditRows')).to_contain_text('created')
            expect(page.locator('#rows')).to_contain_text('QA Test Caller')
            expect(page.locator('#followupRows')).to_contain_text('QA Test Caller')
            page.locator('#followupRows').get_by_role('button',name='Follow up').click()
            expect(page.locator('#detailAudit')).to_contain_text('created')
            expect(page.locator('#details')).to_contain_text('QA Test Caller')
            page.locator('#status').select_option('in_progress');page.locator('#saveStatus').click()
            expect(page.locator('#auditRows')).to_contain_text('status_changed')
            page.locator('#rows').get_by_role('button',name='View').click()
            expect(page.locator('#detailAudit')).to_contain_text('status changed')
            # Two actual staff tabs review the same open callback. One changes the
            # history without changing status; the stale tab must not append another.
            callback_tab=ctx.new_page();callback_tab.on('pageerror',lambda e:errors.append(str(e)))
            callback_tab.goto(origin+'/',wait_until='domcontentloaded')
            callback_tab.locator('#token').fill('a'*40);callback_tab.locator('#unlock').click()
            expect(callback_tab.locator('#rows tr').filter(has_text='in progress')).to_have_count(1)
            callback_tab.locator('#rows tr').filter(has_text='in progress').get_by_role('button',name='View').click()
            expect(page.locator('#logFollowup')).to_be_enabled()
            expect(callback_tab.locator('#logFollowup')).to_be_enabled()
            callback_tab.locator('#followupOutcome').select_option('no_answer');callback_tab.locator('#logFollowup').click()
            expect(callback_tab.locator('#auditRows')).to_contain_text('followup_recorded')
            page.locator('#followupOutcome').select_option('resolved');page.locator('#logFollowup').click()
            expect(page.locator('#followupStatus')).to_contain_text('Inquiry changed since review')
            expect(page.locator('#logFollowup')).to_be_disabled()
            expect(page.locator('#saveStatus')).to_be_disabled()
            expect(page.locator('#detail')).to_be_visible()
            page.locator('#close').click()
            page.locator('#rows tr').get_by_role('button',name='View').click()
            expect(page.locator('#followupHistory')).to_contain_text('no answer')
            expect(page.locator('#followupHistory li')).to_have_count(1)
            expect(page.locator('#logFollowup')).to_be_enabled()
            callback_tab.close()
            page.locator('#followupOutcome').select_option('resolved');page.locator('#logFollowup').click()
            expect(page.locator('#auditRows')).to_contain_text('followup_recorded')
            expect(page.locator('#rows')).to_contain_text('resolved')
            # A real delayed response from the current Worker must not close or overwrite
            # a newly opened inquiry. The original PATCH reaches SQLite exactly once.
            page.locator('#formFields-inquiryType').select_option('referral_program')
            page.locator('#formFields-callbackPermission').select_option('no')
            page.locator('#consent').check()
            page.get_by_role('button',name='Save test inquiry').click()
            expect(page.locator('#rows tr')).to_have_count(2)
            first=page.locator('#rows tr').filter(has_text='resolved')
            first.get_by_role('button',name='View').click()
            expect(page.locator('#saveStatus')).to_be_enabled()
            page.locator('#status').select_option('closed')
            delay_status[0]=True
            page.locator('#saveStatus').click()
            for _ in range(100):
                if held:break
                page.wait_for_timeout(20)
            assert held, 'actual Worker response was not delayed'
            expect(page.locator('#saveStatus')).to_be_disabled()
            expect(page.locator('#logFollowup')).to_be_disabled()
            page.locator('#close').click()
            page.locator('#rows tr').filter(has_text='pending').get_by_role('button',name='View').click()
            expect(page.locator('#saveStatus')).to_be_enabled()
            expect(page.locator('#status')).to_have_value('pending')
            route,response=held.pop()
            assert response.status==200
            route.fulfill(response=response)
            page.wait_for_timeout(200)
            expect(page.locator('#detail')).to_be_visible()
            expect(page.locator('#status')).to_have_value('pending')
            page.locator('#close').click()
            page.locator('#refresh').click()
            expect(page.locator('#rows tr').filter(has_text='closed')).to_have_count(1)
            # Independent tabs use the same actual SQLite-backed worker, not a mocked response.
            other=ctx.new_page();other.on('pageerror',lambda e:errors.append(str(e)))
            other.goto(origin+'/',wait_until='domcontentloaded')
            other.locator('#token').fill('a'*40);other.locator('#unlock').click()
            expect(other.locator('#rows tr').filter(has_text='pending')).to_have_count(1)
            page.locator('#rows tr').filter(has_text='pending').get_by_role('button',name='View').click()
            other.locator('#rows tr').filter(has_text='pending').get_by_role('button',name='View').click()
            expect(page.locator('#saveStatus')).to_be_enabled()
            expect(other.locator('#saveStatus')).to_be_enabled()
            other.locator('#status').select_option('resolved');other.locator('#saveStatus').click()
            expect(other.locator('#rows tr').filter(has_text='resolved')).to_have_count(1)
            page.locator('#status').select_option('in_progress');page.locator('#saveStatus').click()
            expect(page.locator('#followupStatus')).to_contain_text('Inquiry changed since review')
            expect(page.locator('#saveStatus')).to_be_disabled()
            expect(page.locator('#logFollowup')).to_be_disabled()
            expect(page.locator('#detail')).to_be_visible()
            page.locator('#close').click();page.locator('#refresh').click()
            expect(page.locator('#rows tr').filter(has_text='resolved')).to_have_count(1)
            page.locator('#rows tr').filter(has_text='resolved').get_by_role('button',name='View').click()
            expect(page.locator('#status')).to_have_value('resolved')
            expect(page.locator('#saveStatus')).to_be_enabled()
            page.locator('#close').click();other.close()
            # Both staff tabs start from the same unsaved preference revision.
            prefs_tab=ctx.new_page();prefs_tab.on('pageerror',lambda e:errors.append(str(e)))
            prefs_tab.goto(origin+'/',wait_until='domcontentloaded')
            prefs_tab.locator('#token').fill('a'*40);prefs_tab.locator('#unlock').click()
            expect(prefs_tab.locator('#saveNotification')).to_be_enabled()
            expect(prefs_tab.locator('#ownerEmail')).to_have_value('')
            page.locator('#ownerEmail').fill('fixture@example.invalid')
            page.locator('#emailRequested').check();page.get_by_role('button',name='Save notification settings').click()
            expect(page.locator('#auditRows')).to_contain_text('settings_changed')
            assert 'fixture@example.invalid' not in page.locator('#auditRows').inner_text()
            prefs_tab.locator('#clientWhatsappRequested').check()
            prefs_tab.locator('#saveNotification').click()
            expect(prefs_tab.locator('#notificationStatus')).to_contain_text('Notification preferences changed since review')
            expect(prefs_tab.locator('#saveNotification')).to_be_disabled()
            expect(prefs_tab.locator('#reloadNotification')).to_be_enabled()
            prefs_tab.locator('#reloadNotification').click()
            expect(prefs_tab.locator('#ownerEmail')).to_have_value('fixture@example.invalid')
            expect(prefs_tab.locator('#emailRequested')).to_be_checked()
            expect(prefs_tab.locator('#clientWhatsappRequested')).not_to_be_checked()
            expect(prefs_tab.locator('#saveNotification')).to_be_enabled()
            prefs_tab.locator('#clientWhatsappRequested').check();prefs_tab.locator('#saveNotification').click()
            expect(prefs_tab.locator('#notificationStatus')).to_contain_text('Delivery is still disabled')
            page.locator('#reloadNotification').click()
            expect(page.locator('#clientWhatsappRequested')).to_be_checked()
            expect(page.locator('#ownerEmail')).to_have_value('fixture@example.invalid')
            prefs_tab.close()

            page.locator('#apiContract').click();expect(page.locator('#apiContractJson')).to_contain_text('"/api/audit"')
            page.locator('#lock').click();expect(page.locator('#login')).to_be_visible()
            for sel in ['#rows','#auditRows','#detailAudit','#details','#apiContractJson']:
                expect(page.locator(sel)).to_have_text('')
            assert page.evaluate("async()=> (await fetch('/api/audit')).status")==401
            assert page.evaluate("()=>localStorage.length===0 && sessionStorage.length===0")
            assert not external,external
            assert not errors,errors
            print(f'PASS {width}x{height}: actual browser staff sign-in, inquiry+callback queue, full detail, status+follow-up+settings audit, OpenAPI, sign-out and no persistent token/record storage',flush=True)
            browser.close()
    finally:
        proc.terminate();proc.wait(timeout=5)
