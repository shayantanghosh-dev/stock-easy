"""Opt-in production smoke tests. Synthetic data only, no load or owner credentials."""
import os, json, re, secrets
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

RESULTS=[]
FAILURES=[]
BASE=os.environ["QA_LIVE_BASE"].rstrip("/")
WIDTHS=(1440,768,390,320)
def record(name, status, **details):
    result={"check":name,"status":status,**details}
    RESULTS.append(result)
    print(json.dumps(result,ensure_ascii=True),flush=True)
    if status=="FAIL": FAILURES.append(name)
def step(name, fn):
    try:
        fn()
        record(name,"PASS")
        return True
    except Exception as e:
        # Do not emit actual form contents, account passwords, cookies or raw responses.
        record(name,"FAIL",error=str(e).split("Call log:")[0][:320])
        return False
def wait_ready(page):
    # Allow layout/fonts and lazy view transition to settle; not a load benchmark.
    page.wait_for_timeout(350)
def layout(page,name):
    for width in WIDTHS:
        page.set_viewport_size({"width":width,"height":900})
        wait_ready(page)
        r=page.evaluate("""() => {
          const root=document.documentElement;
          const overflow=[];
          if(root.scrollWidth>root.clientWidth+2){
            for(const el of document.querySelectorAll('body *')){
              const r=el.getBoundingClientRect(),s=getComputedStyle(el);
              if(r.width && r.height && r.right>root.clientWidth+2 && s.display!=='none' && s.position!=='fixed'){
                 if(overflow.length<6) overflow.push(el.tagName+'.'+String(el.className?.baseVal||el.className||'').slice(0,90));
              }
            }
          }
          return {viewport: root.clientWidth,scrollWidth:root.scrollWidth,overflow};
        }""")
        record(f"{name} / {width}px","PASS" if r["scrollWidth"]<=r["viewport"]+2 else "FAIL",**r)
    page.set_viewport_size({"width":1440,"height":900})
def go(page,path):
    response=page.goto(BASE+path,wait_until="domcontentloaded",timeout=120000)
    assert response and response.status<400, f"Navigation HTTP {response.status if response else 'no response'}"
def button(page,name):
    return page.get_by_role("button",name=name,exact=True)
def heading(page,name):
    expect(page.get_by_role("heading",name=name,exact=True).first).to_be_visible(timeout=120000)
def unique():
    return "qa_"+secrets.token_hex(5), "Qa-"+secrets.token_urlsafe(18)+"!"
def main(run):
    with sync_playwright() as p:
        browser=p.chromium.launch()
        context=browser.new_context(viewport={"width":1440,"height":900},accept_downloads=True)
        page=context.new_page()
        page.set_default_timeout(25000)
        crash=[]
        page.on("pageerror",lambda error:crash.append(str(error)[:180]))
        try: run(page)
        except Exception as e: record("journey","FAIL",error=str(e).split("Call log:")[0][:320])
        if crash: record("Uncaught browser exceptions","FAIL",count=len(crash),messages=crash[:5])
        else: record("Uncaught browser exceptions","PASS")
        context.close()
        browser.close()
    Path("live-e2e-report.json").write_text(json.dumps({"results":RESULTS,"failures":FAILURES},indent=2))
    print(json.dumps({"checks":len(RESULTS),"failures":FAILURES}),flush=True)
    if FAILURES: raise SystemExit(1)

def run(page):
    go(page,"/login")
    heading(page,"Welcome back")
    layout(page,"Sign in")
    go(page,"/register")
    heading(page,"Create your pharmacy")
    expect(page.get_by_text("Try the portfolio without KYC",exact=True)).to_be_visible()
    layout(page,"Hosted registration boundary")
    record("Real registration/KYC intentionally disabled","PASS")
    go(page,"/login")
    page.get_by_role("button",name=re.compile("Explore sample pharmacy")).click()
    page.wait_for_url("**/dashboard",timeout=120000)
    expect(page.get_by_text("Sample pharmacy",exact=False).first).to_be_visible(timeout=120000)
    record("Sample pharmacy sign-in","PASS")
    layout(page,"Dashboard")
    routes=[("/medicines","Medicines"),("/batches","Batches"),("/dealers","Dealers"),("/bills","Bills"),("/analytics","Analytics"),("/ai","AI Assistant"),("/subscription","Subscription"),("/settings","Shop Settings")]
    for path,name in routes:
        def visit():
            go(page,path)
            expect(page.locator("h1").first).to_be_visible(timeout=120000)
            assert not re.search(r"sign in|not found|error",page.locator("h1").first.inner_text(),re.I), "Unexpected route state"
            expect(page.get_by_text("Sample pharmacy",exact=False).first).to_be_visible(timeout=120000)
            # Wait for any initial data loading; not a request benchmark.
            page.wait_for_timeout(900)
            layout(page,name)
            if path in ("/medicines","/dealers","/bills"):
                rows=page.locator("table tbody tr").filter(has_not_text=re.compile("No matching|No .* yet"))
                if rows.count()>0 and rows.first.is_visible():
                    rows.first.click()
                    page.wait_for_url(re.compile(BASE+path+r"/[^/?]+"),timeout=30000)
                    expect(page.locator("h1").first).to_be_visible(timeout=120000)
                    page.wait_for_timeout(700)
                    layout(page,name+" detail")
                else:
                    record(name+" detail","SKIP",reason="No visible fixture row")
        step("Navigate "+path,visit)
    go(page,"/billing")
    page.wait_for_url("**/bills",timeout=120000)
    record("Legacy billing redirect","PASS")
    go(page,"/pos")
    page.get_by_role("button",name=re.compile("Cetirizine")).first.click()
    heading(page,"Cart (1)")
    expect(page.get_by_text("FEFO",exact=False).first).to_be_visible(timeout=120000)
    button(page,"Increase quantity").click()
    expect(page.get_by_label("Quantity",exact=True)).to_have_value("2")
    expect(page.get_by_role("button",name=re.compile("checkout disabled"))).to_be_disabled()
    record("FEFO cart quantity and read-only checkout","PASS")
    layout(page,"POS cart")
    for route in ("/admin","/admin/approvals","/admin/analytics","/admin/plans","/admin/tenants"):
        def deny():
            go(page,route)
            expect(page.get_by_role("heading",name="Access restricted")).to_be_visible(timeout=30000)
            layout(page,"Restricted "+route)
        step("Guest denied "+route,deny)
    page.get_by_role("button",name=re.compile("Portfolio Guest")).click()
    page.get_by_role("menuitem",name="Log out").click()
    page.wait_for_url("**/login*",timeout=120000)
    record("Sample pharmacy logout","PASS")
    # Fresh context, no actual account or KYC submission.
    fresh=page.context.browser.new_context()
    try:
        unauth=fresh.new_page()
        go(unauth,"/dashboard")
        unauth.wait_for_url("**/login*",timeout=120000)
        record("Signed-out dashboard redirect","PASS")
    finally:
        fresh.close()

if __name__=="__main__": main(run)
