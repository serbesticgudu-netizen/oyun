"""Check Portal story geometry with a test admin account and intercepted story data."""

import argparse
import json
import os
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

VIEWPORTS = [(1920, 1080), (1366, 768), (1280, 720), (390, 844), (360, 800)]
TABS = {
    "Köken Hikâyesi": "koken_hikayesi",
    "Güçler": "gucler",
    "Zayıflıklar": "zayifliklar",
    "Motivasyon": "motivasyon",
}
CONTENTS = {
    "short": "Kısa hikâye.",
    "long": "\n\n".join(["Uzun hikâye. Eski taşların arasında sesler yankılanıyordu."] * 60),
    "empty": "",
}
REGIONS = (
    ".theia-stage",
    ".theia-story",
    ".theia-quick",
    *(f".theia-quick a:nth-child({index})" for index in range(1, 4)),
)


def rects(page, selectors):
    return {
        selector: page.locator(selector).evaluate(
            """node => {
                const {x, y, width, height} = node.getBoundingClientRect();
                return {x: x + window.scrollX, y: y + window.scrollY, width, height};
            }"""
        )
        for selector in selectors
    }


def max_delta(before, after):
    return max(
        abs(value - after[selector][key])
        for selector, geometry in before.items()
        for key, value in geometry.items()
    )


def verify(page, base_url):
    fixture = {}

    def intercept_character(route):
        response = route.fetch()
        data = response.json()
        if isinstance(data, dict) and data.get("karakter_adi"):
            route.fulfill(response=response, json={**data, **fixture})
        else:
            route.fulfill(response=response)

    page.route("**/rest/v1/karakterler?*", intercept_character)
    kinds = tuple(CONTENTS)
    for width, height in VIEWPORTS:
        page.set_viewport_size({"width": width, "height": height})
        worst = 0
        desktop = width >= 1050
        stable_regions = REGIONS if desktop else REGIONS[:1]
        for rotation in range(len(kinds)):
            cases = {tab: kinds[(index + rotation) % len(kinds)] for index, tab in enumerate(TABS)}
            fixture.update({TABS[tab]: CONTENTS[kind] for tab, kind in cases.items()})
            page.goto(f"{base_url}/portal")
            edit = page.get_by_role("button", name="Düzenle", exact=True)
            expect(edit).to_be_visible(timeout=25000)
            page.evaluate("document.fonts.ready")
            tabs = page.get_by_role("tablist", name="Persona bilgileri")
            tabs.get_by_role("tab", name="Köken Hikâyesi").focus()
            page.keyboard.press("End")
            expect(tabs.get_by_role("tab", name="Motivasyon")).to_be_focused()
            expect(tabs.get_by_role("tab", name="Motivasyon")).to_have_attribute("aria-selected", "true")
            page.keyboard.press("ArrowRight")
            expect(tabs.get_by_role("tab", name="Köken Hikâyesi")).to_be_focused()
            baseline = rects(page, stable_regions)
            for tab, kind in cases.items():
                page.get_by_role("tab", name=tab, exact=True).click()
                copy = page.get_by_role("tabpanel", name=tab, exact=True)
                expected = "Bu bölüm henüz yazılmadı." if kind == "empty" else CONTENTS[kind].split("\n")[0]
                expect(copy).to_contain_text(expected)
                page.evaluate("window.scrollTo(0, 0)")
                current = rects(page, stable_regions)
                worst = max(worst, max_delta(baseline, current))
                assert worst <= 1, (width, height, tab, kind, baseline, current)
                assert page.evaluate("document.documentElement.scrollWidth") == width
                metrics = copy.evaluate("node => [node.clientHeight, node.scrollHeight]")
                if kind == "long" and desktop:
                    assert metrics[1] > metrics[0]
                    controls = (".theia-story .theia-panel-heading", ".theia-story-tabs", ".theia-story .theia-panel-action")
                    controls_before = rects(page, controls)
                    assert copy.evaluate("node => (node.scrollTop = node.scrollHeight, node.scrollTop)") > 0
                    assert max_delta(controls_before, rects(page, controls)) <= 1
                else:
                    if not desktop:
                        assert copy.evaluate("node => getComputedStyle(node).overflowY") == "visible"
                        if kind == "long":
                            last_paragraph = copy.locator("p").last
                            last_paragraph.scroll_into_view_if_needed()
                            assert last_paragraph.evaluate("node => node.getBoundingClientRect().bottom <= innerHeight")
                    assert metrics[1] <= metrics[0] + 1, (width, height, tab, kind, metrics)
        basis = "scene, panel and cards" if desktop else "scene, natural story flow"
        print(f"PASS {width}×{height}: 12 states; {basis}; max delta {worst:.3f} CSS px", flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("account_file", type=Path)
    parser.add_argument("--base-url", default="http://127.0.0.1:3101")
    parser.add_argument("--account-index", type=int, default=1)
    parser.add_argument("--chromium", default="/usr/bin/chromium")
    args = parser.parse_args()
    account = json.loads(args.account_file.read_text())[args.account_index]
    proxy = os.getenv("HTTPS_PROXY")
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(
            executable_path=args.chromium,
            args=["--no-sandbox"],
            proxy={"server": proxy, "bypass": "127.0.0.1,localhost"} if proxy else None,
        )
        page = browser.new_page(ignore_https_errors=True)
        page.goto(f"{args.base_url}/giris")
        page.get_by_placeholder("E-posta").fill(account["email"])
        page.get_by_placeholder("Şifre").fill(account["password"])
        page.get_by_role("button", name="Geçit Aç").click()
        expect(page).to_have_url(f"{args.base_url}/portal", timeout=20000)
        verify(page, args.base_url)


if __name__ == "__main__":
    main()
