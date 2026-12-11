/* Campus Housing Explorer: interactive graded questions Q7–Q10.
 *
 * Each question has its own inputs and recalculates its written answer, chart and value table whenever
 * an input changes. The calculations are js/calc.js (q7–q10), checked against pandas and SQL by
 * scripts/verify_part2.py, run on ALL rows, so the page filters never change these answers.
 *
 *   Q7  exact bedroom count → every city's median sale price and sales; lowest median wins ($10K–$5M)
 *   Q8  inclusive price range (clamped to $10K–$5M) → every city's median days on market and sales used
 *       (only sales with both a list and a contract date); shortest median wins
 *   Q9  city + year → sales per month, January–December, zero months included; all dated sales (no price range)
 *   Q10 campus area, maximum budget (capped at $5M), minimum bedrooms → median miles to campus and sales
 *
 * Every tied winner is reported. Inputs are saved in the shareable link (q7_beds, q8_min, q8_max,
 * q9_city, q9_year, q10_campus, q10_budget, q10_beds) through Filters.registerParam.
 */
(function () {
  "use strict";

  let api, rows, cityNames, uniNames, years, dateRange;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => api.escapeHtml(s);
  const money = (n) => api.fmtMoney(n);
  const int = (n) => api.fmtInt(n);
  const days1 = (n) => (n == null ? "—" : n.toFixed(1) + " days");
  const miles2 = (n) => (n == null ? "—" : n.toFixed(2) + " mi");
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const listText = (items) => (items.length <= 1 ? items.join("") : items.slice(0, -1).join(", ") + " and " + items[items.length - 1]);
  const ans = (s) => `<span class="ans ans-a">${esc(s)}</span>`;
  const strong = (s) => `<strong>${s}</strong>`;
  const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

  /** Read a number box: null when empty, NaN when not a number. Commas and $ signs are accepted. */
  const readNum = (id) => {
    const raw = String($(id).value).trim();
    if (raw === "") return null;
    const n = Number(raw.replace(/[$,\s]/g, ""));
    return Number.isFinite(n) ? n : NaN;
  };

  function setError(id, msg) {
    const box = $(id);
    box.textContent = msg || "";
    box.hidden = !msg;
  }
  function markInvalid(ids, bad) { ids.forEach((i) => $(i).classList.toggle("is-invalid", bad)); }

  /** Empty or invalid input: replace the answer with an explanation and clear the chart, so no statistic is shown. */
  function showNoAnswer(q, html) {
    $(`${q}-answer`).innerHTML = `<p class="q-empty">${html}</p>`;
    const ch = api.charts[q];
    if (ch) { ch.data.labels = []; ch.data.datasets.forEach((d) => { d.data = []; }); ch.update(); }
    $(`${q}-table`).innerHTML = "";
    $(`${q}-chart-wrap`).classList.add("is-empty");
  }
  const chartReady = (q) => $(`${q}-chart-wrap`).classList.remove("is-empty");

  function tableHtml(head, body, hl) {
    return `<thead><tr>${head.map((h, i) => `<th scope="col" class="${i ? "" : "text"}">${h}</th>`).join("")}</tr></thead>
      <tbody>${body.map((cells, r) => `<tr class="${hl && hl(r) ? "hl-a" : ""}">${cells.map((c, i) => (i ? `<td>${c}</td>` : `<th scope="row" class="text">${c}</th>`)).join("")}</tr>`).join("")}</tbody>`;
  }

  const horizontalBar = (id, xTitle, tick) => new Chart($(id), {
    type: "bar",
    data: { labels: [], datasets: [{ data: [], backgroundColor: [], borderRadius: 4, barPercentage: 0.78 }] },
    options: {
      indexAxis: "y",
      plugins: { legend: { display: false } },
      scales: {
        x: { beginAtZero: true, title: { display: true, text: xTitle }, ticks: { callback: tick } },
        y: { grid: { display: false }, ticks: { autoSkip: false, font: { weight: "500" } } },
      },
    },
    plugins: [Benchmarks.valueLabels],
  });

  // ---------------------------------------------------------------- Q7
  function q7() {
    const beds = readNum("q7-beds");
    const bad = beds == null || Number.isNaN(beds) || !Number.isInteger(beds) || beds < 0;
    markInvalid(["q7-beds"], bad);
    if (bad) {
      setError("q7-error", "Enter a whole number of bedrooms, 0 or more.");
      return showNoAnswer("q7", "Enter a whole number of bedrooms to see the answer.");
    }
    setError("q7-error", "");
    const r = Calc.q7(rows, beds);
    const label = `exactly ${beds} ${beds === 1 ? "bedroom" : "bedrooms"}`;
    if (!r.totalSales) {
      return showNoAnswer("q7", `No sale from $10,000 to $5,000,000 has ${esc(label)}, so there is no lowest median to report. ` +
        `The dataset's sales range from 1 to ${int(Math.max(...rows.map((x) => x.beds || 0)))} bedrooms.`);
    }
    chartReady("q7");
    const win = new Set(r.winners.map((w) => w.name));
    const withSales = r.cities.filter((c) => c.n > 0);
    const none = r.cities.filter((c) => c.n === 0);
    const w = r.winners;
    const lead = w.length === 1
      ? `Among the ${int(r.totalSales)} sales with ${esc(label)}, ${ans(w[0].name)} has the lowest median sale price, ${strong(money(w[0].median))} (${int(w[0].n)} ${w[0].n === 1 ? "sale" : "sales"}).`
      : `Among the ${int(r.totalSales)} sales with ${esc(label)}, ${listText(w.map((x) => ans(x.name)))} tie for the lowest median sale price, ${strong(money(w[0].median))}.`;
    const highest = withSales[withSales.length - 1];
    const extra = withSales.length > 1 ? ` The highest is ${esc(highest.name)}, at ${money(highest.median)}.` : "";
    const noneText = none.length ? ` ${none.length === 1 ? "One city has" : `${none.length} cities have`} no sales with ${esc(label)}: ${esc(listText(none.map((c) => c.name)))}.` : "";
    $("q7-answer").innerHTML = `<p>${lead}${extra}${noneText}</p>`;
    $("q7-table").innerHTML = tableHtml(["City", "Median sale price", "Sales"],
      r.cities.map((c) => [esc(c.name), c.n ? money(c.median) : "No sales", int(c.n)]), (i) => win.has(r.cities[i].name));
    const ch = api.charts.q7;
    ch.data.labels = r.cities.map((c) => c.name);
    const ds = ch.data.datasets[0];
    ds.data = r.cities.map((c) => (c.n ? c.median : 0));
    ds.backgroundColor = r.cities.map((c) => (win.has(c.name) ? api.C.orange : api.C.navy));
    ds.valueLabel = { format: (v, i, narrow) => (r.cities[i].n ? (narrow ? api.fmtMoneyShort(v) : money(v)) : "No sales"), strong: (i) => win.has(r.cities[i].name) };
    ch.options.plugins.tooltip = { callbacks: { title: (it) => it[0].label, label: (c) => { const d = r.cities[c.dataIndex]; return d.n ? [` Median sale price: ${money(d.median)}`, ` Sales: ${int(d.n)}`] : [" No sales with this bedroom count"]; } } };
    ch.update();
  }

  // ---------------------------------------------------------------- Q8
  function q8() {
    const lo = readNum("q8-min"), hi = readNum("q8-max");
    const nan = Number.isNaN(lo) || Number.isNaN(hi) || (lo != null && lo < 0) || (hi != null && hi < 0);
    const conflict = !nan && lo != null && hi != null && lo > hi;
    markInvalid(["q8-min", "q8-max"], nan || conflict);
    if (nan) { setError("q8-error", "Prices must be numbers of 0 or more."); return showNoAnswer("q8", "Enter a valid price range to see the answer."); }
    if (conflict) { setError("q8-error", `The minimum (${money(lo)}) is higher than the maximum (${money(hi)}).`); return showNoAnswer("q8", "No sale can fall in a range whose minimum is above its maximum. Correct the range to see the answer."); }
    setError("q8-error", "");
    const r = Calc.q8(rows, lo, hi);
    const notes = [];
    if (lo != null && lo < Calc.PRICE_MIN) notes.push(`the minimum is raised to the $10,000 floor`);
    if (hi != null && hi > Calc.PRICE_MAX) notes.push(`the maximum is capped at $5,000,000`);
    if (lo == null) notes.push("no minimum entered, so the range starts at $10,000");
    if (hi == null) notes.push("no maximum entered, so the range ends at $5,000,000");
    $("q8-scope").textContent = notes.length ? `Analysis range applies: ${notes.join("; ")}.` : "";
    if (!r.range || !r.salesUsed) {
      const why = !r.range
        ? "The entered range lies entirely outside the $10,000–$5,000,000 analysis range."
        : r.salesInRange
          ? `${int(r.salesInRange)} ${r.salesInRange === 1 ? "sale falls" : "sales fall"} in this range, but none has both a list date and a contract date, so days on market cannot be measured.`
          : "No sale falls in this price range.";
      return showNoAnswer("q8", `${why} There is no shortest median to report.`);
    }
    chartReady("q8");
    const win = new Set(r.winners.map((w) => w.name));
    const rangeText = `${money(r.range.lo)} to ${money(r.range.hi)}`;
    const w = r.winners;
    const lead = w.length === 1
      ? `For sales from ${rangeText}, ${ans(w[0].name)} has the shortest median time on market, ${strong(days1(w[0].medianDom))} (${int(w[0].n)} ${w[0].n === 1 ? "sale" : "sales"}).`
      : `For sales from ${rangeText}, ${listText(w.map((x) => ans(x.name)))} tie for the shortest median time on market, ${strong(days1(w[0].medianDom))}.`;
    const none = r.cities.filter((c) => !c.n);
    const noneText = none.length ? ` ${none.length === 1 ? "One city has" : `${none.length} cities have`} no qualifying sales: ${esc(listText(none.map((c) => c.name)))}.` : "";
    $("q8-answer").innerHTML = `<p>${lead}${noneText}</p><p class="q-sub">Based on ${int(r.salesUsed)} of the ${int(r.salesInRange)} sales in this range; ${int(r.salesInRange - r.salesUsed)} without both a list and a contract date are excluded, not counted as zero days.</p>`;
    $("q8-table").innerHTML = tableHtml(["City", "Median days on market", "Sales used"],
      r.cities.map((c) => [esc(c.name), c.n ? days1(c.medianDom) : "No sales", int(c.n)]), (i) => win.has(r.cities[i].name));
    const ch = api.charts.q8;
    ch.data.labels = r.cities.map((c) => c.name);
    const ds = ch.data.datasets[0];
    ds.data = r.cities.map((c) => (c.n ? c.medianDom : 0));
    ds.backgroundColor = r.cities.map((c) => (win.has(c.name) ? api.C.orange : api.C.navy));
    ds.valueLabel = { format: (v, i) => (r.cities[i].n ? days1(v) : "No sales"), strong: (i) => win.has(r.cities[i].name) };
    ch.options.plugins.tooltip = { callbacks: { title: (it) => it[0].label, label: (c) => { const d = r.cities[c.dataIndex]; return d.n ? [` Median: ${days1(d.medianDom)}`, ` Sales used: ${int(d.n)} of ${int(d.nInRange)} in range`] : [" No qualifying sales"]; } } };
    ch.update();
  }

  // ---------------------------------------------------------------- Q9
  function q9() {
    const city = $("q9-city").value;
    const year = readNum("q9-year");
    const bad = year == null || Number.isNaN(year) || !Number.isInteger(year) || year < 1000 || year > 9999;
    markInvalid(["q9-year"], bad);
    if (bad) { setError("q9-error", "Enter a four-digit year."); return showNoAnswer("q9", "Enter a year to see the answer."); }
    setError("q9-error", "");
    const r = Calc.q9(rows, city, year);
    const partial = year === dateRange.firstYear ? `Sales in this dataset begin on ${dateRange.first}, so earlier months of ${year} are not covered.`
      : year === dateRange.lastYear ? `Sales in this dataset end on ${dateRange.last}, so later months of ${year} are not covered.` : "";
    chartReady("q9");
    if (!r.total) {
      $("q9-answer").innerHTML = `<p class="q-empty">${esc(city)} has no recorded sales in ${year}, so no month stands out; every month shows zero.${year < dateRange.firstYear || year > dateRange.lastYear ? ` The dataset covers ${dateRange.first} to ${dateRange.last}.` : ""}</p>`;
    } else {
      const w = r.winners.map((m) => MONTHS[m.month - 1]);
      const top = r.winners[0].n;
      const lead = w.length === 1
        ? `In ${esc(city)} in ${year}, ${ans(w[0])} had the most sales, ${strong(int(top))}, out of ${int(r.total)} for the year.`
        : `In ${esc(city)} in ${year}, ${listText(w.map(ans))} tie for the most sales, ${strong(int(top))} each, out of ${int(r.total)} for the year.`;
      $("q9-answer").innerHTML = `<p>${lead}</p>${partial ? `<p class="q-sub">${esc(partial)}</p>` : ""}`;
    }
    const win = new Set(r.winners.map((m) => m.month));
    $("q9-table").innerHTML = tableHtml(["Month", "Sales"], r.months.map((m) => [MONTHS[m.month - 1], int(m.n)]), (i) => win.has(i + 1));
    const ch = api.charts.q9;
    ch.data.labels = MONTHS.map((m) => m.slice(0, 3));
    const ds = ch.data.datasets[0];
    ds.data = r.months.map((m) => m.n);
    ds.backgroundColor = r.months.map((m) => (win.has(m.month) ? api.C.orange : api.C.navy));
    ds.valueLabel = { format: (v) => int(v), strong: (i) => win.has(i + 1) };
    ch.options.plugins.tooltip = { callbacks: { title: (it) => `${MONTHS[it[0].dataIndex]} ${year}`, label: (c) => ` Sales: ${int(c.raw)}` } };
    ch.update();
  }

  // ---------------------------------------------------------------- Q10
  function q10() {
    const uni = $("q10-campus").value;
    const budget = readNum("q10-budget"), beds = readNum("q10-beds");
    const badBudget = budget == null || Number.isNaN(budget) || budget < 0;
    const badBeds = beds == null || Number.isNaN(beds) || !Number.isInteger(beds) || beds < 0;
    markInvalid(["q10-budget"], badBudget); markInvalid(["q10-beds"], badBeds);
    if (badBudget || badBeds) {
      setError("q10-error", [badBudget ? "Enter a maximum budget in dollars." : "", badBeds ? "Enter a whole number of bedrooms, 0 or more." : ""].filter(Boolean).join(" "));
      return showNoAnswer("q10", "Enter a budget and a minimum number of bedrooms to see the answer.");
    }
    setError("q10-error", "");
    const r = Calc.q10(rows, uni, budget, beds);
    $("q10-scope").textContent = budget > Calc.PRICE_MAX ? "Analysis range applies: the budget is capped at $5,000,000." : "";
    const crit = `priced from $10,000 up to ${money(r.maxBudget)} with at least ${beds} ${beds === 1 ? "bedroom" : "bedrooms"}`;
    if (!r.n) {
      const why = budget < Calc.PRICE_MIN ? " The budget is below the $10,000 floor of the analysis range." : "";
      return showNoAnswer("q10", `No sale in the ${esc(uni)} area is ${esc(crit)}, so there is no median distance to report.${why}`);
    }
    chartReady("q10");
    $("q10-answer").innerHTML = `<p>In the ${esc(uni)} area, ${strong(int(r.n))} ${r.n === 1 ? "sale is" : "sales are"} ${esc(crit)}. Their median distance to campus is ${ans(miles2(r.medianMiles))}.</p>`;
    // Histogram of distances in half-mile bins
    const max = Math.max(...r.miles);
    const step = max > 12 ? 1 : 0.5;
    const nb = Math.max(1, Math.ceil((max + 1e-9) / step));
    const counts = Array(nb).fill(0);
    r.miles.forEach((m) => { counts[Math.min(nb - 1, Math.floor(m / step))]++; });
    const label = (i) => `${(i * step).toFixed(1)}–${((i + 1) * step).toFixed(1)}`;
    const medianBin = Math.min(nb - 1, Math.floor(r.medianMiles / step));
    $("q10-table").innerHTML = tableHtml(["Miles to campus", "Sales"], counts.map((n, i) => [label(i), int(n)]), (i) => i === medianBin);
    const ch = api.charts.q10;
    ch.data.labels = counts.map((_, i) => label(i));
    const ds = ch.data.datasets[0];
    ds.data = counts;
    ds.backgroundColor = counts.map((_, i) => (i === medianBin ? api.C.orange : api.C.navy));
    ds.medianLine = { value: r.medianMiles, step, text: `Median ${miles2(r.medianMiles)}` };
    ch.options.plugins.tooltip = { callbacks: { title: (it) => `${it[0].label} miles`, label: (c) => ` Sales: ${int(c.raw)}${c.dataIndex === medianBin ? " (contains the median)" : ""}` } };
    ch.update();
  }

  /** Q10 histogram: dashed vertical line at the median distance. */
  const medianLine = {
    id: "medianLine",
    afterDatasetsDraw(chart) {
      const m = chart.data.datasets[0] && chart.data.datasets[0].medianLine;
      if (!m || !chart.data.labels.length) return;
      const area = chart.chartArea, ctx = chart.ctx;
      // Position from the drawn bar itself: bins are [i·step, (i+1)·step), and the bar for bin i spans
      // exactly its drawn width, so the line sits at the same fraction of that bar as the median of the bin.
      const bars = chart.getDatasetMeta(0).data;
      const i = Math.min(bars.length - 1, Math.floor(m.value / m.step));
      const frac = m.value / m.step - i;
      const bar = bars[i];
      const px = bar.x - bar.width / 2 + frac * bar.width;
      chart.$medianPx = px; // exposed for the automated check
      ctx.save();
      ctx.strokeStyle = api.C.strong; ctx.setLineDash([5, 4]); ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(px, area.top + 14); ctx.lineTo(px, area.bottom); ctx.stroke();
      ctx.setLineDash([]); ctx.fillStyle = api.C.strong;
      ctx.font = `600 11.5px ${api.fontFamily}`;
      ctx.textAlign = px > area.right - 120 ? "right" : "left";
      ctx.fillText(m.text, px + (ctx.textAlign === "left" ? 6 : -6), area.top + 10);
      ctx.restore();
    },
  };

  // ---------------------------------------------------------------- init
  function init(allRows, sharedApi) {
    api = sharedApi; rows = allRows;
    cityNames = Calc.listOf(rows, "city");
    uniNames = Calc.listOf(rows, "university");
    const dates = rows.map((r) => r.sale_date).filter(Boolean).sort();
    const fmtD = (s) => new Date(s + "T00:00:00Z").toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
    dateRange = { first: fmtD(dates[0]), last: fmtD(dates[dates.length - 1]), firstYear: Number(dates[0].slice(0, 4)), lastYear: Number(dates[dates.length - 1].slice(0, 4)) };
    years = Array.from(new Set(rows.map((r) => r.year).filter(Boolean))).sort();

    $("q9-city").innerHTML = cityNames.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join("");
    $("q10-campus").innerHTML = uniNames.map((u) => `<option value="${esc(u)}">${esc(u)}</option>`).join("");
    $("q9-city").value = "Champaign, IL";
    $("q10-campus").value = "University of Illinois Urbana-Champaign";
    $("q9-year-hint").textContent = `Data covers ${years[0]}–${years[years.length - 1]}`;

    api.charts.q7 = horizontalBar("q7-chart", "Median sale price", api.fmtMoneyShort);
    api.charts.q8 = horizontalBar("q8-chart", "Median days on market", (v) => v);
    api.charts.q9 = new Chart($("q9-chart"), {
      type: "bar",
      data: { labels: [], datasets: [{ data: [], backgroundColor: [], borderRadius: 4, barPercentage: 0.8 }] },
      options: { plugins: { legend: { display: false } }, scales: {
        x: { grid: { display: false }, title: { display: true, text: "Month of sale" } },
        y: { beginAtZero: true, grace: "12%", title: { display: true, text: "Number of sales" }, ticks: { precision: 0 } } } },
      plugins: [Benchmarks.valueLabels],
    });
    api.charts.q10 = new Chart($("q10-chart"), {
      type: "bar",
      data: { labels: [], datasets: [{ data: [], backgroundColor: [], borderRadius: 2, barPercentage: 1, categoryPercentage: 0.94 }] },
      options: { plugins: { legend: { display: false } }, scales: {
        x: { grid: { display: false }, title: { display: true, text: "Miles to campus" }, ticks: { maxRotation: 0, autoSkip: true } },
        y: { beginAtZero: true, grace: "8%", title: { display: true, text: "Number of sales" }, ticks: { precision: 0 } } } },
      plugins: [medianLine],
    });

    // Shareable link: only settings that differ from the defaults are written
    const DEF = { q7_beds: "3", q8_min: "200000", q8_max: "400000", q9_city: "Champaign, IL", q9_year: "2024",
      q10_campus: "University of Illinois Urbana-Champaign", q10_budget: "300000", q10_beds: "3" };
    const FIELDS = { q7_beds: "q7-beds", q8_min: "q8-min", q8_max: "q8-max", q9_city: "q9-city", q9_year: "q9-year",
      q10_campus: "q10-campus", q10_budget: "q10-budget", q10_beds: "q10-beds" };
    Object.entries(FIELDS).forEach(([key, id]) => {
      $(id).value = DEF[key];
      Filters.registerParam(key, {
        read: () => { const v = String($(id).value).trim(); return v === DEF[key] ? "" : v === "" ? "none" : v; },
        write: (v) => {
          const el = $(id);
          if (el.tagName === "SELECT") { if ([...el.options].some((o) => o.value === v)) el.value = v; }
          else el.value = v === "none" ? "" : v.slice(0, 20);
        },
      });
    });
    Filters.readExtraParams();

    const wire = (ids, fn) => {
      const later = debounce(() => { fn(); Filters.writeUrl(); }, 300);
      ids.forEach((id) => {
        $(id).addEventListener("input", later);
        $(id).addEventListener("change", () => { fn(); Filters.writeUrl(); });
      });
    };
    wire(["q7-beds"], q7);
    wire(["q8-min", "q8-max"], q8);
    wire(["q9-city", "q9-year"], q9);
    wire(["q10-campus", "q10-budget", "q10-beds"], q10);
    document.querySelectorAll("[data-q-preset]").forEach((b) => b.addEventListener("click", () => {
      const [id, v] = b.dataset.qPreset.split("=");
      $(id).value = v;
      $(id).dispatchEvent(new Event("change"));
    }));
    api.themeHooks.push(() => { q7(); q8(); q9(); q10(); });
    q7(); q8(); q9(); q10();
    Filters.writeUrl();
  }

  window.Interactive = { init };
})();
