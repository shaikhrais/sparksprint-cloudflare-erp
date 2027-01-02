"""Loopback-only acceptance for the exported public design preview.

Run: python browser-interactive.py /path/to/public-design-preview-interactive [--screenshots /path]
Use Playwright Chromium or CHROMIUM_BIN. No Worker source or live API needed.
"""
import argparse
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from threading import Thread
import os
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument("preview")
parser.add_argument("--screenshots")
args = parser.parse_args()
root = Path(args.preview).resolve()
assert (root / "index.html").is_file()
class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *_args): pass
    def do_GET(self):
        if self.path == "/favicon.ico":
            self.send_response(204);self.end_headers()
        else: super().do_GET()
server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Handler, directory=str(root)))
Thread(target=server.serve_forever, daemon=True).start()
origin = f"http://127.0.0.1:{server.server_address[1]}"
try:
    with sync_playwright() as p:
        launch = {"executable_path": os.environ["CHROMIUM_BIN"]} if os.environ.get("CHROMIUM_BIN") else {}
        browser = p.chromium.launch(**launch)
        for width, motion in [(390, "reduce"), (1440, "no-preference")]:
            context = browser.new_context(viewport={"width": width, "height": 950}, reduced_motion=motion, service_workers="block")
            page = context.new_page()
            errors, external = [], []
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.on("console", lambda message: errors.append(message.text) if message.type == "error" else None)
            def local_only(route):
                if urlparse(route.request.url).netloc != urlparse(origin).netloc or route.request.method not in ("GET", "HEAD"):
                    external.append(route.request.url)
                    route.abort()
                else: route.continue_()
            page.route("**/*", local_only)
            page.goto(origin + "/index.html", wait_until="load")
            assert page.locator("main.ss-pro-home h1").count() == 1
            assert page.locator("[data-ss-carousel]").count() == 2
            for group in page.locator("[data-ss-carousel]").all():
                track = group.locator("[data-ss-carousel-track]")
                control = group.locator("[data-ss-carousel-controls]")
                prev = group.locator("[data-ss-carousel-prev]")
                nxt = group.locator("[data-ss-carousel-next]")
                status = group.locator("[data-ss-carousel-status]")
                control.wait_for(state="visible")
                assert track.evaluate("(el)=>el.scrollWidth>el.clientWidth+3")
                assert "x" in track.evaluate("(el)=>getComputedStyle(el).scrollSnapType")
                # Let initial layout/ResizeObserver and native scroll snap settle;
                # the actual first-card position and Previous state must agree.
                # This intentionally does not click, focus or scroll the track.
                page.evaluate("()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))")
                geometry = track.evaluate("""(el)=>{const rect=el.getBoundingClientRect();return {left:el.scrollLeft,max:el.scrollWidth-el.clientWidth,firstCardX:el.firstElementChild.getBoundingClientRect().left-rect.left,clientLeft:el.clientLeft,padding:getComputedStyle(el).paddingInlineStart,scrollPadding:getComputedStyle(el).scrollPaddingInlineStart,focus:document.activeElement===el}}""")
                assert geometry["left"] < 2 and abs(geometry["firstCardX"] - geometry["clientLeft"]) < 2, f"Unexpected initial snap geometry {width}px: {geometry}"
                assert prev.get_attribute("aria-disabled") == "true", f"Previous enabled on initial first card {width}px: {geometry}"
                assert "of " in status.inner_text()
                if motion == "reduce":
                    assert track.evaluate("(el)=>getComputedStyle(el).scrollBehavior") == "auto"
                nxt.click()
                page.wait_for_function("(el)=>el.scrollLeft>4", arg=track.element_handle())
                track.focus()
                page.keyboard.press("End")
                page.wait_for_function("(el)=>el.scrollWidth-el.clientWidth-el.scrollLeft<3", arg=track.element_handle())
                page.wait_for_function("(el)=>el.getAttribute('aria-disabled')==='true'", arg=nxt.element_handle())
                assert track.evaluate("(el)=>document.activeElement===el")
                page.keyboard.press("Home")
                page.wait_for_function("(el)=>el.scrollLeft<3", arg=track.element_handle())
                page.wait_for_function("(el)=>el.getAttribute('aria-disabled')==='true'", arg=prev.element_handle())
                assert track.evaluate("(el)=>document.activeElement===el")
            detail = page.locator(".ss-pro-demo-details")
            detail.locator("summary").click()
            assert detail.evaluate("(el)=>el.open")
            detail.locator("summary").click()
            assert not detail.evaluate("(el)=>el.open")
            assert page.evaluate("document.documentElement.scrollWidth<=window.innerWidth+2"), f"page overflow at {width}px"
            assert not external, "External request attempted"
            assert not errors, "Browser error in isolated preview"
            if args.screenshots:
                out=Path(args.screenshots);out.mkdir(parents=True,exist_ok=True)
                page.evaluate("window.scrollTo(0,0)")
                page.screenshot(path=str(out / f"professional-{width}.png"), full_page=True, animations="disabled")
            print(f"PASS {width}px {motion}: both carousels, controls, keyboard, sample disclosure, no page overflow or browser errors")
            context.close()
        browser.close()
finally:
    server.shutdown();server.server_close()
