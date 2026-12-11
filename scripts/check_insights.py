"""Check of the Insights section (P1) as shown on the page.

Reads P1's text and table in headless Chrome and compares every figure with an independent pandas calculation on
the ORIGINAL CSV, and the headline means with SQL on the SQLite copy. Also checks P1's word count (150-300), that
P2 is present with its supporting table, and that P2 is final, with its required content and no draft label.

Needs pandas, playwright, Google Chrome and a local server:  python3 -m http.server 8765
"""
import asyncio, math, sqlite3, sys
from pathlib import Path
import pandas as pd
from playwright.async_api import async_playwright

ROOT = Path(__file__).resolve().parent.parent
df = pd.read_csv(ROOT / "data" / "college_town_home_sales.csv", dtype={"zipcode": str, "listing_id": str, "county_fips": str, "parcel_number": str})
df["c"] = df["city"] + ", " + df["state"]
v = df[df["sale_price"].between(10_000, 5_000_000)]
money = lambda x: f"${int(x + 0.5):,}"
signed = lambda x: ("+" if x > 0 else "−" if x < 0 else "") + f"{abs(x):.1f}%"
passes, failures = [], []
def ok(c, l): (passes if c else failures).append(l)

con = sqlite3.connect(f"file:{ROOT / 'data' / 'college_town_home_sales.sqlite'}?mode=ro", uri=True)
sql_all = con.execute("SELECT AVG(sale_price) FROM home_sales").fetchone()[0]
sql_in = con.execute("SELECT AVG(sale_price) FROM home_sales WHERE sale_price BETWEEN 10000 AND 5000000").fetchone()[0]
sql_athens = con.execute("SELECT AVG(sale_price) FROM home_sales WHERE city='Athens' AND state='GA' AND sale_price BETWEEN 10000 AND 5000000").fetchone()[0]

# pandas reference table
ra = df.groupby("c")["sale_price"].mean().rank(ascending=False, method="min").astype(int)
rs = v.groupby("c")["sale_price"].mean().rank(ascending=False, method="min").astype(int)
ref = {"All 18 cities": [f"{len(df):,} → {len(v):,}", money(df.sale_price.mean()), money(v.sale_price.mean()),
                         signed((v.sale_price.mean() - df.sale_price.mean()) / df.sale_price.mean() * 100),
                         f"{money(df.sale_price.median())} → {money(v.sale_price.median())}", "—"]}
for c, g in df.groupby("c"):
    h = v[v["c"] == c]
    if len(h) == len(g): continue
    rank = f"{ra[c]} (no change)" if ra[c] == rs[c] else f"{ra[c]} → {rs[c]}"
    ref[c] = [f"{len(g):,} → {len(h):,}", money(g.sale_price.mean()), money(h.sale_price.mean()),
              signed((h.sale_price.mean() - g.sale_price.mean()) / g.sale_price.mean() * 100),
              f"{money(g.sale_price.median())} → {money(h.sale_price.median())}", rank]

async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch(executable_path="/usr/bin/google-chrome")
        pg = await b.new_page(viewport={"width": 1440, "height": 900}); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto("http://localhost:8765/index.html"); await pg.wait_for_selector("#p1-table tbody tr", state="attached")
        rows = dict(await pg.evaluate("[...document.querySelectorAll('#p1-table tbody tr')].map(tr => [tr.children[0].textContent.trim(), [...tr.children].slice(1).map(c => c.textContent.trim())])"))
        ok(rows == ref, f"P1 table: overall row and {len(ref) - 1} affected cities × 6 values match pandas")
        text = await pg.inner_text("#p1-text")
        words = len(text.split())
        ok(150 <= words <= 300, f"P1 length: {words} words (150–300)")
        a, h = df[df.c == "Athens, GA"].sale_price, v[v.c == "Athens, GA"].sale_price
        p99 = sorted(df.sale_price)[math.ceil(0.99 * len(df)) - 1]
        need = [f"{(df.sale_price < 10_000).sum()} sales are below $10,000", f"{(df.sale_price > 5_000_000).sum()} are above $5,000,000",
                money(df.sale_price.max()), money(df.sale_price.mean()), money(v.sale_price.mean()), money(a.mean()), money(h.mean()),
                f"about ${p99 / 1e6:.1f} million", "from 9th to 11th"]
        missing = [x for x in need if x not in text]
        ok(not missing, f"P1 text figures match pandas {missing}")
        ok(money(sql_all) in text and money(sql_in) in text and money(sql_athens) in text,
           f"P1 headline means match SQL on the SQLite copy ({money(sql_all)} → {money(sql_in)}; Athens {money(sql_athens)})")
        p2 = await pg.inner_text("#p2 .insight-text")
        ok(150 <= len(p2.split()) <= 300 and await pg.evaluate("document.querySelectorAll('#p2 tbody tr').length") == 6,
           f"P2 present ({len(p2.split())} words) with its 6-row supporting table")
        ok(await pg.query_selector("#p2-draft") is None and "Draft" not in await pg.inner_text("#p2"),
           "P2 is final: no draft label")
        ok("Claude Code" in p2 and "Claude Opus 5.5" in p2 and "portfolio" in p2 and "median" in p2 and "pull request" in p2
           and "Jupyter" in p2 and "verification" in p2, "P2 keeps the agent and model, portfolio experience, Q2 correction, PR reviews, verification and the pandas/SQL/Jupyter comparison")
        ok(not errs, "no JavaScript errors")
        await b.close()

asyncio.run(main())
for p in passes: print("PASS ", p)
for f in failures: print("FAIL ", f)
print(f"\n{len(passes)} passed, {len(failures)} failed")
sys.exit(1 if failures else 0)
