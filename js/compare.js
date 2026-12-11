/* Campus Housing Explorer: side-by-side comparison of two cities or two campus areas.
 *
 * Uses sales in the $10,000–$5,000,000 analysis range that match the page filters, except the
 * campus-area/city filter (the two markets chosen here take its place). Medians throughout;
 * days on market only from sales with both dates; price per square foot only where living area > 0.
 * The choice of markets is saved in the shareable link (cmp, a, b).
 */
(function () {
  "use strict";

  let api, rows;
  const st = { type: "u", a: null, b: null };
  const DEFAULTS = { u: ["University of Illinois Urbana-Champaign", "Purdue University"], c: ["Champaign, IL", "Urbana, IL"] };
  const $ = (id) => document.getElementById(id);
  const esc = (s) => api.escapeHtml(s);

  const METRICS = [
    { key: "sales", label: "Number of sales", fmt: (v) => api.fmtInt(v), diff: "pct" },
    { key: "medianPrice", label: "Median sale price", fmt: (v) => api.fmtMoney(v), diff: "pct" },
    { key: "medianPpsf", label: "Median price per sq ft", fmt: (v) => api.fmtMoney(v), diff: "pct", note: (d) => `${api.fmtInt(d.ppsfN)} sales with living area` },
    { key: "medianDom", label: "Median days on market", fmt: (v) => api.fmtDays(v), diff: "days", note: (d) => `${api.fmtInt(d.domN)} sales with both dates` },
    { key: "medianSqft", label: "Median living area", fmt: (v) => api.fmtInt(v) + " sq ft", diff: "pct" },
    { key: "medianMiles", label: "Median miles to campus", fmt: (v) => v.toFixed(1) + " mi", diff: "miles" },
  ];

  const names = (type) => type === "u"
    ? Array.from(new Set(rows.map((r) => r.university))).sort()
    : Array.from(new Set(rows.map((r) => r.area_city))).sort();
  const field = () => (st.type === "u" ? "university" : "area_city");

  function fillSelects() {
    const opts = names(st.type).map((n) => `<option value="${esc(n)}">${esc(n)}</option>`).join("");
    $("cmp-a").innerHTML = opts; $("cmp-b").innerHTML = opts;
    $("cmp-a").value = st.a; $("cmp-b").value = st.b;
    $$("#cmp-type button").forEach((b) => { const on = String(b.dataset.type === st.type); b.setAttribute("aria-selected", on); b.setAttribute("aria-pressed", on); });
    $("cmp-a-label").textContent = st.type === "u" ? "Campus area A" : "City A";
    $("cmp-b-label").textContent = st.type === "u" ? "Campus area B" : "City B";
  }
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  function diffText(m, a, b) {
    if (a == null || b == null) return "";
    if (m.diff === "pct") {
      if (a === 0) return "";
      const p = ((b - a) / a) * 100;
      if (Math.abs(p) < 0.05) return "Same";
      return `B is ${Math.abs(p).toFixed(1)}% ${p > 0 ? "higher" : "lower"}`;
    }
    const d = b - a;
    if (m.diff === "days") return Math.abs(d) < 0.05 ? "Same" : `B is ${Math.abs(d).toFixed(1)} ${Math.abs(d) === 1 ? "day" : "days"} ${d > 0 ? "slower" : "faster"}`;
    return Math.abs(d) < 0.05 ? "Same" : `B is ${Math.abs(d).toFixed(1)} mi ${d > 0 ? "farther" : "closer"}`;
  }

  function render() {
    const f = field();
    const base = rows.filter((r) => r.valid && Filters.test(r, { ignore: ["area"] }));
    const A = api.summarize(base.filter((r) => r[f] === st.a));
    const B = api.summarize(base.filter((r) => r[f] === st.b));
    const same = st.a === st.b;

    const act = Filters.active().filter((x) => x.key !== "area");
    $("cmp-filters").innerHTML = act.length
      ? `<span class="ex-filter-label">Page filters applied:</span> ${act.map((x) => `<span class="chip chip-static">${esc(x.label)}</span>`).join("")} <a href="#filters" class="ex-edit">Edit filters</a>`
      : `<span class="ex-filter-label">All sales from $10,000 to $5,000,000.</span> <span>Other page filters, when set, apply here too.</span>`;

    const msgs = [];
    if (same) msgs.push("Choose two different markets to compare.");
    if (Filters.errors().length) msgs.push(Filters.errors().join(" "));
    else {
      if (!A.sales) msgs.push(`No sales in ${st.a} match the current filters.`);
      if (!B.sales && !same) msgs.push(`No sales in ${st.b} match the current filters.`);
    }
    $("cmp-msg").innerHTML = msgs.map((m) => `<p>${esc(m)}</p>`).join("");
    $("cmp-msg").hidden = !msgs.length;

    $("cmp-head-a").textContent = st.a;
    $("cmp-head-b").textContent = st.b;
    $("cmp-caption").textContent = `Comparison of ${st.a} (A) and ${st.b} (B) on six measures, with the difference of B from A.`;
    // A real table: one row per measure with a row header, and explicit roles so the phone card layout
    // keeps its meaning for screen readers. data-market repeats the column heading on phones.
    $("cmp-rows").innerHTML = METRICS.map((m) => {
      const a = A[m.key], b = B[m.key];
      const max = Math.max(a || 0, b || 0) || 1;
      const bar = (v, cls) => `<span class="cmp-track" aria-hidden="true"><span class="cmp-bar ${cls}" style="width:${v == null ? 0 : Math.max(2, (v / max) * 100)}%"></span></span>`;
      const cell = (v, d, cls, name) => `
        <td class="cmp-cell ${cls}" role="cell" data-market="${cls === "cmp-a" ? "A" : "B"}: ${esc(name)}">
          <span class="cmp-value">${v != null ? m.fmt(v) : "—"}</span>
          ${bar(v, cls === "cmp-a" ? "bar-a" : "bar-b")}
          ${m.note && d.sales ? `<span class="cmp-note">${m.note(d)}</span>` : ""}
        </td>`;
      return `
        <tr class="cmp-row" role="row">
          <th scope="row" class="cmp-metric" role="rowheader">${m.label}</th>
          ${cell(a, A, "cmp-a", st.a)}
          ${cell(b, B, "cmp-b", st.b)}
          <td class="cmp-diff" role="cell">${same ? "—" : diffText(m, a, b) || "—"}</td>
        </tr>`;
    }).join("");
  }

  function setPair(type, a, b) {
    const list = names(type);
    st.type = type;
    st.a = list.includes(a) ? a : DEFAULTS[type][0];
    st.b = list.includes(b) ? b : DEFAULTS[type][1];
    fillSelects();
    render();
  }

  function init(allRows, sharedApi) {
    api = sharedApi; rows = allRows;
    setPair("u", DEFAULTS.u[0], DEFAULTS.u[1]);
    $$("#cmp-type button").forEach((b) => b.addEventListener("click", () => {
      if (b.dataset.type === st.type) return;
      setPair(b.dataset.type, null, null); Filters.writeUrl();
    }));
    $("cmp-a").addEventListener("change", (e) => { st.a = e.target.value; render(); Filters.writeUrl(); });
    $("cmp-b").addEventListener("change", (e) => { st.b = e.target.value; render(); Filters.writeUrl(); });
    $("cmp-swap").addEventListener("click", () => { [st.a, st.b] = [st.b, st.a]; fillSelects(); render(); Filters.writeUrl(); });
    // Shareable link: cmp=cities|areas, a=..., b=... (only written when different from the default pair)
    let pending = {};
    const isDefault = () => st.type === "u" && st.a === DEFAULTS.u[0] && st.b === DEFAULTS.u[1];
    Filters.registerParam("cmp", { read: () => (isDefault() ? "" : st.type === "u" ? "areas" : "cities"), write: (v) => { pending.type = v === "cities" ? "c" : v === "areas" ? "u" : null; } });
    Filters.registerParam("a", { read: () => (isDefault() ? "" : st.a), write: (v) => { pending.a = v; } });
    Filters.registerParam("b", { read: () => (isDefault() ? "" : st.b), write: (v) => { pending.b = v; } });
    Filters.readExtraParams();
    if (pending.type) setPair(pending.type, pending.a, pending.b);
    Filters.subscribe(render);
    Filters.writeUrl();
  }

  window.Compare = { init };
})();
