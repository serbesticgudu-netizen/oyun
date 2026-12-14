"""Run against local Next.js configured for theia-oyun with existing A/B/C credentials."""
import argparse
import json
import os
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("accounts", type=Path)
parser.add_argument("task_id")
parser.add_argument("task_name")
parser.add_argument("--base", default="http://127.0.0.1:3107")
args = parser.parse_args()
accounts = json.loads(args.accounts.read_text())
project = "https://qxjwdfhvqgsndimszcdp.supabase.co"


def login(page, account):
    page.goto(args.base + "/giris")
    page.get_by_placeholder("E-posta").fill(account["email"])
    page.get_by_placeholder("Şifre").fill(account["password"])
    with page.expect_response(lambda response: "/auth/v1/token" in response.url) as response:
        page.get_by_role("button", name="Geçit Aç").click()
    assert response.value.url.startswith(project + "/") and response.value.ok
    page.wait_for_url("**/portal")
    return response.value.request.headers["apikey"]


def api(page, key, path, method="GET", body=None, anonymous=False):
    return page.evaluate(
        """async ({project, key, path, method, body, anonymous}) => {
          const headers = {apikey: key, 'Content-Type': 'application/json'};
          if (!anonymous) {
            const storageKey = Object.keys(localStorage).find(k => k.endsWith('-auth-token'));
            headers.Authorization = 'Bearer ' + JSON.parse(localStorage.getItem(storageKey)).access_token;
          }
          const response = await fetch(project + '/rest/v1/' + path, {
            method, headers, body: body === null ? undefined : JSON.stringify(body)
          });
          const data = await response.text();
          return [response.status, data ? JSON.parse(data) : null];
        }""",
        dict(project=project, key=key, path=path, method=method, body=body, anonymous=anonymous),
    )


def archive(page):
    page.goto(args.base + "/arsiv/kisisel")
    page.get_by_role("button", name="Hafıza", exact=True).click()


with sync_playwright() as playwright:
    proxy = os.getenv("HTTPS_PROXY")
    browser = playwright.chromium.launch(
        executable_path="/usr/bin/chromium",
        args=["--no-sandbox"],
        proxy={"server": proxy, "bypass": "127.0.0.1,localhost"} if proxy else None,
    )
    a, b, c = [browser.new_page(ignore_https_errors=True) for _ in accounts]
    for page in (a, b, c):
        page.set_default_timeout(15_000)
    key = login(a, accounts[0])
    login(b, accounts[1])
    login(c, accounts[2])
    print("PASS three real Auth sessions", flush=True)

    a.goto(args.base + "/arsiv/tabletler")
    category = a.get_by_role("button", name="Kabileler", exact=True)
    for _ in range(2):
        with a.expect_response(lambda response: "/rpc/tablet_kategorisini_arsivle" in response.url) as response:
            category.click()
        assert response.value.ok
        a.get_by_role("button", name="test 1", exact=True).click()
        expect(a.get_by_role("dialog")).to_be_visible()
        a.get_by_role("button", name="Kapat", exact=True).click()
        category.click()
    expect(category).to_be_visible()
    status, rows = api(a, key, "kisisel_arsiv?tip=eq.tablet&referans_id=eq.Kabileler")
    assert status == 200 and len(rows) == 1
    owner = rows[0]["kullanici_id"]
    print("PASS category opens and repeated visits create one archive row", flush=True)

    reference = "referans_id=eq." + args.task_id
    if not api(a, key, "kisisel_arsiv?" + reference)[1]:
        a.goto(args.base + "/gorevler")
        with a.expect_response(lambda response: "/gorev_kabulleri?on_conflict" in response.url) as response:
            a.get_by_text("Açmak için tıkla", exact=True).last.click()
        assert response.value.ok
        expect(a.get_by_role("heading", name=args.task_name, exact=True)).to_be_visible()
        expect(a.get_by_text("Görev Kabul Edildi", exact=True)).to_be_visible()
    status, rows = api(a, key, "kisisel_arsiv?" + reference)
    assert status == 200 and len(rows) == 1 and rows[0]["tip"] == "gorev"
    print("PASS UI task acceptance writes one archive event with the task ID", flush=True)

    for page in (b, c):
        assert api(page, key, "kisisel_arsiv?kullanici_id=eq." + owner) == [200, []]
        assert api(page, key, "kisisel_arsiv", anonymous=True)[0] in (401, 403)
    assert api(c, key, "rpc/yonetim_kisisel_arsiv", "POST", {})[0] == 403
    assert api(c, key, "rpc/tablet_kategorisini_arsivle", "POST", {"p_kategori": "Bilinmeyen"})[0] == 400
    assert api(c, key, "kisisel_arsiv", "POST", {
        "kullanici_id": owner, "tip": "tablet", "referans_id": "Kozmoloji"
    })[0] == 403
    assert api(a, key, "kisisel_arsiv?" + reference, "PATCH", {"tip": "tablet"})[0] == 403
    assert api(a, key, "kisisel_arsiv?" + reference, "DELETE")[0] == 403
    b.goto(args.base + "/admin")
    b.get_by_role("link", name="Kişisel Arşivler").click()
    b.wait_for_url("**/admin/kisisel-arsiv", timeout=45_000)
    expect(b.get_by_text("Görev " + args.task_id, exact=False)).to_be_visible(timeout=20_000)
    c.goto(args.base + "/admin/kisisel-arsiv")
    expect(c.get_by_role("main").get_by_role("alert")).to_contain_text("Yönetici yetkisi gerekli")
    print("PASS owner isolation, denied writes and explicit admin panel access", flush=True)

    assert api(b, key, "gorev_kabulleri?gorev_id=eq." + args.task_id, "PATCH", {
        "durum": "tamamlandi"
    })[0] == 204
    assert len(api(a, key, "kisisel_arsiv?" + reference)[1]) == 1
    archive(a)
    expect(a.get_by_text("Kabileler kategorisi ziyaret edildi", exact=True)).to_be_visible()
    expect(a.get_by_text("Görev kabul edildi", exact=True)).to_be_visible()
    a.reload()
    a.get_by_role("button", name="Hafıza", exact=True).click()
    expect(a.get_by_text("Görev kabul edildi", exact=True)).to_be_visible()
    a.context.clear_cookies()
    a.evaluate("localStorage.clear()")
    login(a, accounts[0])
    archive(a)
    expect(a.get_by_text("Görev kabul edildi", exact=True)).to_be_visible()
    print("PASS task completion regression, refresh and re-login", flush=True)

    a.route("**/rest/v1/kisisel_arsiv?*", lambda route: route.fulfill(status=500, json={"message": "Test"}))
    archive(a)
    expect(a.get_by_role("main").get_by_role("alert")).to_contain_text("Kişisel Arşiv yüklenemedi")
    expect(a.get_by_text("Henüz arşiv kaydın yok.")).to_have_count(0)
    print("PASS simulated archive read failure is distinguishable from empty history", flush=True)
