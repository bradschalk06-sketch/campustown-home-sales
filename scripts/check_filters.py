"""Browser check of the shared page filters and shareable links.

For each filter, and for combinations of them, sets the controls in headless Chrome, then compares the
overview's key figures (number of sales, median sale price) and the Property Explorer's result count
with an independent pandas calculation on the ORIGINAL dataset. Also checks:
  - slider thumbs and number boxes stay in sync, in both directions
  - "Unknown" home features are blanks in the data, never "No"
  - conflicting minimum/maximum values give an explanation and empty results
  - a copied link reproduces the same view in a fresh browser session (new profile, no shared state)
  - unrecognized link settings are ignored with a notice
  - Q1–Q6 do not change
  - phone layout: panel collapses, opens automatically for shared links, no sideways scrolling

Needs pandas, playwright and Google Chrome, and a local web server at the repository root:

    python3 -m http.server 8765
    python3 scripts/check_filters.py
"""

import asyncio
import sys
from pathlib import Path
from urllib.parse import urlencode

import pandas as pd
from playwright.async_api import async_playwright

ROOT = Path(__file__).resolve().parent.parent
BASE = "http://localhost:8765/index.html"
LO, HI = 10_000, 5_000_000
UIUC = "University of Illinois Urbana-Champaign"

df = pd.read_csv(ROOT / "data" / "college_town_home_sales.csv",
                 dtype={"zipcode": str, "county_fips": str, "parcel_number": str, "listing_id": str})
df["area_city"] = df["city"] + ", " + df["state"]
df["year"] = pd.to_datetime(df["sale_date"]).dt.year
scope = df[df["sale_price"].between(LO, HI)]


def reference(f, include_all_prices=False):
    """pandas version of the page filters. f uses the same keys as the page address."""
    d = df if include_all_prices else scope
    if "campus" in f: d = d[d["university"] == f["campus"]]
    if "city" in f: d = d[d["area_city"] == f["city"]]
    if "year" in f: d = d[d["year"] == int(f["year"])]
    if "beds" in f: d = d[d["beds"] >= 5] if f["beds"] == "5+" else d[d["beds"] == int(f["beds"])]
    if "price_min" in f: d = d[d["sale_price"] >= float(f["price_min"])]
    if "price_max" in f: d = d[d["sale_price"] <= float(f["price_max"])]
    if "miles_min" in f: d = d[d["miles_to_campus"] >= float(f["miles_min"])]
    if "miles_max" in f: d = d[d["miles_to_campus"] <= float(f["miles_max"])]
    for feat in ["garage", "basement", "fireplace"]:
        if feat in f:
            col = d[f"has_{feat}"]
            d = d[col == 1] if f[feat] == "yes" else d[col == 0] if f[feat] == "no" else d[col.isna()]
    return d


def money(x):
    """Whole dollars, rounding halves up like the site (JavaScript Math.round)."""
    return "—" if x is None or pd.isna(x) else f"${int(x + 0.5):,}"


failures, passes = [], []


def ok(cond, label):
    (passes if cond else failures).append(label)


async def kpis(page):
    return await page.evaluate("""() => ({
        sales: document.querySelector('#kpi-sales').textContent,
        price: document.querySelector('#kpi-price').textContent,
        explorer: (document.querySelector('#ex-summary strong') || {}).textContent || '0',
        empty: !document.querySelector('#ov-empty').hidden,
        chips: [...document.querySelectorAll('#fp-chips .chip')].map(c => c.firstChild.textContent.trim()),
    })""")


async def compare(page, f, label):
    await page.wait_for_timeout(450)
    k = await kpis(page)
    ref = reference(f)
    exp_sales, exp_price = f"{len(ref):,}", money(ref["sale_price"].median() if len(ref) else None)
    ok(k["sales"] == exp_sales and k["price"] == exp_price and (k["explorer"] == exp_sales or len(ref) == 0),
       f"{label}: site {k['sales']} sales / {k['price']} / explorer {k['explorer']} vs pandas {exp_sales} / {exp_price}")
    return k


async def set_filters(page, f):
    """Operate the visible controls the way a visitor would."""
    if "campus" in f: await page.select_option("#fp-area", "u:" + f["campus"])
    if "city" in f: await page.select_option("#fp-area", "c:" + f["city"])
    if "year" in f: await page.select_option("#fp-year", str(f["year"]))
    if "beds" in f: await page.select_option("#fp-beds", f["beds"])
    if "price_min" in f: await page.fill("#fp-price-min", str(f["price_min"]))
    if "price_max" in f: await page.fill("#fp-price-max", str(f["price_max"]))
    if "miles_min" in f: await page.fill("#fp-miles-min", str(f["miles_min"])); await page.dispatch_event("#fp-miles-min", "change")
    if "miles_max" in f: await page.fill("#fp-miles-max", str(f["miles_max"])); await page.dispatch_event("#fp-miles-max", "change")
    for feat in ["garage", "basement", "fireplace"]:
        if feat in f: await page.select_option(f"#fp-{feat}", f[feat])


async def fresh(browser, url, width=1440):
    ctx = await browser.new_context(viewport={"width": width, "height": 900})
    page = await ctx.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    await page.goto(url)
    await page.wait_for_selector("#app:not([hidden])")
    return ctx, page, errors


async def main():
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path="/usr/bin/google-chrome")

        # 1. Each filter on its own, and combinations
        cases = [
            ("no filters", {}),
            ("campus area UIUC", {"campus": UIUC}),
            ("city Champaign", {"city": "Champaign, IL"}),
            ("year 2024", {"year": 2024}),
            ("exactly 3 bedrooms", {"beds": "3"}),
            ("5 or more bedrooms", {"beds": "5+"}),
            ("price $200,000-$400,000", {"price_min": 200000, "price_max": 400000}),
            ("price min only $1,000,000", {"price_min": 1000000}),
            ("price max above the range ($9,000,000)", {"price_max": 9000000}),
            ("miles 0.5-3.0", {"miles_min": 0.5, "miles_max": 3.0}),
            ("garage yes", {"garage": "yes"}),
            ("garage unknown (no blanks in data: empty)", {"garage": "unknown"}),
            ("basement no", {"basement": "no"}),
            ("basement unknown", {"basement": "unknown"}),
            ("fireplace unknown", {"fireplace": "unknown"}),
            ("combination A", {"campus": UIUC, "year": 2025, "beds": "3", "price_min": 150000, "price_max": 350000,
                               "miles_min": 0.5, "miles_max": 3.0, "basement": "yes", "fireplace": "unknown"}),
            ("combination B", {"city": "Madison, WI", "year": 2024, "beds": "5+", "price_min": 500000, "garage": "yes"}),
            ("combination C (no matches)", {"city": "Pittsboro, NC", "beds": "1", "year": 2023}),
        ]
        for label, f in cases:
            ctx, page, errs = await fresh(browser, BASE)
            await set_filters(page, f)
            k = await compare(page, f, label)
            if len(reference(f)) == 0:
                ok(k["empty"], f"{label}: empty-results message shown")
            ok(not errs, f"{label}: no JavaScript errors")
            await ctx.close()

        # 2. "Unknown" is never "No"
        ctx, page, _ = await fresh(browser, BASE)
        opts = await page.evaluate("[...document.querySelectorAll('#fp-basement option')].map(o => o.textContent)")
        n_no, n_unk = int((df["has_basement"] == 0).sum()), int(df["has_basement"].isna().sum())
        ok(opts == ["Any", "Yes (15,292)", f"No ({n_no:,})", f"Unknown ({n_unk:,})"],
           f"basement options show separate No ({n_no:,}) and Unknown ({n_unk:,}) counts: {opts}")

        # 3. Slider and number boxes stay in sync
        await page.evaluate("""() => { const s = document.querySelector('#fp-miles-lo'); s.value = '2.4'; s.dispatchEvent(new Event('input')); }""")
        await page.evaluate("""() => { const s = document.querySelector('#fp-miles-hi'); s.value = '7.1'; s.dispatchEvent(new Event('input')); }""")
        await page.wait_for_timeout(300)
        nums = await page.evaluate("[document.querySelector('#fp-miles-min').value, document.querySelector('#fp-miles-max').value]")
        ok(nums == ["2.4", "7.1"], f"dragging the slider updates the number boxes: {nums}")
        await compare(page, {"miles_min": 2.4, "miles_max": 7.1}, "slider 2.4-7.1 mi")
        await page.fill("#fp-miles-min", "1.5"); await page.dispatch_event("#fp-miles-min", "change")
        await page.fill("#fp-miles-max", "9"); await page.dispatch_event("#fp-miles-max", "change")
        await page.wait_for_timeout(300)
        sl = await page.evaluate("[document.querySelector('#fp-miles-lo').value, document.querySelector('#fp-miles-hi').value]")
        ok(sl == ["1.5", "9"], f"typing numbers moves the slider thumbs: {sl}")
        # thumbs cannot cross
        await page.evaluate("""() => { const s = document.querySelector('#fp-miles-lo'); s.value = '12'; s.dispatchEvent(new Event('input')); }""")
        await page.wait_for_timeout(200)
        sl = await page.evaluate("[document.querySelector('#fp-miles-lo').value, document.querySelector('#fp-miles-hi').value]")
        ok(float(sl[0]) <= float(sl[1]), f"slider thumbs cannot cross: {sl}")
        await ctx.close()

        # 4. Conflicting minimum and maximum
        for label, f, field in [("price min above max", {"price_min": 500000, "price_max": 200000}, "price"),
                                ("miles min above max", {"miles_min": 8, "miles_max": 3}, "distance")]:
            ctx, page, _ = await fresh(browser, BASE)
            await set_filters(page, f)
            await page.wait_for_timeout(450)
            k = await kpis(page)
            err = await page.inner_text("#fp-msg")
            reason = await page.inner_text("#ov-empty-reason")
            ex = await page.inner_text("#ex-summary")
            ok(k["sales"] == "0" and k["empty"] and field in err.lower() and ("higher" in err or "greater" in err) and reason.strip() != "",
               f"{label}: error explained, results empty ({k['sales']}); message: {err.strip()[:90]}")
            ok("No sales match" in ex, f"{label}: Property Explorer explains the empty result")
            await ctx.close()

        # 5. Shareable link reproduces the view in a fresh session
        f = {"campus": UIUC, "year": 2025, "beds": "3", "price_min": 150000, "price_max": 350000,
             "miles_min": 0.5, "miles_max": 3.0, "basement": "yes", "fireplace": "unknown"}
        ctx, page, _ = await fresh(browser, BASE)
        await set_filters(page, f)
        await page.fill("#ex-search", "Dr")
        await page.select_option("#ex-sort", "miles_to_campus:asc")
        await page.check("#ex-include-excluded")
        await page.wait_for_timeout(700)
        shared = page.url
        before = await kpis(page)
        first_rows = await page.evaluate("[...document.querySelectorAll('#ex-table tbody tr')].slice(0,5).map(r => r.cells[0].textContent)")
        await ctx.close()
        ctx2, page2, errs2 = await fresh(browser, shared)  # new browser profile: nothing carried over except the link
        await page2.wait_for_timeout(500)
        after = await kpis(page2)
        first_rows2 = await page2.evaluate("[...document.querySelectorAll('#ex-table tbody tr')].slice(0,5).map(r => r.cells[0].textContent)")
        controls = await page2.evaluate("""() => ['fp-area','fp-year','fp-beds','fp-price-min','fp-price-max','fp-miles-min','fp-miles-max',
            'fp-garage','fp-basement','fp-fireplace','ex-search','ex-sort'].map(id => document.getElementById(id).value)
            .concat([document.getElementById('ex-include-excluded').checked])""")
        ok(before == after and first_rows == first_rows2 and not errs2,
           f"shared link restores the same figures, chips and first explorer rows in a fresh session ({after['sales']} sales, {after['price']})")
        ok(controls == ["u:" + UIUC, "2025", "3", "150000", "350000", "0.5", "3", "any", "yes", "unknown", "Dr", "miles_to_campus:asc", True],
           f"shared link restores every control: {controls}")
        ok(page2.url == shared, "the reopened page keeps the complete link in its address bar (ready to copy again)")
        print("Example shared link:", shared.replace("http://localhost:8765/index.html", "<site>/"))
        await ctx2.close()

        # 6. Hand-written links, including unrecognized settings
        q = urlencode({"city": "Savoy, IL", "garage": "no", "fireplace": "unknown"})
        ctx, page, _ = await fresh(browser, BASE + "?" + q)
        await compare(page, {"city": "Savoy, IL", "garage": "no", "fireplace": "unknown"}, "hand-written link (Savoy, no garage, fireplace unknown)")
        await ctx.close()
        ctx, page, _ = await fresh(browser, BASE + "?year=1999&campus=Nowhere%20U&garage=maybe&beds=3")
        k = await compare(page, {"beds": "3"}, "link with unrecognized values keeps only the valid ones")
        note = await page.inner_text("#fp-msg")
        ok("not recognized" in note and "year" in note and "campus" in note and "garage" in note, f"notice lists ignored settings: {note.strip()[:110]}")
        await ctx.close()

        # 7. Q1–Q6 unchanged by filters
        ctx, page, _ = await fresh(browser, BASE)
        q_before = await page.inner_text("#benchmarks")
        await set_filters(page, {"campus": UIUC, "year": 2024, "beds": "2", "price_min": 100000, "miles_max": 2, "garage": "no"})
        await page.wait_for_timeout(500)
        ok(q_before == await page.inner_text("#benchmarks"), "Q1–Q6 unchanged after setting six filters")
        await ctx.close()

        # 8. Phones: collapsed panel, opens for shared links, no sideways scrolling
        ctx, page, _ = await fresh(browser, BASE, width=390)
        hidden = await page.evaluate("getComputedStyle(document.querySelector('#fp-body')).display")
        await page.click("#fp-toggle")
        shown = await page.evaluate("getComputedStyle(document.querySelector('#fp-body')).display")
        wide = await page.evaluate("document.documentElement.scrollWidth > window.innerWidth")
        ok(hidden == "none" and shown == "grid" and not wide, f"phone: panel hidden ({hidden}) until opened ({shown}); sideways scroll: {wide}")
        await ctx.close()
        ctx, page, _ = await fresh(browser, shared, width=390)
        opened = await page.evaluate("getComputedStyle(document.querySelector('#fp-body')).display")
        wide = await page.evaluate("document.documentElement.scrollWidth > window.innerWidth")
        ok(opened == "grid" and not wide, "phone: a shared link opens the filter panel; no sideways scrolling")
        await ctx.close()
        await browser.close()


asyncio.run(main())
for p in passes:
    print("PASS ", p)
for f in failures:
    print("FAIL ", f)
print(f"\n{len(passes)} passed, {len(failures)} failed")
sys.exit(1 if failures else 0)
