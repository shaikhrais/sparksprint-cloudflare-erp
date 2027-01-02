"""Run only in an isolated approved local Chromium environment."""
from pathlib import Path
from subprocess import Popen, PIPE
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
import os

here = Path(__file__).resolve().parent
server = Popen(["node", str(here / "preview.mjs")], stdout=PIPE, text=True)
try:
    port = int(server.stdout.readline().strip())
    root = f"http://127.0.0.1:{port}"
    with sync_playwright() as p:
        options = {}
        if os.environ.get("CHROMIUM_BIN"):
            options["executable_path"] = os.environ["CHROMIUM_BIN"]
        browser = p.chromium.launch(**options)
        for width in (1536, 768, 390, 320):
            context = browser.new_context(viewport={"width": width, "height": 1000}, reduced_motion="reduce", service_workers="block")
            page = context.new_page()
            def local_only(route):
                if urlparse(route.request.url).netloc != f"127.0.0.1:{port}" or route.request.method not in ("GET", "HEAD"):
                    route.abort()
                else:
                    route.continue_()
            page.route("**/*", local_only)
            page.goto(root)
            page.locator("main.ss-pro-home h1").wait_for()
            assert page.locator("main.ss-pro-home h1").count() == 1
            assert page.locator(".ss-pro-preview").is_visible()
            assert page.locator(".ss-pro-preview").evaluate("(el)=>getComputedStyle(el).animationName") == "none"
            assert page.locator("main").evaluate("(el)=>el.scrollWidth<=document.documentElement.clientWidth + 2")
            assert page.locator("main a[href='/offers/']").count() >= 1
            assert page.locator("#ss-pro-workflows").is_visible()
            closer = page.locator("main a[data-ss-consultation]").first
            closer.click()
            page.locator("#ss-consultation-dialog[open]").wait_for()
            page.keyboard.press("Escape")
            assert not page.locator("#ss-consultation-dialog").evaluate("(el)=>el.open")
            assert closer.evaluate("(el)=>el===document.activeElement")
            context.close()
        browser.close()
finally:
    server.terminate()
    server.wait(timeout=5)
