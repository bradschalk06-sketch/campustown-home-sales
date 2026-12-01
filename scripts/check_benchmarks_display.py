"""Browser check of the Market benchmarks section (Q1–Q6) as a visitor sees it.

1. Opens the site in headless Chrome and reads every value table and written answer in Q1–Q6.
2. Recomputes the same values independently with pandas from the ORIGINAL dataset
   (data/college_town_home_sales.csv) and formats them with the site's display rounding
   (whole dollars; one decimal for percentages and days; two decimals for tax burden).
3. Requires every displayed cell and every winner named in the answers to match.
4. Changes every filter on the page (overview university/city, every Property Explorer control)
   and toggles the theme, then confirms the Q1–Q6 text has not changed.
5. Opens all value tables at phone width (390 px) and confirms none scrolls sideways.

Needs pandas, playwright and Google Chrome, and a local web server at the repository root:

    python3 -m http.server 8765        (in one terminal, from the repository root)
    python3 scripts/check_benchmarks_display.py
"""

import asyncio
import sys
from pathlib import Path

import pandas as pd
from playwright.async_api import async_playwright

ROOT = Path(__file__).resolve().parent.parent
URL = "http://localhost:8765/index.html"
LO, HI = 10_000, 5_000_000

# ------------------------------------------------------------------ independent reference (pandas)
df = pd.read_csv(ROOT / "data" / "college_town_home_sales.csv",
                 dtype={"zipcode": str, "county_fips": str, "parcel_number": str, "listing_id": str})
df["city_st"] = df["city"] + ", " + df["state"]
df["year"] = pd.to_datetime(df["sale_date"]).dt.year
df["dom"] = (pd.to_datetime(df["contract_date"]) - pd.to_datetime(df["list_date"])).dt.days
v = df[df["sale_price"].between(LO, HI)]

money = lambda x: f"${x:,.0f}" if abs(x - round(x)) != 0.5 else f"${int(x + 0.5):,}"  # JS rounds .5 up
signed = lambda x: ("+" if x > 0 else "−" if x < 0 else "") + f"{abs(x):.1f}%"
days = lambda x: f"{x:.1f} days"
count = lambda n: f"{int(n):,}"

ref = {}
g = v.groupby("city_st")["sale_price"].agg(["median", "size"])
ref["q1"] = {c: [money(r["median"]), count(r["size"])] for c, r in g.iterrows()}
g = df.groupby("city_st")["sale_price"].agg(["mean", "median"])
g["gap"] = (g["mean"] - g["median"]) / g["median"] * 100
ref["q2"] = {c: [money(r["mean"]), money(r["median"]), signed(r["gap"])] for c, r in g.iterrows()}
m_all = df.groupby("city_st")["sale_price"].mean(); m_sc = v.groupby("city_st")["sale_price"].mean()
r_all = m_all.rank(ascending=False, method="min").astype(int); r_sc = m_sc.rank(ascending=False, method="min").astype(int)
chg = r_all - r_sc
ref["q3"] = {c: [str(r_all[c]), str(r_sc[c]), (f"▲ {chg[c]}" if chg[c] > 0 else f"▼ {-chg[c]}" if chg[c] < 0 else "—"),
                 money(m_all[c]), money(m_sc[c])] for c in m_all.index}
p = v[v["year"].isin([2024, 2025])].pivot_table(index="university", columns="year", values="sale_price", aggfunc="median")
p["pct"] = (p[2025] - p[2024]) / p[2024] * 100
ref["q4"] = {u: [money(r[2024]), money(r[2025]), signed(r["pct"])] for u, r in p.iterrows()}
g = v.dropna(subset=["dom"]).groupby("university")["dom"].agg(["median", "size"])
ref["q5"] = {u: [days(r["median"]), count(r["size"])] for u, r in g.iterrows()}
t = v[(v["tax_annual_amount"] > 0) & (v["tax_annual_amount"] < 0.1 * v["sale_price"])]
g = t.groupby("university").agg(tax=("tax_annual_amount", "sum"), price=("sale_price", "sum"), n=("sale_price", "size"))
g["pct"] = g["tax"] / g["price"] * 100
ref["q6"] = {u: [f"{r['pct']:.2f}%", money(r["tax"]), money(r["price"]), count(r["n"])] for u, r in g.iterrows()}

def tied(s, mode):
    best = s.max() if mode == "max" else s.min()
    return sorted(s[(s - best).abs() < 1e-9].index)

winners = {
    "q1": tied(v.groupby("city_st")["sale_price"].median(), "max"),
    "q2": tied(g2 := (df.groupby("city_st")["sale_price"].mean() / df.groupby("city_st")["sale_price"].median()), "max"),
    "q3": sorted(chg[chg != 0].index),
    "q4": tied(p["pct"], "max") + sorted(p.index[p["pct"] < 0]),
    "q5": tied(v.dropna(subset=["dom"]).groupby("university")["dom"].median(), "max")
          + tied(v.dropna(subset=["dom"]).groupby("university")["dom"].median(), "min"),
    "q6": tied(g["pct"], "max") + tied(g["pct"], "min"),
}

failures = []


async def main():
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path="/usr/bin/google-chrome")
        page = await browser.new_page(viewport={"width": 1440, "height": 900})
        await page.goto(URL)
        await page.wait_for_selector("#app:not([hidden])")
        await page.evaluate("document.querySelectorAll('.q-details').forEach(d => d.open = true)")

        checked = 0
        for q in ["q1", "q2", "q3", "q4", "q5", "q6"]:
            rows = await page.evaluate(f"""[...document.querySelectorAll('#{q}-table tbody tr')]
                .map(tr => [...tr.children].map(c => c.textContent.trim()))""")
            if len(rows) != len(ref[q]):
                failures.append(f"{q}: site shows {len(rows)} rows, reference has {len(ref[q])}")
            for cells in rows:
                name, values = cells[0], cells[1:]
                expected = ref[q].get(name)
                if expected != values:
                    failures.append(f"{q} {name}: site {values} vs reference {expected}")
                checked += len(values)
            # every winner is named, highlighted, in the written answer
            named = await page.evaluate(f"[...document.querySelectorAll('#{q}-answer .ans')].map(e => e.textContent.trim())")
            if sorted(named) != sorted(winners[q]):
                failures.append(f"{q} answer names {named}, expected {winners[q]}")
        print(f"Checked {checked} displayed values and the winners named in all six answers.")

        # Q2 explanation: the counterfactual removes the city's highest sale and recomputes mean AND median
        w = winners["q2"][0]
        prices = df.loc[df["city_st"] == w, "sale_price"].sort_values()
        rest = prices.iloc[:-1]
        expected_bits = [money(prices.iloc[-1]), money(rest.median()), money(rest.mean()),
                         f"{(rest.mean() - rest.median()) / rest.median() * 100:.1f}%"]
        q2_text = await page.inner_text("#q2-answer")
        missing = [b for b in expected_bits if b not in q2_text]
        if missing:
            failures.append(f"Q2 explanation is missing {missing}")
        else:
            print(f"Q2 explanation matches pandas without the {money(prices.iloc[-1])} sale: "
                  f"median {money(rest.median())}, mean {money(rest.mean())}.")

        # Q1–Q6 must not change when filters or the theme change
        before = await page.inner_text("#benchmarks")
        await page.select_option("#ov-university", "University of Illinois Urbana-Champaign")
        await page.select_option("#ov-city", "Champaign, IL")
        await page.select_option("#ex-university", "University of Florida")
        await page.select_option("#ex-beds", "3")
        await page.fill("#ex-min", "200000"); await page.fill("#ex-max", "400000")
        await page.fill("#ex-search", "Ave")
        await page.evaluate("const m=document.querySelector('#ex-miles'); m.value='3'; m.dispatchEvent(new Event('input'))")
        await page.check("#ex-include-excluded")
        await page.click("#theme-toggle")
        await page.wait_for_timeout(600)
        after = await page.inner_text("#benchmarks")
        if before != after:
            failures.append("Q1–Q6 text changed after filters or theme changed")
        else:
            print("Q1–Q6 unchanged after changing 9 filter controls and the theme.")

        # Phone width: open tables must not scroll sideways, and the page must not either
        phone = await browser.new_page(viewport={"width": 390, "height": 844})
        await phone.goto(URL)
        await phone.wait_for_selector("#app:not([hidden])")
        await phone.evaluate("document.querySelectorAll('.q-details').forEach(d => d.open = true)")
        await phone.wait_for_timeout(300)
        over = await phone.evaluate("""[...document.querySelectorAll('.q-table-wrap')]
            .filter(w => w.scrollWidth > w.clientWidth + 1).map(w => w.querySelector('table').id)""")
        page_scroll = await phone.evaluate("document.documentElement.scrollWidth > window.innerWidth")
        if over or page_scroll:
            failures.append(f"phone overflow: tables {over}, page {page_scroll}")
        else:
            print("Phone (390 px): all six value tables fit without sideways scrolling.")
        await browser.close()


asyncio.run(main())
if failures:
    print(f"FAILED ({len(failures)}):")
    print("\n".join(failures))
    sys.exit(1)
print("All display checks passed.")
