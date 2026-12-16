"""Check private portrait access and real Portal rendering, using existing test accounts."""

import argparse
import json
import os
import re
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

PROJECT = "https://qxjwdfhvqgsndimszcdp.supabase.co"
CAELITH = "17cbb359-eafc-4352-a66c-63061c3143f9"
FIELDS = {
    "kimlik_portresi_url": f"{CAELITH}/caelith1-1.png",
    "portal_portresi_url": f"{CAELITH}/caelith4-5.png",
    "tam_boy_portre_url": f"{CAELITH}/caelith2-3.png",
}
probe = "00000000-0000-0000-0000-000000000001/missing.png"


def login(page, base, account):
    page.goto(base + "/giris")
    page.get_by_placeholder("E-posta").fill(account["email"])
    page.get_by_placeholder("Şifre").fill(account["password"])
    with page.expect_response(lambda r: "/auth/v1/token" in r.url) as response:
        page.get_by_role("button", name="Geçit Aç").click()
    assert response.value.ok and response.value.url.startswith(PROJECT)
    page.wait_for_url(base + "/portal", timeout=25000)
    return response.value.request.headers["apikey"], response.value.json()


def decoded(locator, marker):
    expect(locator).to_have_attribute("src", re.compile(marker), timeout=20000)


def security(page, credentials, admin=False):
    key, token = credentials
    api = page.request
    headers = {"apikey": key, "Authorization": "Bearer " + token["access_token"], "Prefer": "return=representation"}
    target = token["user"]["id"]
    row = api.get(PROJECT + "/rest/v1/karakterler?select=id&kullanici_id=eq." + target, headers=headers)
    assert row.ok and len(row.json()) == 1
    result = api.patch(PROJECT + "/rest/v1/karakterler?select=id&id=eq." + row.json()[0]["id"],
                       headers=headers, data={"kimlik_portresi_url": probe})
    assert result.status == (400 if admin else 403), result.status
    assert result.json()["message"] == ("THEIA_PERSONA_PORTRAIT_PATH_INVALID" if admin else "THEIA_PERSONA_PORTRAIT_ADMIN_ONLY"), result.json().get("code")
    anonymous = api.get(PROJECT + "/storage/v1/object/public/persona-portreleri/" + FIELDS["kimlik_portresi_url"])
    assert not anonymous.ok


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("accounts", type=Path)
    parser.add_argument("--base-url", default="http://127.0.0.1:3101")
    args = parser.parse_args()
    accounts = json.loads(args.accounts.read_text())
    proxy = os.getenv("HTTPS_PROXY")
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(
            executable_path="/usr/bin/chromium", args=["--no-sandbox"],
            proxy={"server": proxy, "bypass": "127.0.0.1,localhost"} if proxy else None,
        )
        page = browser.new_page(ignore_https_errors=True, viewport={"width":1366, "height":768})
        security(page, login(page, args.base_url, accounts[0]))
        stage = page.locator(".theia-stage-portrait")
        medal = page.locator(".theia-avatar-large")
        logs = []
        page.on("request", lambda request: logs.append(request.url))
        for width, height in [(1366,768), (390,844)]:
            page.set_viewport_size({"width":width, "height":height})
            page.goto(args.base_url + "/portal/Caelith")
            decoded(medal.locator("img"), "caelith1-1")
            decoded(stage.locator("img"), "caelith4-5")
            page.wait_for_function("Array.from(document.querySelectorAll('.theia-stage-portrait img,.theia-avatar-large img')).every(img => img.complete && img.naturalWidth > 0)")
            assert not any("caelith2-3" in url for url in logs)
            assert page.evaluate("document.documentElement.scrollWidth") == width
        print("PASS real visited Portal uses distinct images on desktop and mobile", flush=True)

        admin = browser.new_page(ignore_https_errors=True)
        security(admin, login(admin, args.base_url, accounts[1]), admin=True)
        admin.on("request", lambda request: logs.append(request.url))
        admin.goto(args.base_url + "/oyun-arkadaslari")
        admin.get_by_role("button", name=re.compile("Caelith")).first.click()
        decoded(admin.locator('img[src*="caelith4-5"]'), "caelith4-5")
        assert not any("caelith2-3" in url for url in logs)
        admin.get_by_role("button", name="Tam boy göster").click()
        decoded(admin.locator('img[src*="caelith2-3"]'), "caelith2-3")
        page.goto(args.base_url + "/chat")
        decoded(page.get_by_role("button", name="Caelith", exact=True).locator("img"), "caelith1-1")
        print("PASS detail loads full-length only on request and chat loads identity image", flush=True)

        def missing_full(route):
            response = route.fetch()
            data = response.json()
            if isinstance(data, list):
                for row in data:
                    if row.get("id") == CAELITH:
                        row.update(tam_boy_portre_url=None, gorsel_url="/icon-192x192.png")
                route.fulfill(response=response, json=data)
            else:
                route.fulfill(response=response)

        match = "**/rest/v1/karakterler?*"
        admin.route(match, missing_full)
        admin.goto(args.base_url + "/oyun-arkadaslari")
        admin.get_by_role("button", name=re.compile("Caelith")).first.click()
        admin.get_by_role("button", name="Tam boy göster").click()
        decoded(admin.locator("img[alt='Caelith'][src*='/icon-192x192.png']"), "/icon-192x192.png")
        admin.unroute(match, missing_full)
        print("PASS missing full-length portrait uses legacy image", flush=True)

        fixture = {}

        def intercept(route):
            response = route.fetch()
            data = response.json()
            if isinstance(data, dict) and data.get("karakter_adi"):
                route.fulfill(response=response, json={**data, **fixture})
            else:
                route.fulfill(response=response)

        page.route(match, intercept)
        for legacy, path in [("/icon-192x192.png", None), ("/icon-192x192.png", probe), (None, None)]:
            fixture.update(gorsel_url=legacy, portal_portresi_url=path, kimlik_portresi_url=None, tam_boy_portre_url=None)
            page.goto(args.base_url + "/portal")
            if legacy:
                decoded(stage.locator("img"), "/icon-192x192.png")
            else:
                expect(stage.locator(".theia-stage-seal")).to_be_visible()
        print("PASS own Portal legacy, broken reference and missing image", flush=True)

        admin.goto(args.base_url + "/admin")
        admin.get_by_role("button", name="Karakterler", exact=True).click()
        admin.get_by_role("button", name=re.compile("Caelith")).click()
        for label in ("Kimlik portresi", "Portal portresi", "Tam boy persona"):
            expect(admin.get_by_role("textbox", name=re.compile(label))).to_be_visible()
        identity = admin.get_by_role("textbox", name=re.compile("Kimlik portresi"))
        identity.fill(FIELDS["tam_boy_portre_url"])
        identity.locator("xpath=ancestor::form").get_by_role("button", name="Kaydet").click()
        expect(admin.get_by_text(re.compile("Beklenen oran 1:1"))).to_be_visible(timeout=20000)
        print("PASS admin editor, ratio validation and private Storage/role checks", flush=True)


if __name__ == "__main__":
    main()
