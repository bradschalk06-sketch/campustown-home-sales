"""Browser checks for design round 2 (layout and accessibility).

  - Campus area scorecard (now in the Q1–Q6 section): all 11 rows × 9 values against pandas, including the
    consolidated Q4 (price change) and Q6 (tax burden) columns; every heading is a sort button with a spoken
    label and a direction icon; exactly one column has aria-sort; mouse, keyboard and the phone sort menu agree;
    no sideways scrolling at tablet or phone width.
  - Property Explorer headings: the same accessible sort buttons.
  - Map location list: 11 campus areas and 18 cities with counts matching pandas; selecting from the list sets
    the filter, marks the button pressed, moves the map, keeps keyboard focus, and "Show all" clears it.
  - Comparison table: a real table with a caption, 4 column headers, 6 row headers and 18 data cells, found by
    role at desktop and at phone width (where rows are shown as cards).
  - Q10 histogram: the dashed median line sits inside the highlighted bar, at the median's position within its
    distance band, at six chart widths.
  - Navigation: the ten question links and the section links all lead to existing targets.

Needs pandas, playwright, Google Chrome and a local server:  python3 -m http.server 8765
"""
import asyncio, sys
from pathlib import Path
import pandas as pd
from playwright.async_api import async_playwright

ROOT = Path(__file__).resolve().parent.parent
BASE = "http://localhost:8765/index.html"
UIUC = "University of Illinois Urbana-Champaign"
df = pd.read_csv(ROOT / "data" / "college_town_home_sales.csv", dtype={"zipcode": str, "listing_id": str, "county_fips": str, "parcel_number": str})
df["city_st"] = df["city"] + ", " + df["state"]
df["year"] = pd.to_datetime(df["sale_date"]).dt.year
df["dom"] = (pd.to_datetime(df["contract_date"]) - pd.to_datetime(df["list_date"])).dt.days
v = df[df["sale_price"].between(10_000, 5_000_000)]

passes, failures = [], []
def ok(c, l): (passes if c else failures).append(l)
money = lambda x: f"${int(x + 0.5):,}"
def days(x): return (f"{int(x)}" if float(x).is_integer() else f"{x:.1f}") + (" day" if x == 1 else " days")
signed = lambda x: ("+" if x > 0 else "−" if x < 0 else "") + f"{abs(x):.1f}%"

def scorecard_ref():
    out = {}
    p = v[v["year"].isin([2024, 2025])].pivot_table(index="university", columns="year", values="sale_price", aggfunc="median")
    t = v[(v["tax_annual_amount"] > 0) & (v["tax_annual_amount"] < 0.1 * v["sale_price"])].groupby("university")
    tax = t["tax_annual_amount"].sum() / t["sale_price"].sum() * 100
    for u, g in v.groupby("university"):
        sq = g[g["living_area_sqft"] > 0]
        d = g["dom"].dropna()
        out[u] = [f"{len(g):,}", money(g["sale_price"].median()), signed((p.loc[u, 2025] - p.loc[u, 2024]) / p.loc[u, 2024] * 100),
                  money((sq["sale_price"] / sq["living_area_sqft"]).median()), f"{int(sq['living_area_sqft'].median() + 0.5):,}",
                  days(d.median()), f"{round(len(d) / len(g) * 100)}%", f"{tax[u]:.2f}%", f"{g['miles_to_campus'].median():.1f}"]
    return out

async def fresh(b, w=1440, url=BASE):
    ctx = await b.new_context(viewport={"width": w, "height": 900}); pg = await ctx.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    await pg.goto(url); await pg.wait_for_selector("#app:not([hidden])"); await pg.wait_for_selector(".map-list-btn", state="attached")
    return ctx, pg, errs

async def sort_state(pg, table):
    return await pg.evaluate(f"""() => [...document.querySelectorAll('{table} thead th')].filter(th => th.querySelector('.sort-btn')).map(th => ({{
        key: th.dataset.key || th.dataset.sort, sort: th.getAttribute('aria-sort'), label: th.querySelector('.sort-btn').getAttribute('aria-label'),
        icon: th.querySelector('.sort-icon').textContent }}))""")

async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch(executable_path="/usr/bin/google-chrome")
        ctx, pg, errs = await fresh(b)

        # ---- scorecard values
        rows = await pg.evaluate("[...document.querySelectorAll('#uni-table tbody tr')].map(tr => [tr.children[0].textContent.trim(), [...tr.children].slice(1).map(c => c.textContent.trim())])")
        ref = scorecard_ref()
        ok(len(rows) == 11 and all(ref[n] == vals for n, vals in rows), "scorecard: 11 campus areas × 9 values (incl. Q4 change and Q6 tax burden) match pandas")
        ok(not await pg.query_selector("#universities") and not await pg.query_selector("#chart-uni-volume"), "old University Comparison section and duplicate volume chart removed")

        # ---- sort buttons
        st = await sort_state(pg, "#uni-table")
        ok(len(st) == 10 and sum(1 for x in st if x["sort"]) == 1 and all(x["label"] and x["icon"] in "↕▲▼" for x in st),
           "scorecard: 10 headings are buttons with spoken labels and icons; exactly one has aria-sort")
        active = next(x for x in st if x["sort"])
        ok(active["key"] == "medianPrice" and active["sort"] == "descending" and active["icon"] == "▼" and "sorted descending" in active["label"],
           f"scorecard default: {active['label']}")
        await pg.click("#uni-table th[data-key='taxPct'] .sort-btn")
        vals = await pg.evaluate("[...document.querySelectorAll('#uni-table tbody tr td:nth-child(9)')].map(td => parseFloat(td.textContent))")
        st = await sort_state(pg, "#uni-table")
        a = next(x for x in st if x["sort"])
        ok(vals == sorted(vals, reverse=True) and a["key"] == "taxPct" and a["icon"] == "▼", "click: tax burden sorts high to low, ▼ shown")
        await pg.focus("#uni-table th[data-key='taxPct'] .sort-btn"); await pg.keyboard.press("Enter")
        vals = await pg.evaluate("[...document.querySelectorAll('#uni-table tbody tr td:nth-child(9)')].map(td => parseFloat(td.textContent))")
        a = next(x for x in await sort_state(pg, "#uni-table") if x["sort"])
        ok(vals == sorted(vals) and a["sort"] == "ascending" and a["icon"] == "▲" and await pg.input_value("#uni-sort") == "taxPct:asc",
           "keyboard Enter reverses to ascending (▲); the phone sort menu follows")
        await pg.evaluate("() => { const s = document.querySelector('#uni-sort'); s.value = 'name:asc'; s.dispatchEvent(new Event('change')); }")  # menu is phone-only
        names = await pg.evaluate("[...document.querySelectorAll('#uni-table tbody th')].map(t => t.textContent.trim())")
        ok(names == sorted(names), "sort menu: campus area A to Z")

        st = await sort_state(pg, "#ex-table")
        ok(len(st) == 12 and sum(1 for x in st if x["sort"]) == 1 and all(x["label"] for x in st), "Property Explorer: 12 sortable headings with buttons and labels; one aria-sort")
        await pg.click("#ex-table th[data-sort='miles_to_campus'] .sort-btn"); await pg.wait_for_timeout(300)
        a = next(x for x in await sort_state(pg, "#ex-table") if x["sort"])
        ok(a["key"] == "miles_to_campus" and await pg.input_value("#ex-sort") == "miles_to_campus:desc", "explorer heading button sorts and updates the Sort by menu")

        ctx2, pg2, _ = await fresh(b, 1440, BASE + "?sort=miles_to_campus%3Adesc")
        a = next(x for x in await sort_state(pg2, "#ex-table") if x["sort"])
        ok(a["key"] == "miles_to_campus" and a["sort"] == "descending" and await pg2.input_value("#ex-sort") == "miles_to_campus:desc",
           "a shared link with a heading-only sort restores the table and the Sort by menu")
        await ctx2.close()

        # ---- map list
        await pg.evaluate("document.querySelector('#map-list-wrap').open = true")
        items = await pg.evaluate("[...document.querySelectorAll('#map-list .map-list-btn')].map(b => [b.dataset.key, b.querySelector('.map-list-n').textContent])")
        ar = {k[2:]: int(n.replace(',', '')) for k, n in items if k.startswith("u:")}
        ci = {k[2:]: int(n.replace(',', '')) for k, n in items if k.startswith("c:")}
        ok(ar == v.groupby("university").size().to_dict() and ci == v.groupby("city_st").size().to_dict(), "map list: 11 campus areas and 18 cities, counts match pandas")
        await pg.click("#map-list [data-key='c:Savoy, IL']"); await pg.wait_for_timeout(800)
        pressed = await pg.evaluate("[...document.querySelectorAll('#map-list [aria-pressed=true]')].map(b => b.dataset.key)")
        focus = await pg.evaluate("document.activeElement.dataset.key")
        marker = await pg.evaluate("[...document.querySelectorAll('.map-marker[aria-pressed=true]')].map(m => m.getAttribute('aria-label').split(',')[0])")
        ok(await pg.input_value("#fp-area") == "c:Savoy, IL" and pressed == ["c:Savoy, IL"] and focus == "c:Savoy, IL" and marker == ["City: Savoy"],
           "map list: choosing Savoy sets the filter, marks it pressed, keeps focus and highlights the map marker")
        await pg.click("#map-list [data-key='all']"); await pg.wait_for_timeout(500)
        ok(await pg.input_value("#fp-area") == "", '"Show all campus areas" clears the selection')

        # ---- comparison table semantics
        async def cmp_roles(page):
            t = page.get_by_role("table", name="Comparison of University of Illinois Urbana-Champaign (A) and Purdue University (B)", exact=False)
            return (await t.count(), await t.get_by_role("columnheader").count(), await t.get_by_role("rowheader").count(), await t.get_by_role("cell").count())
        r = await cmp_roles(pg)
        ok(r == (1, 4, 6, 18), f"comparison: table with caption, 4 column headers, 6 row headers, 18 cells (desktop) {r}")
        ok(not errs, "no JavaScript errors")
        await ctx.close()
        ctx, pg, _ = await fresh(b, 390)
        r = await cmp_roles(pg)
        ok(r == (1, 4, 6, 18), f"comparison: same table structure is exposed at phone width {r}")
        await ctx.close()

        # ---- scorecard without sideways scrolling
        for w in [820, 600, 390]:
            ctx, pg, _ = await fresh(b, w)
            sc = await pg.evaluate("(() => { const s = document.querySelector('.scorecard-table'); return s.scrollWidth > s.clientWidth + 1 })()")
            page = await pg.evaluate("document.documentElement.scrollWidth > innerWidth")
            menu = await pg.evaluate("getComputedStyle(document.querySelector('.uni-sort-phone')).display")
            ok(not sc and not page and menu != "none", f"{w}px: scorecard and page do not scroll sideways; sort menu shown")
            await ctx.close()

        # ---- Q10 median line at several widths
        med = v[(v["university"] == UIUC) & (v["sale_price"] <= 300000) & (v["beds"] >= 3)]["miles_to_campus"].median()
        step = 0.5; i = int(med // step); frac = med / step - i
        for w in [1440, 1180, 1024, 820, 600, 390]:
            ctx, pg, _ = await fresh(b, w)
            await pg.evaluate("document.querySelector('#q10').scrollIntoView()"); await pg.wait_for_timeout(400)
            g = await pg.evaluate(f"""() => {{ const c = Chart.getChart('q10-chart'); const bar = c.getDatasetMeta(0).data[{i}];
                return {{ px: c.$medianPx, left: bar.x - bar.width / 2, width: bar.width, color: c.data.datasets[0].backgroundColor[{i}],
                          highlighted: c.data.datasets[0].backgroundColor.filter((x, j) => j !== {i} && x === c.data.datasets[0].backgroundColor[{i}]).length === 0 }} }}""")
            expected = g["left"] + frac * g["width"]
            ok(abs(g["px"] - expected) < 0.5 and g["left"] <= g["px"] <= g["left"] + g["width"] and g["highlighted"],
               f"Q10 median line at {w}px: {g['px']:.1f}px vs expected {expected:.1f}px, inside the highlighted {i * step:.1f}–{(i + 1) * step:.1f} mi bar (median {med:.2f})")
            await ctx.close()

        # ---- navigation targets
        ctx, pg, _ = await fresh(b)
        missing = await pg.evaluate("[...document.querySelectorAll('.hero-index a, #site-nav a')].map(a => a.getAttribute('href')).filter(h => !document.querySelector(h))")
        n = await pg.evaluate("document.querySelectorAll('.q-jump a').length")
        ok(not missing and n == 10, f"navigation: 10 question links and all section links lead to existing targets {missing}")
        await ctx.close()
        await b.close()

asyncio.run(main())
for p in passes: print("PASS ", p)
for f in failures: print("FAIL ", f)
print(f"\n{len(passes)} passed, {len(failures)} failed")
sys.exit(1 if failures else 0)
