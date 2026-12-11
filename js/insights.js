/* Campus Housing Explorer: Insights (P1 data quality).
 *
 * P1 is written around the first data-quality issue in docs/data_description_sheet.md, implausible sale prices.
 * Every number in its text, table and chart is computed here from all 35,442 rows when the page loads
 * (checked independently by scripts/verify_insights.py). P2 is the author's own reflection, written in
 * index.html, and contains no computed figures beyond those also shown elsewhere on the page.
 */
(function () {
  "use strict";

  let api;
  const $ = (id) => document.getElementById(id);
  const money = (n) => api.fmtMoney(n);
  const int = (n) => api.fmtInt(n);
  const pctChange = (a, b) => ((b - a) / a) * 100;
  const signed = (n) => (n > 0 ? "+" : n < 0 ? "−" : "") + Math.abs(n).toFixed(1) + "%";
  const ordinal = (n) => { const s = ["th", "st", "nd", "rd"], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); };

  function stats(rows) {
    const p = rows.map((r) => r.sale_price);
    return { n: p.length, mean: Calc.mean(p), median: Calc.median(p) };
  }

  function init(rows, sharedApi) {
    api = sharedApi;
    const priced = rows.filter((r) => r.sale_price != null);
    const scoped = priced.filter((r) => r.in_scope);
    const low = priced.filter((r) => r.sale_price < Calc.PRICE_MIN);
    const high = priced.filter((r) => r.sale_price > Calc.PRICE_MAX);
    const zero = low.filter((r) => r.sale_price === 0).length;
    const maxPrice = Math.max(...priced.map((r) => r.sale_price));
    const all = stats(priced), inRange = stats(scoped);
    // 99th percentile (nearest-rank), for context from the data description sheet
    const sorted = priced.map((r) => r.sale_price).sort((a, b) => a - b);
    const p99 = sorted[Math.ceil(0.99 * sorted.length) - 1];

    // City-level effect, with ranks by mean (Q3's method)
    const q3 = new Map(Calc.q3(rows).cities.map((c) => [c.name, c]));
    const byCity = (rs) => { const m = new Map(); rs.forEach((r) => { if (!m.has(r.city)) m.set(r.city, []); m.get(r.city).push(r); }); return m; };
    const allBy = byCity(priced), inBy = byCity(scoped);
    const affected = Array.from(allBy.keys()).filter((c) => (inBy.get(c) || []).length !== allBy.get(c).length).map((c) => {
      const a = stats(allBy.get(c)), b = stats(inBy.get(c) || []);
      const rs = allBy.get(c);
      return { name: c, a, b, high: rs.filter((r) => r.sale_price > Calc.PRICE_MAX).length, low: rs.filter((r) => r.sale_price < Calc.PRICE_MIN).length,
        rankAll: q3.get(c).rankAll, rankScoped: q3.get(c).rankScoped };
    }).sort((x, y) => (y.a.mean - y.b.mean) - (x.a.mean - x.b.mean));
    const movers = Calc.q3(rows).changed;
    const athens = affected.find((c) => c.name === "Athens, GA");
    const most = [...affected].sort((x, y) => y.high - x.high)[0];

    // ---- text (about 230 words)
    const moverText = movers.map((c) => `${c.name} ${c.change < 0 ? "falls" : "rises"} from ${ordinal(c.rankAll)} to ${ordinal(c.rankScoped)}`).join("; ");
    $("p1-text").innerHTML = `
      <p><strong>The issue.</strong> The data description sheet flags some sale prices as impossible (its issue 3). ${int(low.length)} sales
        are below $10,000 (${zero === 1 ? "one of them" : `${zero} of them`} at $0), and ${int(high.length)} are above $5,000,000, up to ${money(maxPrice)}.
        With a median of ${money(all.median)} and a 99th percentile of about $${(p99 / 1e6).toFixed(1)} million, these values sit far outside the ordinary
        market, and a few of them can pull an average well away from the typical sale.</p>
      <p><strong>How it was handled.</strong> Every statistic on this site uses sales from $10,000 to $5,000,000, inclusive, except where a
        question calls for all rows (Q2, the first ranking in Q3, and Q9). The range is an analytical choice, not a finding that the
        excluded sales are invalid; they remain visible in the Property Explorer.</p>
      <p><strong>What it changes.</strong> The range removes ${int(priced.length - scoped.length)} of ${int(priced.length)} sales, yet the overall median stays at
        ${money(inRange.median)}, while the overall mean falls from ${money(all.mean)} to ${money(inRange.mean)} (${signed(pctChange(all.mean, inRange.mean))}).
        The effect is concentrated in a few cities. ${athens ? `In Athens, GA, ${int(athens.a.n - athens.b.n)} excluded sales, including the ${money(maxPrice)} sale,
        lower the mean from ${money(athens.a.mean)} to ${money(athens.b.mean)} (${signed(pctChange(athens.a.mean, athens.b.mean))}) while its median stays at ${money(athens.b.median)}.` : ""}
        ${most && most !== athens ? `${most.name} loses the most high-priced sales (${int(most.high)}), and its mean falls ${Math.abs(pctChange(most.a.mean, most.b.mean)).toFixed(1)}%, from ${money(most.a.mean)} to ${money(most.b.mean)}.` : ""}
        Ranked by mean price, ${moverText}. Medians barely move; means and rankings built on them do.</p>`;

    // ---- table: overall plus every affected city
    const row = (label, a, b, rankText) => `<tr><th scope="row" class="text">${label}</th><td>${int(a.n)} → ${int(b.n)}</td>
      <td>${money(a.mean)}</td><td>${money(b.mean)}</td><td>${signed(pctChange(a.mean, b.mean))}</td>
      <td>${money(a.median)} → ${money(b.median)}</td><td>${rankText}</td></tr>`;
    $("p1-table").insertAdjacentHTML("beforeend", `
      <thead><tr><th scope="col" class="text">Market</th><th scope="col">Sales</th><th scope="col">Mean, all rows</th><th scope="col">Mean, $10K–$5M</th>
        <th scope="col">Change in mean</th><th scope="col">Median</th><th scope="col">Rank by mean</th></tr></thead>
      <tbody>${row("All 18 cities", all, inRange, "—")}${affected.map((c) => row(api.escapeHtml(c.name), c.a, c.b,
        c.rankAll === c.rankScoped ? `${c.rankAll} (no change)` : `${c.rankAll} → ${c.rankScoped}`)).join("")}</tbody>`);
    $("p1-table").querySelector("tbody tr").classList.add("total-row");
    const unaffectedMovers = movers.filter((c) => !affected.some((a) => a.name === c.name));
    $("p1-note").textContent = `The table lists the overall figures and every city that loses at least one sale to the range.` +
      (unaffectedMovers.length ? ` ${unaffectedMovers.map((c) => c.name).join(" and ")} ${unaffectedMovers.length === 1 ? "loses" : "lose"} no sales but ${unaffectedMovers.length === 1 ? "moves" : "move"} in the ranking because other cities' means change.` : "");

    // ---- chart: mean before and after for every affected city
    const before = () => api.C.navyLight, after = () => api.C.navy;
    $("p1-chart-box").style.height = Math.max(260, affected.length * 46 + 80) + "px";
    api.charts.p1 = new Chart($("p1-chart"), {
      type: "bar",
      data: {
        labels: affected.map((c) => c.name),
        datasets: [
          { label: "All rows", data: affected.map((c) => c.a.mean), backgroundColor: before(), borderRadius: 3, barPercentage: 0.85, categoryPercentage: 0.75 },
          { label: "$10K–$5M", data: affected.map((c) => c.b.mean), backgroundColor: after(), borderRadius: 3, barPercentage: 0.85, categoryPercentage: 0.75 },
        ],
      },
      options: {
        indexAxis: "y",
        interaction: { mode: "index", intersect: false, axis: "y" },
        plugins: { legend: { display: false }, tooltip: { callbacks: {
          label: (c) => ` ${c.dataset.label}: ${money(c.raw)}`,
          afterBody: (it) => { const d = affected[it[0].dataIndex]; return [` Change: ${signed(pctChange(d.a.mean, d.b.mean))}`, ` Excluded: ${int(d.high)} above $5M, ${int(d.low)} below $10K`]; },
        } } },
        scales: {
          x: { beginAtZero: true, title: { display: true, text: "Mean sale price" }, ticks: { callback: api.fmtMoneyShort } },
          y: { grid: { display: false }, ticks: { autoSkip: false, font: { weight: "500" } } },
        },
      },
    });
    api.themeHooks.push(() => { const [a, b] = api.charts.p1.data.datasets; a.backgroundColor = before(); b.backgroundColor = after(); });
  }

  window.Insights = { init };
})();
