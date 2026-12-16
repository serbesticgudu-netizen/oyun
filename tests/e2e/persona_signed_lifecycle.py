"""Verify shared portrait URLs, including real lifetime with --wall-clock."""

import argparse
import json
import os
import time
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

from persona_portraits import PROJECT, login

SIGNED = "/storage/v1/object/sign/persona-portreleri/"
PHICONE_STAGE = ".theia-stage-portrait img"
CAELITH_IDENTITY = 'img[src*="caelith1-1.png"]'


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("accounts", type=Path)
    parser.add_argument("--base-url", default="http://127.0.0.1:3101")
    parser.add_argument("--wall-clock", action="store_true")
    parser.add_argument("--account-index", type=int, default=0)
    args = parser.parse_args()
    account = json.loads(args.accounts.read_text())[args.account_index]
    base = args.base_url
    proxy = os.getenv("HTTPS_PROXY")

    with sync_playwright() as p:
        browser = p.chromium.launch(
            executable_path="/usr/bin/chromium", args=["--no-sandbox"],
            proxy={"server": proxy, "bypass": "127.0.0.1,localhost"} if proxy else None,
        )
        page = browser.new_page(ignore_https_errors=True, viewport={"width":1366,"height":768})
        page.set_default_timeout(25000)
        credentials = login(page, base, account)
        if not args.wall_clock:
            page.clock.install()
        requests = []
        page.on("request", lambda request: requests.append(request.url) if request.method == "POST" and SIGNED in request.url else None)

        page.goto(base + "/portal/Phicone")
        stage = page.locator(PHICONE_STAGE)
        relation = page.locator(CAELITH_IDENTITY)
        expect(stage).to_be_visible()
        expect(relation).to_have_count(1)
        old_stage = stage.get_attribute("src")
        old_relation = relation.get_attribute("src")
        started = time.monotonic()
        if args.wall_clock:
            print("START real open Portal >5 min", flush=True)
            while time.monotonic() - started < 310:
                page.wait_for_timeout(10_000)
            status = page.request.get(old_stage, headers={"Cache-Control":"no-cache"}).status
            assert status in (400, 401, 403), status
        else:
            # Storage signs to whole server seconds, independently of the browser clock.
            time.sleep(1.2)
            page.clock.fast_forward(276_000)

        for selector, old in [(PHICONE_STAGE, old_stage), (CAELITH_IDENTITY, old_relation)]:
            page.wait_for_function("([selector, old]) => { const src = document.querySelector(selector)?.src; return src && src !== old; }",
                                   arg=[selector, old], timeout=25000)
        refreshed_stage = stage.get_attribute("src")
        assert page.request.get(refreshed_stage).ok
        print("PASS open Portal and relationship portrait renewed", flush=True)

        page.get_by_role("link", name="Sohbet", exact=False).first.click()
        page.wait_for_url("**/chat")
        target = page.get_by_role("button", name="Caelith", exact=True)
        expect(target.locator("img")).to_be_attached()
        count = sum("caelith1-1.png" in url for url in requests)
        target.click()
        expect(page.locator(CAELITH_IDENTITY)).to_have_count(2)
        assert sum("caelith1-1.png" in url for url in requests) == count

        if not args.wall_clock:
            old_chat = target.locator("img").get_attribute("src")
            time.sleep(1.2)
            page.clock.fast_forward(276_000)
            page.wait_for_function("([selector, old]) => { const src = document.querySelector(selector)?.src; return src && src !== old; }",
                                   arg=[CAELITH_IDENTITY, old_chat], timeout=25000)
        page.go_back()
        page.wait_for_url("**/portal/Phicone")
        expect(stage).to_be_visible()
        print("PASS chat deduplication, Portal navigation and return", flush=True)

        if not args.wall_clock:
            hit = []
            def denied(route):
                if "phicone4-5.png" in route.request.url:
                    hit.append(True)
                    route.fulfill(status=403, json={"error":"Unauthorized","message":"Access denied"})
                else:
                    route.continue_()
            page.route("**/storage/v1/object/sign/persona-portreleri/**", denied)
            page.clock.fast_forward(276_000)
            expect(page.locator(".theia-stage-seal")).to_be_visible()
            assert hit
            page.unroute("**/storage/v1/object/sign/persona-portreleri/**", denied)
            page.clock.fast_forward(30_000)

        key, _ = credentials
        anon = page.request.post(PROJECT + SIGNED + "43fa69ee-50b4-491c-acb0-777326e1f97a/phicone4-5.png",
                                 headers={"apikey": key}, data={"expiresIn":300})
        assert not anon.ok
        page.goto(base + "/portal")
        page.get_by_role("button", name="Çıkış", exact=True).click()
        page.wait_for_url(base + "/")
        login(page, base, account)
        page.goto(base + "/portal/Phicone")
        expect(stage).to_be_visible()
        print("PASS signed access denial and logout/login", flush=True)


if __name__ == "__main__":
    main()
