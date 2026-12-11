/* Campus Housing Explorer: Market benchmarks, graded questions Q1–Q6.
 *
 * Every figure comes from js/calc.js (checked against pandas and SQL by scripts/verify_part2.py).
 * This section is computed ONCE from all 35,442 rows when the page loads. It never reads the
 * page's filters, so Q1–Q6 cannot change when a visitor filters the dashboard.
 *
 * Display rounding: prices in whole dollars; percentages and days to one decimal place;
 * tax burden to two decimal places (values are under 2%).
 */
(function () {
  "use strict";

  let api; // shared helpers from js/app.js: palette, theme hooks, chart registry, formatters

  // ---------------------------------------------------------------- text helpers
  const esc = (s) => api.escapeHtml(s);
  const money = (n) => api.fmtMoney(n);
  const pct1 = (n) => (n == null ? "—" : n.toFixed(1) + "%");
  const signedPct = (n) => (n == null ? "—" : (n > 0 ? "+" : n < 0 ? "−" : "") + Math.abs(n).toFixed(1) + "%");
  const days = (n) => (n == null ? "—" : n.toFixed(1) + " days");
  const ordinal = (n) => { const s = ["th", "st", "nd", "rd"], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); };
  const NUMBER_WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
  const word = (n) => NUMBER_WORDS[n] || String(n);
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  /** "A", "A and B", "A, B and C" */
  function listText(items, sep = ", ") {
    if (items.length <= 1) return items.join("");
    return items.slice(0, -1).join(sep) + (sep === "; " ? "; and " : " and ") + items[items.length - 1];
  }
  const nameA = (s) => `<span class="ans ans-a">${esc(s)}</span>`;  // first answer (highest, largest, slowest)
  const nameB = (s) => `<span class="ans ans-b">${esc(s)}</span>`;  // second answer (lowest, fastest, decreases)
  const num = (s) => `<strong>${s}</strong>`;
  /** Campus-area name for chart axes (full names appear in answers, tooltips and tables). */
  const areaLabel = (name) => { const s = api.shortUni(name); return s === "Wisconsin–Madison" ? "UW–Madison" : s; };

  // ---------------------------------------------------------------- chart plugins
  /** Draws each bar's or point's value beside it. Configure per dataset: dataset.valueLabel = { format(v, i), strong(i) }. */
  const valueLabels = {
    id: "valueLabels",
    // Horizontal charts: reserve exactly enough room on the right for the widest label, so none is cut off
    beforeLayout(chart) {
      if (chart.options.indexAxis !== "y") return;
      const narrow = chart.width < 520;
      const { ctx } = chart;
      let widest = 0;
      ctx.save();
      ctx.font = `700 ${narrow ? 10.5 : 11.5}px ${api.fontFamily}`;
      chart.data.datasets.forEach((ds) => {
        if (!ds.valueLabel) return;
        ds.data.forEach((v, i) => {
          const raw = Array.isArray(v) ? v[1] : v;
          if (raw == null || raw < 0) return;
          widest = Math.max(widest, ctx.measureText(ds.valueLabel.format(raw, i, narrow)).width + (ds.valueLabel.offset || 6));
        });
      });
      ctx.restore();
      const pad = chart.options.layout.padding;
      chart.options.layout.padding = Object.assign({}, typeof pad === "object" ? pad : {}, { right: Math.ceil(widest) + 8 });
    },
    afterDatasetsDraw(chart) {
      const { ctx } = chart;
      const horizontal = chart.options.indexAxis === "y";
      chart.data.datasets.forEach((ds, di) => {
        const cfg = ds.valueLabel;
        const meta = chart.getDatasetMeta(di);
        if (!cfg || meta.hidden) return;
        const narrow = chart.width < 520;
        ctx.save();
        meta.data.forEach((el, i) => {
          const v = ds.data[i];
          if (v == null) return;
          const raw = Array.isArray(v) ? v[1] : v;
          const strong = cfg.strong ? cfg.strong(i) : false;
          ctx.font = `${strong ? 700 : 500} ${narrow ? 10.5 : 11.5}px ${api.fontFamily}`;
          ctx.fillStyle = strong ? api.C.strong : api.C.text;
          const text = cfg.format(raw, i, narrow);
          if (horizontal) {
            const neg = raw < 0;
            ctx.textAlign = neg ? "right" : "left";
            ctx.textBaseline = "middle";
            const offset = (cfg.offset || 6) * (neg ? -1 : 1);
            ctx.fillText(text, el.x + offset, el.y);
          } else {
            ctx.textAlign = "center";
            ctx.textBaseline = "bottom";
            ctx.fillText(text, el.x, el.y - 5);
          }
        });
        ctx.restore();
      });
    },
  };

  /** Q3 slope chart: city names beside the first and last points of each line. */
  const slopeLabels = {
    id: "slopeLabels",
    afterDatasetsDraw(chart) {
      const { ctx } = chart;
      const narrow = chart.width < 520;
      ctx.save();
      chart.data.datasets.forEach((ds, di) => {
        const meta = chart.getDatasetMeta(di);
        const [a, b] = meta.data;
        if (!a || !b) return;
        const changed = ds.changed;
        ctx.font = `${changed ? 700 : 500} ${narrow ? 10 : 11.5}px ${api.fontFamily}`;
        ctx.fillStyle = changed ? api.C.strong : api.C.text;
        ctx.textBaseline = "middle";
        ctx.textAlign = "right";
        // On phones the left side shows only the rank; the city is named on the right
        ctx.fillText(narrow ? String(ds.data[0]) : `${ds.label}  ${ds.data[0]}`, a.x - 10, a.y);
        ctx.textAlign = "left";
        const suffix = ds.change > 0 ? `  ▲${ds.change}` : ds.change < 0 ? `  ▼${-ds.change}` : "";
        ctx.fillText(`${ds.data[1]}  ${ds.label}${suffix}`, b.x + 10, b.y);
      });
      ctx.restore();
    },
  };

  /** Q2 dumbbell chart: gap percentage at the right end of each row. */
  const gapLabels = {
    id: "gapLabels",
    afterDatasetsDraw(chart) {
      const ds = chart.data.datasets[0];
      if (!ds.gapLabel) return;
      const { ctx } = chart;
      const narrow = chart.width < 520;
      const x = chart.scales.x, y = chart.scales.y;
      ctx.save();
      ds.gapLabel.rows.forEach((row, i) => {
        const strong = ds.gapLabel.strong(i);
        ctx.font = `${strong ? 700 : 500} ${narrow ? 10.5 : 11.5}px ${api.fontFamily}`;
        ctx.fillStyle = strong ? api.C.strong : api.C.text;
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText(signedPct(row.gap * 100), x.getPixelForValue(Math.max(row.mean, row.median)) + 12, y.getPixelForValue(i));
      });
      ctx.restore();
    },
  };

  // ---------------------------------------------------------------- layout
  function cardHtml(o) {
    return `
      <article class="card q-card" id="${o.id}" aria-labelledby="${o.id}-title">
        <div class="q-layout">
          <div class="q-text">
            <div class="q-meta"><span class="q-badge">${o.badge}</span><span class="q-scope">${o.scope}</span></div>
            <h3 class="q-title" id="${o.id}-title">${o.title}</h3>
            <p class="q-question">${o.question}</p>
            <div class="q-answer" id="${o.id}-answer" aria-live="off"></div>
            <p class="q-note" id="${o.id}-note"></p>
          </div>
          <figure class="q-figure">
            <figcaption class="q-figcaption">
              <span class="q-chart-title">${o.chartTitle}</span>
              <span class="q-chart-sub">${o.chartSub}</span>
            </figcaption>
            <div class="q-key" id="${o.id}-key"></div>
            <div class="chart-box ${o.boxClass || ""}"><canvas id="${o.id}-chart" role="img" aria-label="${o.chartTitle}"></canvas></div>
          </figure>
        </div>
        <details class="q-details">
          <summary>${o.tableLabel}</summary>
          <div class="q-table-wrap"><table class="data-table q-table" id="${o.id}-table"></table></div>
        </details>
      </article>`;
  }

  function keyHtml(items) {
    return items.map(([cls, label]) => `<span class="q-key-item"><span class="q-key-swatch ${cls}"></span>${label}</span>`).join("");
  }

  function tableHtml(head, rows, highlightFn) {
    const th = head.map((h, i) => `<th scope="col" class="${i === 0 ? "text" : ""}">${h}</th>`).join("");
    const body = rows.map((cells, r) => {
      const hl = highlightFn ? highlightFn(r) : "";
      return `<tr class="${hl}">${cells.map((c, i) => (i === 0 ? `<th scope="row" class="text">${c}</th>` : `<td>${c}</td>`)).join("")}</tr>`;
    }).join("");
    return `<thead><tr>${th}</tr></thead><tbody>${body}</tbody>`;
  }

  const set = (id, html) => { document.getElementById(id).innerHTML = html; };

  /** Bar colors: answer A, answer B or the standard series color. */
  const colorFor = (isA, isB) => (isA ? api.C.orange : isB ? api.C.answerB : api.C.navy);

  // Common chart options
  const baseHorizontal = (xTitle, xTicks) => ({
    indexAxis: "y",
    layout: { padding: { right: 8 } },
    plugins: { legend: { display: false } },
    scales: {
      x: { beginAtZero: true, title: { display: true, text: xTitle }, ticks: { callback: xTicks } },
      y: { grid: { display: false }, ticks: { autoSkip: false, font: { weight: "500" } } },
    },
  });

  // ---------------------------------------------------------------- Q1
  function renderQ1(rows) {
    const r = Calc.q1(rows);
    const win = new Set(r.winners.map((w) => w.name));
    const top = r.winners;
    const next = r.cities.filter((c) => !win.has(c.name)).slice(0, 2);
    const lead = top.length === 1
      ? `${nameA(top[0].name)} has the highest median sale price, ${num(money(top[0].median))}, across ${api.fmtInt(top[0].n)} sales.`
      : `${listText(top.map((t) => nameA(t.name)))} tie for the highest median sale price, ${num(money(top[0].median))}.`;
    set("q1-answer", `<p>${lead}</p><p>${listText(next.map((c) => `${esc(c.name)} (${money(c.median)})`))} follow. The lowest is ${esc(r.cities[r.cities.length - 1].name)}, at ${money(r.cities[r.cities.length - 1].median)}.</p>`);
    set("q1-note", `Median of ${api.fmtInt(rows.filter((x) => x.in_scope).length)} sales priced from $10,000 to $5,000,000. City means city and state together.`);
    set("q1-key", keyHtml([["sw-a", "Highest median"], ["sw-base", "Other cities"]]));
    set("q1-table", tableHtml(["City", "Median sale price", "Sales"],
      r.cities.map((c) => [esc(c.name), money(c.median), api.fmtInt(c.n)]), (i) => (win.has(r.cities[i].name) ? "hl-a" : "")));

    const colors = () => r.cities.map((c) => colorFor(win.has(c.name), false));
    api.charts.q1 = new Chart(document.getElementById("q1-chart"), {
      type: "bar",
      data: { labels: r.cities.map((c) => c.name), datasets: [{
        data: r.cities.map((c) => c.median), backgroundColor: colors(), borderRadius: 4, barPercentage: 0.78,
        valueLabel: { format: (v, i, narrow) => (narrow ? api.fmtMoneyShort(v) : money(v)), strong: (i) => win.has(r.cities[i].name) },
      }] },
      options: Object.assign(baseHorizontal("Median sale price", api.fmtMoneyShort), {
        plugins: { legend: { display: false }, tooltip: { callbacks: {
          title: (it) => it[0].label,
          label: (c) => [` Median sale price: ${money(c.raw)}`, ` Sales: ${api.fmtInt(r.cities[c.dataIndex].n)}`],
        } } },
      }),
      plugins: [valueLabels],
    });
    api.themeHooks.push(() => { api.charts.q1.data.datasets[0].backgroundColor = colors(); });
  }

  // ---------------------------------------------------------------- Q2
  function renderQ2(rows) {
    const r = Calc.q2(rows);
    const win = new Set(r.winners.map((w) => w.name));
    const w = r.winners[0];
    const overallMax = Math.max(...rows.filter((x) => x.sale_price != null).map((x) => x.sale_price));
    // Effect of removing the city's single highest sale: recompute BOTH the mean and the median
    // from the remaining sales (the median can move too when one value is removed).
    const prices = rows.filter((x) => x.city === w.name && x.sale_price != null).map((x) => x.sale_price).sort((a, b) => a - b);
    const rest = prices.slice(0, -1);
    const meanWithoutMax = Calc.mean(rest);
    const medianWithoutMax = Calc.median(rest);
    const gapWithoutMax = (meanWithoutMax - medianWithoutMax) / medianWithoutMax;
    const runnerUp = r.cities.find((c) => !win.has(c.name));
    const lead = r.winners.length === 1
      ? `${nameA(w.name)} has the largest gap: its mean sale price of ${num(money(w.mean))} is ${num(pct1(w.gap * 100))} above its median of ${num(money(w.median))}.`
      : `${listText(r.winners.map((x) => nameA(x.name)))} tie for the largest gap, ${num(pct1(w.gap * 100))}.`;
    const highest = w.max === overallMax ? ", the highest price in the dataset," : "";
    const rank = gapWithoutMax < runnerUp.gap
      ? ` That would place it below ${esc(runnerUp.name)} (${pct1(runnerUp.gap * 100)}).`
      : "";
    const why = `<p><strong>Why:</strong> one recorded sale of ${money(w.max)}${highest} pulls the mean upward, while a median barely responds to a single extreme value. Recalculated without that sale, ${esc(w.name)}'s median ${medianWithoutMax === w.median ? `stays at ${money(medianWithoutMax)}` : `would be ${money(medianWithoutMax)}`} and its mean would be ${money(meanWithoutMax)}, ${pct1(gapWithoutMax * 100)} above the median.${rank} The remaining gap reflects a smaller group of high-priced sales above the typical home.</p>`;
    set("q2-answer", `<p>${lead}</p>${why}`);
    set("q2-note", `All ${api.fmtInt(rows.filter((x) => x.sale_price != null).length)} rows, with no price range applied. Gap = (mean − median) ÷ median.`);
    set("q2-key", keyHtml([["sw-mean", "Mean"], ["sw-median", "Median"], ["sw-a", "Largest gap"]]));
    set("q2-table", tableHtml(["City", "Mean", "Median", "Gap"],
      r.cities.map((c) => [esc(c.name), money(c.mean), money(c.median), signedPct(c.gap * 100)]), (i) => (win.has(r.cities[i].name) ? "hl-a" : "")));

    const meanColors = () => r.cities.map((c) => (win.has(c.name) ? api.C.orange : api.C.navy));
    api.charts.q2 = new Chart(document.getElementById("q2-chart"), {
      type: "bar",
      data: {
        labels: r.cities.map((c) => c.name),
        datasets: [
          { type: "bar", label: "Gap", data: r.cities.map((c) => [c.median, c.mean]), backgroundColor: api.C.navyLight,
            barThickness: 3, borderSkipped: false, order: 3, indexAxis: "y",
            gapLabel: { rows: r.cities, strong: (i) => win.has(r.cities[i].name) } },
          { type: "line", label: "Median", data: r.cities.map((c) => c.median), showLine: false, indexAxis: "y", order: 2,
            pointRadius: 6, pointHoverRadius: 8, pointBackgroundColor: api.C.surface, pointBorderColor: api.C.navy, pointBorderWidth: 2 },
          { type: "line", label: "Mean", data: r.cities.map((c) => c.mean), showLine: false, indexAxis: "y", order: 1,
            pointRadius: 6, pointHoverRadius: 8, pointBackgroundColor: meanColors(), pointBorderColor: meanColors(), pointBorderWidth: 2 },
        ],
      },
      options: {
        indexAxis: "y",
        layout: { padding: { right: 8 } },
        interaction: { mode: "index", intersect: false, axis: "y" },
        plugins: { legend: { display: false }, tooltip: { filter: (it) => it.datasetIndex === 0, callbacks: {
          title: (it) => it[0].label,
          label: (c) => { const d = r.cities[c.dataIndex]; return [` Mean: ${money(d.mean)}`, ` Median: ${money(d.median)}`, ` Gap: ${signedPct(d.gap * 100)}`, ` Sales: ${api.fmtInt(d.n)}`]; },
        } } },
        scales: {
          x: { grace: "12%", title: { display: true, text: "Sale price (all rows)" }, ticks: { callback: api.fmtMoneyShort } },
          y: { grid: { display: false }, ticks: { autoSkip: false, font: { weight: "500" } } },
        },
      },
      plugins: [gapLabels],
    });
    api.themeHooks.push(() => {
      const [bar, med, mean] = api.charts.q2.data.datasets;
      bar.backgroundColor = api.C.navyLight;
      med.pointBackgroundColor = api.C.surface; med.pointBorderColor = api.C.navy;
      mean.pointBackgroundColor = meanColors(); mean.pointBorderColor = meanColors();
    });
  }

  // ---------------------------------------------------------------- Q3
  function renderQ3(rows) {
    const r = Calc.q3(rows);
    const n = r.cities.length;
    const changed = r.changed;
    const describe = (c) => `${nameA(c.name)} ${c.change < 0 ? "falls" : "rises"} ${word(Math.abs(c.change))} ${Math.abs(c.change) === 1 ? "place" : "places"}, from ${ordinal(c.rankAll)} to ${ordinal(c.rankScoped)}`;
    const lead = changed.length
      ? `${cap(word(changed.length))} ${changed.length === 1 ? "city changes" : "cities change"} rank when the $10,000–$5,000,000 range is applied: ${listText(changed.map(describe), "; ")}. The other ${word(n - changed.length)} cities keep their rank.`
      : "No city changes rank when the price range is applied.";
    const mover = [...changed].sort((a, b) => Math.abs(b.change) - Math.abs(a.change))[0];
    const why = mover
      ? `<p>${esc(mover.name)}'s mean falls from ${money(mover.meanAll)} to ${money(mover.meanScoped)} once ${api.fmtInt(mover.nAll - mover.nScoped)} ${mover.nAll - mover.nScoped === 1 ? "sale falls" : "sales fall"} outside the range, which moves the neighboring cities past it.</p>`
      : "";
    set("q3-answer", `<p>${lead}</p>${why}`);
    set("q3-note", "Rank 1 is the highest mean sale price. The first ranking uses all rows; the second uses only sales from $10,000 to $5,000,000, inclusive.");
    set("q3-key", keyHtml([["sw-a", "Changes rank"], ["sw-base-line", "Same rank"]]));
    const changeText = (c) => (c.change > 0 ? `▲ ${c.change}` : c.change < 0 ? `▼ ${-c.change}` : "—");
    set("q3-table", tableHtml(["City", "Rank, all rows", "Rank, $10K–$5M", "Change", "Mean, all rows", "Mean, $10K–$5M"],
      r.cities.map((c) => [esc(c.name), c.rankAll, c.rankScoped, changeText(c), money(c.meanAll), money(c.meanScoped)]),
      (i) => (r.cities[i].change !== 0 ? "hl-a" : "")));

    // Draw unchanged cities first so highlighted lines sit on top
    const ordered = [...r.cities].sort((a, b) => (a.change !== 0) - (b.change !== 0));
    const lineColor = (c) => (c.change !== 0 ? api.C.orange : api.C.navyLight);
    api.charts.q3 = new Chart(document.getElementById("q3-chart"), {
      type: "line",
      data: {
        labels: ["All rows", "$10K–$5M"],
        datasets: ordered.map((c) => ({
          label: c.name, data: [c.rankAll, c.rankScoped], changed: c.change !== 0, change: c.change, city: c,
          borderColor: lineColor(c), backgroundColor: lineColor(c), borderWidth: c.change !== 0 ? 3 : 1.5,
          pointRadius: c.change !== 0 ? 5 : 3.5, pointHoverRadius: 7, tension: 0,
        })),
      },
      options: {
        layout: { padding: { left: 0, right: 0 } },
        interaction: { mode: "nearest", intersect: true },
        plugins: { legend: { display: false }, tooltip: { callbacks: {
          title: (it) => it[0].dataset.label,
          label: (c) => { const d = c.dataset.city; return [` Rank, all rows: ${d.rankAll} (mean ${money(d.meanAll)})`, ` Rank, $10K–$5M: ${d.rankScoped} (mean ${money(d.meanScoped)})`]; },
        } } },
        scales: {
          x: { offset: false, grid: { display: false }, ticks: { font: { weight: "600" } } },
          y: { reverse: true, min: 0.5, max: n + 0.5, display: false },
        },
      },
      plugins: [slopeLabels, {
        // Leave room on both sides for the city labels
        id: "slopePadding",
        beforeLayout(chart) {
          const narrow = chart.width < 520;
          chart.options.layout.padding = { left: narrow ? 30 : 170, right: narrow ? 150 : 190, top: 6, bottom: 0 };
        },
      }],
    });
    api.themeHooks.push(() => {
      api.charts.q3.data.datasets.forEach((ds) => { const col = lineColor(ds.city); ds.borderColor = col; ds.backgroundColor = col; });
    });
  }

  // ---------------------------------------------------------------- Q4
  function renderQ4(rows) {
    const r = Calc.q4(rows);
    const inc = new Set(r.largestIncrease.map((d) => d.name));
    const dec = new Set(r.decreases.map((d) => d.name));
    const top = r.largestIncrease;
    const lead = top.length === 1
      ? `${nameA(top[0].name)} had the largest increase in median sale price, ${num(signedPct(top[0].pctChange))}, from ${money(top[0].medianFrom)} in 2024 to ${money(top[0].medianTo)} in 2025.`
      : `${listText(top.map((t) => nameA(t.name)))} tie for the largest increase, ${num(signedPct(top[0].pctChange))}.`;
    const decText = r.decreases.length
      ? `${cap(word(r.decreases.length))} campus ${r.decreases.length === 1 ? "area" : "areas"} had a decrease: ${listText([...r.decreases].sort((a, b) => a.pctChange - b.pctChange).map((d) => `${nameB(d.name)} (${num(signedPct(d.pctChange))})`))}. The other ${word(r.areas.length - r.decreases.length)} rose.`
      : "No campus area had a decrease.";
    set("q4-answer", `<p>${lead}</p><p>${decText}</p>`);
    set("q4-note", "Median of sales priced from $10,000 to $5,000,000, by year of the sale date. Change = (2025 median − 2024 median) ÷ 2024 median.");
    set("q4-key", keyHtml([["sw-a", "Largest increase"], ["sw-b", "Decrease"], ["sw-base", "Other increases"]]));
    set("q4-table", tableHtml(["Campus area", "2024 median", "2025 median", "Change"],
      r.areas.map((a) => [esc(a.name), money(a.medianFrom), money(a.medianTo), signedPct(a.pctChange)]),
      (i) => (inc.has(r.areas[i].name) ? "hl-a" : dec.has(r.areas[i].name) ? "hl-b" : "")));

    const colors = () => r.areas.map((a) => colorFor(inc.has(a.name), dec.has(a.name)));
    api.charts.q4 = new Chart(document.getElementById("q4-chart"), {
      type: "bar",
      data: { labels: r.areas.map((a) => areaLabel(a.name)), datasets: [{
        data: r.areas.map((a) => a.pctChange), backgroundColor: colors(), borderRadius: 4, barPercentage: 0.78,
        valueLabel: { format: (v) => signedPct(v), strong: (i) => inc.has(r.areas[i].name) || dec.has(r.areas[i].name) },
      }] },
      options: {
        indexAxis: "y",
        plugins: { legend: { display: false }, tooltip: { callbacks: {
          title: (it) => r.areas[it[0].dataIndex].name,
          label: (c) => { const a = r.areas[c.dataIndex]; return [` Change: ${signedPct(a.pctChange)}`, ` 2024 median: ${money(a.medianFrom)} (${api.fmtInt(a.nFrom)} sales)`, ` 2025 median: ${money(a.medianTo)} (${api.fmtInt(a.nTo)} sales)`]; },
        } } },
        scales: {
          x: { grace: "22%", title: { display: true, text: "Change in median price (%)" }, ticks: { callback: (v) => (v > 0 ? "+" : "") + v + "%" },
            grid: { color: (ctx) => (ctx.tick && ctx.tick.value === 0 ? api.C.text : api.C.grid) } },
          y: { grid: { display: false }, ticks: { autoSkip: false, font: { weight: "500" } } },
        },
      },
      plugins: [valueLabels],
    });
    api.themeHooks.push(() => { api.charts.q4.data.datasets[0].backgroundColor = colors(); });
  }

  // ---------------------------------------------------------------- Q5
  function renderQ5(rows) {
    const r = Calc.q5(rows);
    const slow = new Set(r.slowest.map((d) => d.name));
    const fast = new Set(r.fastest.map((d) => d.name));
    const s = r.slowest, f = r.fastest;
    const slowText = s.length === 1
      ? `${nameA(s[0].name)} is the slowest market, with a median of ${num(days(s[0].medianDom))} from listing to contract.`
      : `${listText(s.map((x) => nameA(x.name)))} tie as the slowest markets, at ${num(days(s[0].medianDom))}.`;
    const fastText = f.length === 1
      ? `${nameB(f[0].name)} is the fastest, at ${num(days(f[0].medianDom))}.`
      : `${cap(word(f.length))} campus areas tie for fastest at ${num(days(f[0].medianDom))}: ${listText(f.map((x) => nameB(x.name)))}.`;
    const used = r.areas.reduce((t, a) => t + a.n, 0), scope = r.areas.reduce((t, a) => t + a.nScope, 0);
    set("q5-answer", `<p>${slowText}</p><p>${fastText}</p>`);
    set("q5-note", `Days on market = contract date − list date. Based on the ${api.fmtInt(used)} of ${api.fmtInt(scope)} sales from $10,000 to $5,000,000 that have both dates; a missing date is excluded, never counted as zero.`);
    set("q5-key", keyHtml([["sw-a", "Slowest"], ["sw-b", "Fastest"], ["sw-base", "Other areas"]]));
    set("q5-table", tableHtml(["Campus area", "Median days on market", "Sales used"],
      r.areas.map((a) => [esc(a.name), days(a.medianDom), api.fmtInt(a.n)]),
      (i) => (slow.has(r.areas[i].name) ? "hl-a" : fast.has(r.areas[i].name) ? "hl-b" : "")));

    const colors = () => r.areas.map((a) => colorFor(slow.has(a.name), fast.has(a.name)));
    api.charts.q5 = new Chart(document.getElementById("q5-chart"), {
      type: "bar",
      data: {
        labels: r.areas.map((a) => areaLabel(a.name)),
        datasets: [
          { type: "bar", data: r.areas.map((a) => a.medianDom), backgroundColor: api.C.navyLight, barThickness: 3, order: 2, indexAxis: "y" },
          { type: "line", data: r.areas.map((a) => a.medianDom), showLine: false, indexAxis: "y", order: 1,
            pointRadius: 7, pointHoverRadius: 9, pointBackgroundColor: colors(), pointBorderColor: colors(),
            valueLabel: { format: (v) => days(v), offset: 12, strong: (i) => slow.has(r.areas[i].name) || fast.has(r.areas[i].name) } },
        ],
      },
      options: {
        indexAxis: "y",
        interaction: { mode: "index", intersect: false, axis: "y" },
        plugins: { legend: { display: false }, tooltip: { filter: (it) => it.datasetIndex === 1, callbacks: {
          title: (it) => r.areas[it[0].dataIndex].name,
          label: (c) => { const a = r.areas[c.dataIndex]; return [` Median: ${days(a.medianDom)}`, ` Sales with both dates: ${api.fmtInt(a.n)} of ${api.fmtInt(a.nScope)}`]; },
        } } },
        scales: {
          x: { beginAtZero: true, title: { display: true, text: "Median days on market" }, ticks: { callback: (v) => v } },
          y: { grid: { display: false }, ticks: { autoSkip: false, font: { weight: "500" } } },
        },
      },
      plugins: [valueLabels],
    });
    api.themeHooks.push(() => {
      const [stick, dot] = api.charts.q5.data.datasets;
      stick.backgroundColor = api.C.navyLight; dot.pointBackgroundColor = colors(); dot.pointBorderColor = colors();
    });
  }

  // ---------------------------------------------------------------- Q6
  // Column-chart labels: long campus names split over two lines
  const twoLine = (label) => {
    if (label === "UW–Madison") return ["UW–", "Madison"];
    if (label.includes("–")) { const [a, b] = label.split("–"); return [a + "–", b]; }
    if (label.includes(" (")) { const i = label.indexOf(" ("); return [label.slice(0, i), label.slice(i + 1)]; }
    if (label.startsWith("UNC ")) return ["UNC", label.slice(4)];
    if (label.startsWith("UC ")) return ["UC", label.slice(3)];
    if (label.startsWith("Penn ")) return ["Penn", label.slice(5)];
    return label;
  };
  function renderQ6(rows) {
    const r = Calc.q6(rows);
    const hi = new Set(r.highest.map((d) => d.name));
    const lo = new Set(r.lowest.map((d) => d.name));
    const pct2 = (v) => v.toFixed(2) + "%";
    const hiText = r.highest.length === 1
      ? `${nameA(r.highest[0].name)} has the highest tax burden: total annual property tax equals ${num(pct2(r.highest[0].taxPct))} of total sale price.`
      : `${listText(r.highest.map((x) => nameA(x.name)))} tie for the highest tax burden, ${num(pct2(r.highest[0].taxPct))}.`;
    const loText = r.lowest.length === 1
      ? `${nameB(r.lowest[0].name)} has the lowest, at ${num(pct2(r.lowest[0].taxPct))}.`
      : `${listText(r.lowest.map((x) => nameB(x.name)))} tie for the lowest, at ${num(pct2(r.lowest[0].taxPct))}.`;
    set("q6-answer", `<p>${hiText}</p><p>${loText}</p>`);
    set("q6-note", `Sum of annual tax ÷ sum of sale price for each campus area. Uses ${api.fmtInt(r.rowsUsed)} sales from $10,000 to $5,000,000 with a reported tax greater than $0 and less than 10% of the sale price; ${api.fmtInt(r.rowsExcluded)} sales with a missing, zero or implausibly high tax are excluded.`);
    set("q6-key", keyHtml([["sw-a", "Highest burden"], ["sw-b", "Lowest burden"], ["sw-base", "Other areas"]]));
    set("q6-table", tableHtml(["Campus area", "Tax as % of sale price", "Total tax", "Total sale price", "Sales used"],
      r.areas.map((a) => [esc(a.name), pct2(a.taxPct), money(a.taxSum), money(a.priceSum), api.fmtInt(a.n)]),
      (i) => (hi.has(r.areas[i].name) ? "hl-a" : lo.has(r.areas[i].name) ? "hl-b" : "")));

    const colors = () => r.areas.map((a) => colorFor(hi.has(a.name), lo.has(a.name)));
    const phone = window.matchMedia("(max-width: 600px)");
    const tooltip = { callbacks: {
      title: (it) => r.areas[it[0].dataIndex].name,
      label: (c) => { const a = r.areas[c.dataIndex]; return [` Tax as % of sale price: ${pct2(a.taxPct)}`, ` Total tax: ${money(a.taxSum)}`, ` Total sale price: ${money(a.priceSum)}`, ` Sales used: ${api.fmtInt(a.n)}`]; },
    } };
    const valueAxis = { beginAtZero: true, grace: "16%", title: { display: true, text: "Annual tax as % of sale price" }, ticks: { callback: (v) => v.toFixed(1) + "%" } };
    // Columns on wider screens; horizontal bars on phones, where 11 columns would be too narrow to label
    const build = () => {
      if (api.charts.q6) api.charts.q6.destroy();
      const horizontal = phone.matches;
      api.charts.q6 = new Chart(document.getElementById("q6-chart"), {
        type: "bar",
        data: { labels: r.areas.map((a) => areaLabel(a.name)), datasets: [{
          data: r.areas.map((a) => a.taxPct), backgroundColor: colors(), borderRadius: 4, barPercentage: horizontal ? 0.78 : 0.72,
          valueLabel: { format: (v) => pct2(v), strong: (i) => hi.has(r.areas[i].name) || lo.has(r.areas[i].name) },
        }] },
        options: horizontal ? {
          indexAxis: "y",
          plugins: { legend: { display: false }, tooltip },
          scales: { x: valueAxis, y: { grid: { display: false }, ticks: { autoSkip: false, font: { weight: "500" } } } },
        } : {
          plugins: { legend: { display: false }, tooltip },
          scales: {
            x: { grid: { display: false }, ticks: { autoSkip: false, maxRotation: 0, font: { weight: "500" },
              callback: (value, i) => twoLine(areaLabel(r.areas[i].name)) } },
            y: valueAxis,
          },
        },
        plugins: [valueLabels],
      });
    };
    build();
    if (phone.addEventListener) phone.addEventListener("change", build);
    api.themeHooks.push(() => { api.charts.q6.data.datasets[0].backgroundColor = colors(); });
  }

  // ---------------------------------------------------------------- init
  const CARDS = [
    { id: "q1", badge: "Q1", scope: "Sales $10K–$5M", title: "Highest median sale price by city",
      question: "Which city has the highest median sale price, and what is the median in every city?",
      chartTitle: "Median sale price by city", chartSub: "All 18 cities, highest to lowest", boxClass: "q-box-18", tableLabel: "All 18 cities: median sale price and number of sales" },
    { id: "q2", badge: "Q2", scope: "All rows", title: "Where the mean sits furthest above the median",
      question: "Using all rows, which city's mean sale price is furthest above its median, as a percentage of the median?",
      chartTitle: "Mean and median sale price by city", chartSub: "Ordered by gap; the label shows (mean − median) ÷ median", boxClass: "q-box-18", tableLabel: "All 18 cities: mean, median and gap" },
    { id: "q3", badge: "Q3", scope: "All rows vs. $10K–$5M", title: "How the price range changes city rankings",
      question: "Ranking cities by mean sale price, once with all rows and once with sales from $10,000 to $5,000,000, which cities change rank, and by how many places?",
      chartTitle: "Rank by mean sale price (1 = highest)", chartSub: "Left: all rows. Right: sales $10K–$5M. Numbers are ranks; ▲ ▼ show places gained or lost", boxClass: "q-box-18", tableLabel: "All 18 cities: both rankings and means" },
    { id: "q4", badge: "Q4", scope: "Sales $10K–$5M", title: "Change in median sale price, 2024 to 2025",
      question: "For each campus area, what was the percentage change in median sale price from 2024 to 2025?",
      chartTitle: "Change in median sale price by campus area", chartSub: "2025 compared with 2024", boxClass: "q-box-11", tableLabel: "All 11 campus areas: 2024 and 2025 medians" },
    { id: "q5", badge: "Q5", scope: "Sales $10K–$5M with both dates", title: "Median days on market by campus area",
      question: "Which campus area is the slowest (highest median days on market), and which is the fastest?",
      chartTitle: "Median days on market by campus area", chartSub: "Listing date to contract date", boxClass: "q-box-11", tableLabel: "All 11 campus areas: median days and sales used" },
    { id: "q6", badge: "Q6", scope: "Sales $10K–$5M with valid tax", title: "Property tax burden by campus area",
      question: "For each campus area, what is total annual property tax as a percent of total sale price?",
      chartTitle: "Annual property tax as a share of sale price", chartSub: "Total tax ÷ total sale price, by campus area", boxClass: "q-box-col", tableLabel: "All 11 campus areas: tax totals and sales used" },
  ];

  /** Build the Q1–Q6 section from the full set of rows. Called once by js/app.js after the data loads. */
  function init(rows, sharedApi) {
    api = sharedApi;
    document.getElementById("bench-list").innerHTML = CARDS.map(cardHtml).join("");
    renderQ1(rows); renderQ2(rows); renderQ3(rows); renderQ4(rows); renderQ5(rows); renderQ6(rows);
  }

  // valueLabels is shared with the interactive questions (js/interactive.js)
  window.Benchmarks = { init, valueLabels, setApi: (a) => { api = api || a; } };
})();
