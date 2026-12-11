"""Browser check of the interactive graded questions Q7–Q10.

For many inputs, including boundary values, sets each question's own controls in headless Chrome and
compares every value in its table, every winner named in its written answer, and the key figures in the
answer with an independent pandas calculation on the ORIGINAL dataset. Also checks that invalid and
impossible inputs give an explanation instead of statistics, that the answers ignore the page filters,
that the settings survive a shared link opened in a fresh browser session, and that Q1–Q6 are unchanged.

Needs pandas, playwright, Google Chrome and a local server:  python3 -m http.server 8765
    python3 scripts/check_interactive.py
"""

import asyncio
import sys
from pathlib import Path

import pandas as pd
from playwright.async_api import async_playwright

ROOT = Path(__file__).resolve().parent.parent
BASE = "http://localhost:8765/index.html"
LO, HI = 10_000, 5_000_000
MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]
UIUC = "University of Illinois Urbana-Champaign"

df = pd.read_csv(ROOT / "data" / "college_town_home_sales.csv",
                 dtype={"zipcode": str, "county_fips": str, "parcel_number": str, "listing_id": str})
df["city_st"] = df["city"] + ", " + df["state"]
sd = pd.to_datetime(df["sale_date"])
df["year"], df["month"] = sd.dt.year, sd.dt.month
df["dom"] = (pd.to_datetime(df["contract_date"]) - pd.to_datetime(df["list_date"])).dt.days
v = df[df["sale_price"].between(LO, HI)]
CITIES = sorted(df["city_st"].unique())

money = lambda x: f"${int(x + 0.5):,}"
count = lambda n: f"{int(n):,}"
tied = lambda s, mode: sorted(s[s == (s.min() if mode == "min" else s.max())].index) if len(s) else []

passes, failures = [], []
def ok(cond, label): (passes if cond else failures).append(label)


# ------------------------------------------------------------------ pandas references
def ref_q7(beds):
    g = v[v["beds"] == beds].groupby("city_st")["sale_price"].agg(["median", "size"])
    table = {c: [money(g.loc[c, "median"]) if c in g.index else "No sales", count(g["size"].get(c, 0))] for c in CITIES}
    return table, tied(g["median"], "min"), int(g["size"].sum())


def ref_q8(lo, hi):
    lo = LO if lo is None else max(LO, lo); hi = HI if hi is None else min(HI, hi)
    sub = v[(v["sale_price"] >= lo) & (v["sale_price"] <= hi)]
    g = sub.dropna(subset=["dom"]).groupby("city_st")["dom"].agg(["median", "size"])
    table = {c: [f"{g.loc[c, 'median']:.1f} days" if c in g.index else "No sales", count(g["size"].get(c, 0))] for c in CITIES}
    return table, tied(g["median"], "min"), int(g["size"].sum()), len(sub)


def ref_q9(city, year):
    sub = df[(df["city_st"] == city) & (df["year"] == year)]           # every dated sale; no price range
    counts = [int((sub["month"] == m).sum()) for m in range(1, 13)]
    top = max(counts)
    return {MONTHS[i]: [count(n)] for i, n in enumerate(counts)}, ([MONTHS[i] for i, n in enumerate(counts) if n == top] if top else []), sum(counts)


def ref_q10(uni, budget, beds):
    sub = v[(v["university"] == uni) & (v["sale_price"] <= min(HI, budget)) & (v["beds"] >= beds)]
    return len(sub), (None if sub.empty else f"{sub['miles_to_campus'].median():.2f} mi")


# ------------------------------------------------------------------ page helpers
async def set_inputs(page, values):
    for sel, val in values.items():
        if await page.evaluate(f"document.querySelector('{sel}').tagName") == "SELECT":
            await page.select_option(sel, val)
        else:
            await page.fill(sel, str(val))
            await page.dispatch_event(sel, "change")
    await page.wait_for_timeout(250)


async def read(page, q):
    return await page.evaluate(f"""() => ({{
        table: Object.fromEntries([...document.querySelectorAll('#{q}-table tbody tr')].map(tr =>
            [tr.children[0].textContent.trim(), [...tr.children].slice(1).map(c => c.textContent.trim())])),
        names: [...document.querySelectorAll('#{q}-answer .ans')].map(e => e.textContent.trim()),
        answer: document.querySelector('#{q}-answer').textContent.replace(/\\s+/g, ' ').trim(),
        empty: !!document.querySelector('#{q}-answer .q-empty'),
        error: document.querySelector('#{q}-error').hidden ? '' : document.querySelector('#{q}-error').textContent,
    }})""")


async def fresh(browser, url=BASE, width=1440):
    ctx = await browser.new_context(viewport={"width": width, "height": 900})
    page = await ctx.new_page()
    errs = []
    page.on("pageerror", lambda e: errs.append(str(e)))
    await page.goto(url)
    await page.wait_for_selector("#app:not([hidden])")
    await page.wait_for_selector("#q7-table tbody tr", state="attached")
    return ctx, page, errs


async def main():
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path="/usr/bin/google-chrome")
        ctx, page, errs = await fresh(browser)
        q16_before = await page.inner_text("#benchmarks")

        # ---------------- Q7: exact bedrooms
        for beds in [1, 2, 3, 4, 5, 6, 8, 14, 34]:
            await set_inputs(page, {"#q7-beds": beds})
            got = await read(page, "q7")
            table, winners, total = ref_q7(beds)
            ok(got["table"] == table and sorted(got["names"]) == winners and f"{total:,} sales" in got["answer"],
               f"Q7 beds={beds}: 18 cities' medians and counts, winner(s) {winners}, total {total:,} match pandas")
        for bad, label in [(0, "0 bedrooms (no such sale)"), (35, "35 bedrooms (above the maximum, 34)")]:
            await set_inputs(page, {"#q7-beds": bad})
            got = await read(page, "q7")
            ok(got["empty"] and not got["table"] and "no lowest median" in got["answer"], f"Q7 {label}: explained, no statistics shown")
        for bad in ["-1", "2.5", ""]:
            await set_inputs(page, {"#q7-beds": bad})
            got = await read(page, "q7")
            ok(got["error"] and got["empty"] and not got["table"], f"Q7 invalid input {bad!r}: error message, no statistics")

        # ---------------- Q8: inclusive price range
        for lo, hi in [(200000, 400000), (200000, 300000), (10000, 10000), (250000, 250000), (4_900_000, 9_000_000),
                       (0, 150000), (None, 120000), (1_000_000, None), (500000, 750000)]:
            await set_inputs(page, {"#q8-min": "" if lo is None else lo, "#q8-max": "" if hi is None else hi})
            got = await read(page, "q8")
            table, winners, used, inrange = ref_q8(lo, hi)
            if used:
                ok(got["table"] == table and sorted(got["names"]) == winners and f"Based on {used:,} of the {inrange:,}" in got["answer"],
                   f"Q8 ${lo}–${hi}: medians and sales used for 18 cities, winner(s) {winners}, {used:,} of {inrange:,} sales match pandas")
            else:
                ok(got["empty"] and not got["table"], f"Q8 ${lo}–${hi}: no measurable sales ({inrange} in range) is explained")
        await set_inputs(page, {"#q8-min": 0, "#q8-max": 9999})
        got = await read(page, "q8")
        ok(got["empty"] and "entirely outside" in got["answer"], "Q8 $0–$9,999 (below the analysis range): explained")
        await set_inputs(page, {"#q8-min": 300000, "#q8-max": 200000})
        got = await read(page, "q8")
        ok(got["error"] and got["empty"] and not got["table"], "Q8 minimum above maximum: error message, no statistics")
        await set_inputs(page, {"#q8-min": 4_900_000, "#q8-max": 9_000_000})
        ok("capped at $5,000,000" in await page.inner_text("#q8-scope"), "Q8 maximum above $5,000,000: the cap is stated")

        # ---------------- Q9: city and year, all dated sales
        for city, year in [("Champaign, IL", 2024), ("Champaign, IL", 2023), ("Carrboro, NC", 2025), ("Pittsboro, NC", 2025),
                           ("Davis, CA", 2026), ("Savoy, IL", 2026), ("Madison, WI", 2025)]:
            await set_inputs(page, {"#q9-city": city, "#q9-year": year})
            got = await read(page, "q9")
            table, winners, total = ref_q9(city, year)
            ok(got["table"] == table and got["names"] == winners and f"out of {total:,}" in got["answer"],
               f"Q9 {city} {year}: 12 monthly counts, busiest {winners} ({total:,} sales, no price range) match pandas")
        for city, year in [("Savoy, IL", 2022), ("Davis, CA", 2030)]:
            await set_inputs(page, {"#q9-city": city, "#q9-year": year})
            got = await read(page, "q9")
            ok(got["empty"] and all(x == ["0"] for x in got["table"].values()) and len(got["table"]) == 12,
               f"Q9 {city} {year} (outside the data): every month shows 0 and the answer explains it")
        for bad in ["", "95"]:   # number boxes accept no letters, so these are the invalid entries a visitor can make
            await set_inputs(page, {"#q9-year": bad})
            got = await read(page, "q9")
            ok(got["error"] and got["empty"], f"Q9 invalid year {bad!r}: error message, no statistics")
        # zero-sales months are kept (Savoy 2026 has sales only in Jan–Feb)
        await set_inputs(page, {"#q9-city": "Savoy, IL", "#q9-year": 2026})
        got = await read(page, "q9")
        ok(len(got["table"]) == 12 and got["table"]["December"] == ["0"], "Q9 months with no sales are listed as 0")

        # ---------------- Q10: campus area, maximum budget, minimum bedrooms
        for uni, budget, beds in [(UIUC, 300000, 3), (UIUC, 10_000_000, 0), (UIUC, 250000, 1), ("Purdue University", 400000, 4),
                                  ("University of Michigan", 500000, 5), ("The Pennsylvania State University", 10000, 1),
                                  ("University of California, Davis", 1_000_000, 4), ("University of Florida", 5_000_000, 6)]:
            await set_inputs(page, {"#q10-campus": uni, "#q10-budget": budget, "#q10-beds": beds})
            got = await read(page, "q10")
            n, med = ref_q10(uni, budget, beds)
            if n:
                ok(not got["empty"] and f"{n:,} sale" in got["answer"] and got["names"] == [med],
                   f"Q10 {uni[:28]}, ≤${budget:,}, ≥{beds} beds: {n:,} sales, median {med} match pandas")
            else:
                ok(got["empty"] and not got["table"], f"Q10 {uni[:28]}, ≤${budget:,}, ≥{beds} beds: no qualifying sales is explained")
        await set_inputs(page, {"#q10-campus": "Purdue University", "#q10-budget": 5000, "#q10-beds": 1})
        got = await read(page, "q10")
        ok(got["empty"] and "below the $10,000 floor" in got["answer"], "Q10 budget below $10,000: explained with the floor")
        await set_inputs(page, {"#q10-budget": 300000, "#q10-beds": "1.5"})
        got = await read(page, "q10")
        ok(got["error"] and got["empty"], "Q10 fractional bedrooms: error message, no statistics")

        # ---------------- independence from the page filters, and Q1–Q6
        await set_inputs(page, {"#q7-beds": 3, "#q8-min": 200000, "#q8-max": 400000, "#q9-city": "Champaign, IL", "#q9-year": 2024,
                                "#q10-campus": UIUC, "#q10-budget": 300000, "#q10-beds": 3})
        before = [await read(page, q) for q in ["q7", "q8", "q9", "q10"]]
        await page.select_option("#fp-area", "c:Davis, CA"); await page.select_option("#fp-year", "2025")
        await page.select_option("#fp-beds", "2"); await page.fill("#fp-price-min", "600000"); await page.select_option("#fp-garage", "no")
        await page.wait_for_timeout(600)
        after = [await read(page, q) for q in ["q7", "q8", "q9", "q10"]]
        ok(before == after, "Q7–Q10 answers and tables unchanged by five page filters (they use their own inputs)")
        ok(q16_before == await page.inner_text("#benchmarks"), "Q1–Q6 unchanged")
        ok(not errs, "no JavaScript errors")
        await ctx.close()

        # ---------------- shareable link restores Q7–Q10 in a fresh session
        ctx, page, _ = await fresh(browser)
        await set_inputs(page, {"#q7-beds": 5, "#q8-min": 150000, "#q8-max": 250000, "#q9-city": "Carrboro, NC", "#q9-year": 2025,
                                "#q10-campus": "Purdue University", "#q10-budget": 400000, "#q10-beds": 4})
        await page.wait_for_timeout(500)
        url = page.url
        before = [await read(page, q) for q in ["q7", "q8", "q9", "q10"]]
        await ctx.close()
        ctx, page, errs = await fresh(browser, url)
        after = [await read(page, q) for q in ["q7", "q8", "q9", "q10"]]
        ok(before == after and "q7_beds=5" in url and "q9_city=Carrboro" in url and not errs,
           "shared link restores all eight Q7–Q10 settings, answers and tables in a fresh session")
        print("Example link:", url.replace(BASE, "<site>/"))
        await ctx.close()

        # ---------------- phone
        ctx, page, _ = await fresh(browser, url, width=390)
        await page.evaluate("document.querySelectorAll('#explore details').forEach(d => d.open = true)")
        wide = await page.evaluate("document.documentElement.scrollWidth > window.innerWidth")
        over = await page.evaluate("[...document.querySelectorAll('#explore .q-table-wrap')].filter(w => w.scrollWidth > w.clientWidth + 1).length")
        ok(not wide and over == 0, "phone (390 px): no sideways scrolling; all Q7–Q10 tables fit")
        await ctx.close()
        await browser.close()


asyncio.run(main())
for p in passes: print("PASS ", p)
for f in failures: print("FAIL ", f)
print(f"\n{len(passes)} passed, {len(failures)} failed")
sys.exit(1 if failures else 0)
