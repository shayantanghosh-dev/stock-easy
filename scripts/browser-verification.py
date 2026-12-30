"""Isolated Chromium responsive, keyboard, WCAG and interaction verification."""
import json
import os
from pathlib import Path
from statistics import median
from time import perf_counter
from playwright.sync_api import sync_playwright

PROJECT = "stock-easy"
BASE = os.environ["QA_BASE"].rstrip("/")
AXE = os.environ.get("AXE_SCRIPT", "/tmp/portfolio-qa/node_modules/axe-core/axe.min.js")
WIDTHS = (320, 390, 768, 1440)
REPORT = []
FAILURES = []


def audit(page, name, width, elapsed):
    page.add_script_tag(path=AXE)
    result = page.evaluate("""async () => {
      const a = await axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}});
      const root = document.documentElement;
      return {viewport:root.clientWidth, scrollWidth:root.scrollWidth,
        violations:a.violations.map(v=>({id:v.id,impact:v.impact,targets:v.nodes.slice(0,12).map(n=>n.target)}))};
    }""")
    entry = {"screen": name, "width": width, "readyMs": round(elapsed * 1000), **result}
    REPORT.append(entry)
    print(json.dumps(entry), flush=True)
    if result["scrollWidth"] > result["viewport"] + 2:
        FAILURES.append(f"{name} {width}px: document horizontally overflows")
    # Names, labels, invalid ARIA and other critical WCAG findings are hard gates.
    # Every WCAG finding, including contrast, is retained for review.
    for violation in result["violations"]:
        if violation["impact"] == "critical" or violation["id"] in {"button-name", "label", "link-name", "aria-valid-attr-value", "color-contrast", "list", "scrollable-region-focusable"}:
            FAILURES.append(f"{name} {width}px: {violation['id']}")
    if elapsed > 20:
        FAILURES.append(f"{name} {width}px: local interaction exceeded 20s budget")


def run(page, width):
    # All browser traffic stays inside the isolated test environment.
    page.route("https://**/*", lambda route: route.abort())
    entry = "/login.html" if PROJECT == "ResolveIQ" else "/login" if PROJECT == "stock-easy" else "/"
    start = perf_counter()
    page.goto(BASE + entry, wait_until="domcontentloaded")
    sign_in = page.get_by_role("button", name="Sign in", exact=True)
    sign_in.wait_for(state="visible")
    # A keyboard user can start tabbing; ensure focus is actually on an interactive control.
    page.keyboard.press("Tab")
    assert page.evaluate("document.activeElement !== document.body")
    audit(page, "login", width, perf_counter() - start)
    password = page.locator('input[type=password]').first
    password.wait_for()
    toggle = page.get_by_label("Show password", exact=True)
    if toggle.count():
        toggle.first.click()
        assert password.count() == 0, "Password visibility toggle failed"
        page.get_by_label("Hide password", exact=True).first.click() if page.get_by_label("Hide password", exact=True).count() else toggle.first.click()
    # One browser context per width, no account reuse. Only synthetic demo state.
    start = perf_counter()
    if PROJECT == "DataPilotAI":
        page.get_by_role("button", name="Explore sample workspace", exact=False).click()
        page.get_by_role("heading", name="Dataset overview", exact=True).wait_for()
        audit(page, "overview", width, perf_counter() - start)
        start = perf_counter()
        page.get_by_role("button", name="Sum by group", exact=True).click()
        page.get_by_text("130,000", exact=True).wait_for()
        audit(page, "analysis results", width, perf_counter() - start)
    elif PROJECT == "ResolveIQ":
        page.get_by_role("button", name="Try employee workspace", exact=False).click()
        page.get_by_role("heading", name="My support requests").wait_for()
        audit(page, "overview", width, perf_counter() - start)
        start = perf_counter()
        page.get_by_role("button", name="Unable to connect to Wi-Fi").click()
        page.get_by_role("heading", name="Audit History").wait_for()
        audit(page, "ticket details", width, perf_counter() - start)
    elif PROJECT == "XShare-Dashboard":
        page.get_by_role("button", name="Explore sample workspace").click()
        page.get_by_role("heading", name="Overview", exact=True).wait_for()
        audit(page, "overview", width, perf_counter() - start)
        start = perf_counter()
        page.get_by_role("button", name="ATS Checker", exact=True).click()
        page.get_by_role("button", name="Check ATS score", exact=True).click()
        page.get_by_text("ATS readiness:", exact=False).wait_for()
        audit(page, "ATS result", width, perf_counter() - start)
    else:
        page.get_by_role("button", name="Explore sample pharmacy", exact=False).click()
        page.wait_for_url("**/dashboard")
        page.get_by_text("Sample pharmacy", exact=False).first.wait_for()
        audit(page, "dashboard", width, perf_counter() - start)
        start = perf_counter()
        page.goto(BASE + "/pos", wait_until="domcontentloaded")
        page.get_by_role("button", name="Cetirizine", exact=False).click()
        page.get_by_role("heading", name="Cart (1)").wait_for()
        audit(page, "cart", width, perf_counter() - start)
        start = perf_counter()
        page.goto(BASE + "/subscription", wait_until="domcontentloaded")
        page.get_by_role("heading", name="Available plans").wait_for()
        page.get_by_role("button", name="Demo — no purchase").first.wait_for()
        audit(page, "subscription plans", width, perf_counter() - start)


def main():
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for width in WIDTHS:
            page = browser.new_page(viewport={"width": width, "height": 900}, reduced_motion="reduce")
            page.set_default_timeout(20000)
            try:
                run(page, width)
            except Exception as exc:
                FAILURES.append(f"{width}px: {str(exc)[:800]}")
            finally:
                page.close()
        browser.close()
    summary = {"project": PROJECT, "screens": REPORT, "medianReadyMs": median([r["readyMs"] for r in REPORT]) if REPORT else None, "failures": FAILURES}
    Path("browser-verification.json").write_text(json.dumps(summary, indent=2))
    print(json.dumps({"median_ms": summary["medianReadyMs"], "failures": FAILURES}), flush=True)
    if FAILURES:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
