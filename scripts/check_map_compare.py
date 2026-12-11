"""Browser check of the map filter and the side-by-side comparison.

Map: marker counts against pandas (with and without other filters); clicking or pressing Enter on a
campus-area marker sets the campus-area filter and zooms in; a city marker sets the city filter; selecting
the city again returns to its campus area; "All campus areas" clears it; choosing a city in the filter
menu moves the map to match; Q1–Q6 are unaffected.

Comparison: every displayed measure for both markets against pandas (medians on the analysis range,
days on market only with both dates, price per sq ft only where living area > 0), with and without
page filters (the campus-area/city filter is replaced by the two selections); identical selections and
empty markets are explained; the swap button; a shared link restores the comparison in a fresh session.

Needs pandas, playwright, Google Chrome and a local server:  python3 -m http.server 8765
    python3 scripts/check_map_compare.py
"""

import asyncio
import sys
from pathlib import Path

import pandas as pd
from playwright.async_api import async_playwright

ROOT = Path(__file__).resolve().parent.parent
BASE = "http://localhost:8765/index.html"
UIUC = "University of Illinois Urbana-Champaign"

df = pd.read_csv(ROOT / "data" / "college_town_home_sales.csv",
                 dtype={"zipcode": str, "county_fips": str, "parcel_number": str, "listing_id": str})
df["area_city"] = df["city"] + ", " + df["state"]
df["year"] = pd.to_datetime(df["sale_date"]).dt.year
df["dom"] = (pd.to_datetime(df["contract_date"]) - pd.to_datetime(df["list_date"])).dt.days
scope = df[df["sale_price"].between(10_000, 5_000_000)]

passes, failures = [], []
def ok(cond, label): (passes if cond else failures).append(label)

money = lambda x: "—" if pd.isna(x) else f"${int(x + 0.5):,}"
def days(x):
    if pd.isna(x): return "—"
    return (f"{int(x)}" if float(x).is_integer() else f"{x:.1f}") + (" day" if x == 1 else " days")

def expected_cmp(d):
    sq = d.loc[d["living_area_sqft"] > 0]
    return [f"{len(d):,}", money(d["sale_price"].median()), money((sq["sale_price"] / sq["living_area_sqft"]).median()),
            days(d["dom"].median()), "—" if sq.empty else f"{int(sq['living_area_sqft'].median() + 0.5):,} sq ft",
            "—" if d.empty else f"{d['miles_to_campus'].median():.1f} mi"]


async def fresh(browser, url=BASE, width=1440):
    ctx = await browser.new_context(viewport={"width": width, "height": 900})
    page = await ctx.new_page()
    errs = []
    page.on("pageerror", lambda e: errs.append(str(e)))
    await page.goto(url)
    await page.wait_for_selector("#app:not([hidden])")
    await page.wait_for_selector(".map-marker")
    return ctx, page, errs


async def markers(page):
    return await page.evaluate("""[...document.querySelectorAll('.map-marker')].map(m => ({
        label: m.getAttribute('aria-label'), pressed: m.getAttribute('aria-pressed') }))""")


def parse(m):
    """'Campus area: University of California, Davis, 941 matching sales. …' -> (kind, name, count)"""
    import re
    k, name, n = re.match(r"^(Campus area|City): (.*), ([\d,]+) matching sales", m["label"]).groups()
    return k, name, int(n.replace(",", ""))


async def click_marker(page, text):
    await page.evaluate(f"""() => {{ const g = [...document.querySelectorAll('.map-marker')]
        .find(m => m.getAttribute('aria-label').includes({text!r}));
        g.dispatchEvent(new MouseEvent('click', {{ bubbles: true }})); }}""")
    await page.wait_for_timeout(800)


async def cmp_values(page):
    return await page.evaluate("""[...document.querySelectorAll('#cmp-rows .cmp-row')].map(r =>
        [r.querySelector('.cmp-a .cmp-value').textContent, r.querySelector('.cmp-b .cmp-value').textContent])""")


async def main():
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path="/usr/bin/google-chrome")

        # ---------------- map
        ctx, page, errs = await fresh(browser)
        q_before = await page.inner_text("#benchmarks")
        ms = [parse(m) for m in await markers(page)]
        ref = scope.groupby("university").size()
        ok(len(ms) == 11 and all(n == ref[name] for _, name, n in ms), f"national map: 11 campus markers, counts match pandas ({sum(n for *_, n in ms):,} sales)")
        await page.select_option("#fp-year", "2024"); await page.select_option("#fp-beds", "3")
        await page.wait_for_timeout(500)
        ms = [parse(m) for m in await markers(page)]
        ref = scope[(scope["year"] == 2024) & (scope["beds"] == 3)].groupby("university").size()
        ok(all(n == ref.get(name, 0) for _, name, n in ms), "marker counts follow the other filters (2024, exactly 3 bedrooms)")
        await page.click("#fp-reset"); await page.wait_for_timeout(400)

        await click_marker(page, "Illinois Urbana")
        area = await page.input_value("#fp-area")
        ms = [parse(m) for m in await markers(page)]
        ok(area == "u:" + UIUC and "campus=University+of+Illinois" in page.url, f"clicking the Illinois marker sets the campus-area filter and the link ({area})")
        ok(sorted(name for _, name, _ in ms) == ["Champaign, IL", "Savoy, IL", "Urbana, IL"], f"map zooms to the three Illinois cities: {[m[1] for m in ms]}")
        ok(all(n == len(scope[scope["area_city"] == name]) for _, name, n in ms), "city marker counts match pandas")
        ok(await page.is_visible("#map-back"), '"All campus areas" button appears when zoomed in')
        dots = await page.evaluate("(document.querySelector('.map-sales')||{getAttribute:()=>''}).getAttribute('d').split('M').length - 1")
        ok(dots == len(scope[scope["university"] == UIUC]), f"zoomed view plots each matching sale as a dot ({dots:,})")

        await click_marker(page, "City: Urbana")
        k = await page.inner_text("#kpi-sales")
        ok(await page.input_value("#fp-area") == "c:Urbana, IL" and k == f"{len(scope[scope['area_city'] == 'Urbana, IL']):,}",
           f"clicking Urbana sets the city filter; key figures follow ({k} sales)")
        sel = [parse(m)[1] for m in await markers(page) if m["pressed"] == "true"]
        ok(sel == ["Urbana, IL"], "the selected city marker is highlighted (aria-pressed)")
        await click_marker(page, "City: Urbana")
        ok(await page.input_value("#fp-area") == "u:" + UIUC, "selecting the city again returns to its campus area")
        await page.click("#map-back"); await page.wait_for_timeout(800)
        ok(await page.input_value("#fp-area") == "" and len(await markers(page)) == 11, '"All campus areas" clears the filter and returns to the national view')

        # keyboard
        await page.evaluate("""() => [...document.querySelectorAll('.map-marker')].find(m => m.getAttribute('aria-label').includes('Purdue')).focus()""")
        await page.keyboard.press("Enter"); await page.wait_for_timeout(800)
        ok(await page.input_value("#fp-area") == "u:Purdue University", "keyboard: Enter on a focused marker selects it")

        # filter menu → map
        await page.select_option("#fp-area", "c:Savoy, IL"); await page.wait_for_timeout(800)
        sel = [parse(m)[1] for m in await markers(page) if m["pressed"] == "true"]
        ok(sel == ["Savoy, IL"], "choosing Savoy in the filter menu zooms the map to Illinois and highlights Savoy")
        ok(q_before == await page.inner_text("#benchmarks"), "Q1–Q6 unchanged after map selections")
        ok(not errs, "map: no JavaScript errors")
        await ctx.close()

        # shared link with a city opens zoomed in
        ctx, page, _ = await fresh(browser, BASE + "?city=Middleton%2C+WI")
        sel = [parse(m)[1] for m in await markers(page) if m["pressed"] == "true"]
        ok(sel == ["Middleton, WI"] and await page.is_visible("#map-back"), "a shared link with a city opens the map zoomed in with that city selected")
        await ctx.close()

        # ---------------- comparison
        ctx, page, errs = await fresh(browser)
        v = await cmp_values(page)
        a, b = scope[scope["university"] == UIUC], scope[scope["university"] == "Purdue University"]
        ok([x[0] for x in v] == expected_cmp(a) and [x[1] for x in v] == expected_cmp(b),
           f"default comparison (Illinois vs Purdue): all 12 values match pandas: {v[1]}")
        await page.click("#cmp-type button[data-type='c']")
        await page.select_option("#cmp-a", "Davis, CA"); await page.select_option("#cmp-b", "Pittsboro, NC")
        await page.wait_for_timeout(300)
        v = await cmp_values(page)
        a, b = scope[scope["area_city"] == "Davis, CA"], scope[scope["area_city"] == "Pittsboro, NC"]
        ok([x[0] for x in v] == expected_cmp(a) and [x[1] for x in v] == expected_cmp(b), "cities (Davis vs Pittsboro): all 12 values match pandas")
        # page filters apply, except the campus/city filter
        await page.select_option("#fp-beds", "3"); await page.select_option("#fp-garage", "yes")
        await page.select_option("#fp-area", "c:Champaign, IL"); await page.wait_for_timeout(500)
        v = await cmp_values(page)
        f = scope[(scope["beds"] == 3) & (scope["has_garage"] == 1)]
        a, b = f[f["area_city"] == "Davis, CA"], f[f["area_city"] == "Pittsboro, NC"]
        ok([x[0] for x in v] == expected_cmp(a) and [x[1] for x in v] == expected_cmp(b),
           "with page filters (3 bedrooms, garage yes; city filter ignored): values match pandas")
        await page.click("#cmp-swap"); await page.wait_for_timeout(300)
        ok(await page.input_value("#cmp-a") == "Pittsboro, NC" and await page.input_value("#cmp-b") == "Davis, CA", "swap button exchanges A and B")
        shared = page.url
        await page.select_option("#cmp-b", "Pittsboro, NC"); await page.wait_for_timeout(300)
        msg = await page.inner_text("#cmp-msg")
        ok("two different markets" in msg, "identical selections are explained")
        await page.select_option("#cmp-b", "Davis, CA")
        # pandas: Pittsboro has no 2-bedroom sale with a garage in 2023; Davis has 8
        await page.select_option("#fp-year", "2023"); await page.select_option("#fp-beds", "2"); await page.wait_for_timeout(400)
        msg = await page.inner_text("#cmp-msg")
        ok("No sales in Pittsboro, NC" in msg, f"an empty market is explained: {msg.strip()[:70]}")
        ok(not errs, "comparison: no JavaScript errors")
        await ctx.close()
        ctx, page, _ = await fresh(browser, shared)
        ok(await page.input_value("#cmp-a") == "Pittsboro, NC" and await page.input_value("#cmp-b") == "Davis, CA"
           and await page.get_attribute("#cmp-type button[data-type='c']", "aria-selected") == "true"
           and await page.input_value("#fp-beds") == "3",
           "shared link restores the comparison (cities, Pittsboro vs Davis) with its page filters in a fresh session")
        await ctx.close()

        # phone: no sideways scrolling with the map zoomed and the comparison visible
        ctx, page, _ = await fresh(browser, BASE + "?campus=University+of+Florida", width=390)
        wide = await page.evaluate("document.documentElement.scrollWidth > window.innerWidth")
        ok(not wide, "phone: no sideways scrolling with the map zoomed in")
        await ctx.close()
        await browser.close()


asyncio.run(main())
for p in passes: print("PASS ", p)
for f in failures: print("FAIL ", f)
print(f"\n{len(passes)} passed, {len(failures)} failed")
sys.exit(1 if failures else 0)
