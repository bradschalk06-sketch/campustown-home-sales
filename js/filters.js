/* Campus Housing Explorer: shared page filters and shareable links.
 *
 * One filter state for the whole page:
 *   area       campus area OR city ({ type: "u" | "c", value }) — later also set by the map (PR E)
 *   year       year of sale_date
 *   beds       EXACT bedroom count ("1"…"4") or "5+" (5 or more). Q7 (exact) and Q10 (minimum) keep
 *              their own bedroom inputs, so this page-level filter never stands in for either.
 *   priceMin/priceMax   sale price, inclusive. Statistics stay inside the $10,000–$5,000,000 analysis range.
 *   milesMin/milesMax   miles to campus, inclusive (draggable slider + number inputs, kept in sync)
 *   garage/basement/fireplace   "any" | "yes" | "no" | "unknown". A blank value in the data is
 *              "unknown"; it never counts as "no".
 *
 * API for the rest of the page (and Q7–Q10 in a later PR):
 *   Filters.init(rows)                       build the controls, read the page address, apply
 *   Filters.subscribe(fn)                    fn(state) runs after every change
 *   Filters.test(row, { ignore: [...] })     true if the row passes; ignore lists filters to skip
 *   Filters.errors()                         conflicts such as minimum above maximum (results are empty)
 *   Filters.registerParam(key, { read, write })   add a section's own setting to the shareable link
 *   Filters.set(patch)                       change filters from code (used by the map)
 *
 * Graded questions Q1–Q6 never call this module.
 */
(function () {
  "use strict";

  const FEATURES = [
    { key: "garage", field: "has_garage", label: "Garage" },
    { key: "basement", field: "has_basement", label: "Basement" },
    { key: "fireplace", field: "has_fireplace", label: "Fireplace" },
  ];
  const FEATURE_VALUES = ["any", "yes", "no", "unknown"];
  const BEDS = ["1", "2", "3", "4", "5+"];

  const blank = () => ({
    area: null, year: null, beds: "", priceMin: null, priceMax: null, milesMin: null, milesMax: null,
    garage: "any", basement: "any", fireplace: "any",
  });

  let state = blank();
  let domain = { milesMax: 15.5, years: [], universities: [], cities: [] };
  const listeners = [];
  const extraParams = []; // { key, read, write } registered by other sections
  let urlNotice = "";
  // The address as the page was opened. Sections register their own link settings after init(),
  // by which time the address has been rewritten, so they read from this copy.
  let initialParams = new URLSearchParams();

  // ---------------------------------------------------------------- helpers
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const money = (n) => "$" + Math.round(n).toLocaleString("en-US");
  const miles = (n) => (Math.round(n * 10) / 10).toFixed(1);
  const numOrNull = (v) => {
    if (v === "" || v == null) return null;
    const n = Number(String(v).replace(/[$,\s]/g, ""));
    return Number.isFinite(n) ? n : NaN;
  };
  const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

  // ---------------------------------------------------------------- the filter test
  function errors(st = state) {
    const out = [];
    if ([st.priceMin, st.priceMax].some((v) => Number.isNaN(v))) out.push("Sale price must be a number.");
    if ([st.milesMin, st.milesMax].some((v) => Number.isNaN(v))) out.push("Miles to campus must be a number.");
    if (st.priceMin != null && st.priceMax != null && st.priceMin > st.priceMax)
      out.push(`The minimum sale price (${money(st.priceMin)}) is higher than the maximum (${money(st.priceMax)}).`);
    if (st.milesMin != null && st.milesMax != null && st.milesMin > st.milesMax)
      out.push(`The minimum distance (${miles(st.milesMin)} mi) is greater than the maximum (${miles(st.milesMax)} mi).`);
    return out;
  }

  /** True if the row passes every active filter not listed in opts.ignore. Conflicting inputs match nothing. */
  function test(r, opts) {
    const ignore = new Set((opts && opts.ignore) || []);
    const st = state;
    if (errors(st).length) return false;
    if (!ignore.has("area") && st.area) {
      if (st.area.type === "u" ? r.university !== st.area.value : r.area_city !== st.area.value) return false;
    }
    if (!ignore.has("year") && st.year != null && r.year !== st.year) return false;
    if (!ignore.has("beds") && st.beds) {
      if (st.beds === "5+" ? !(r.beds >= 5) : r.beds !== Number(st.beds)) return false;
    }
    if (!ignore.has("price")) {
      if (st.priceMin != null && !(r.sale_price >= st.priceMin)) return false;
      if (st.priceMax != null && !(r.sale_price <= st.priceMax)) return false;
    }
    if (!ignore.has("miles")) {
      if (st.milesMin != null && !(r.miles_to_campus >= st.milesMin)) return false;
      if (st.milesMax != null && !(r.miles_to_campus <= st.milesMax)) return false;
    }
    if (!ignore.has("features")) {
      for (const f of FEATURES) {
        const want = st[f.key];
        if (want === "any") continue;
        const v = r[f.field];
        if (want === "yes" && v !== 1) return false;
        if (want === "no" && v !== 0) return false;
        if (want === "unknown" && v != null) return false; // blank in the data = not reported
      }
    }
    return true;
  }

  // ---------------------------------------------------------------- descriptions (chips, summaries)
  function active(st = state) {
    const out = [];
    if (st.area) out.push({ key: "area", label: st.area.type === "u" ? `Campus area: ${st.area.value}` : `City: ${st.area.value}` });
    if (st.year != null) out.push({ key: "year", label: `Year: ${st.year}` });
    if (st.beds) out.push({ key: "beds", label: st.beds === "5+" ? "Bedrooms: 5 or more" : `Bedrooms: exactly ${st.beds}` });
    if (st.priceMin != null || st.priceMax != null) {
      const lo = st.priceMin != null && !Number.isNaN(st.priceMin) ? money(st.priceMin) : "any";
      const hi = st.priceMax != null && !Number.isNaN(st.priceMax) ? money(st.priceMax) : "any";
      out.push({ key: "price", label: `Price: ${lo} to ${hi}` });
    }
    if (st.milesMin != null || st.milesMax != null) {
      const lo = st.milesMin != null && !Number.isNaN(st.milesMin) ? miles(st.milesMin) : "0.0";
      const hi = st.milesMax != null && !Number.isNaN(st.milesMax) ? miles(st.milesMax) : miles(domain.milesMax);
      out.push({ key: "miles", label: `Miles to campus: ${lo} to ${hi}` });
    }
    for (const f of FEATURES) if (st[f.key] !== "any") out.push({ key: f.key, label: `${f.label}: ${st[f.key]}` });
    return out;
  }

  // ---------------------------------------------------------------- page address (shareable links)
  function toParams(st = state) {
    const p = new URLSearchParams();
    if (st.area) p.set(st.area.type === "u" ? "campus" : "city", st.area.value);
    if (st.year != null) p.set("year", String(st.year));
    if (st.beds) p.set("beds", st.beds);
    if (st.priceMin != null && !Number.isNaN(st.priceMin)) p.set("price_min", String(st.priceMin));
    if (st.priceMax != null && !Number.isNaN(st.priceMax)) p.set("price_max", String(st.priceMax));
    if (st.milesMin != null && !Number.isNaN(st.milesMin)) p.set("miles_min", String(st.milesMin));
    if (st.milesMax != null && !Number.isNaN(st.milesMax)) p.set("miles_max", String(st.milesMax));
    for (const f of FEATURES) if (st[f.key] !== "any") p.set(f.key, st[f.key]);
    for (const x of extraParams) { const v = x.read(); if (v != null && v !== "") p.set(x.key, v); }
    return p;
  }

  function writeUrl() {
    const qs = toParams().toString();
    const url = location.pathname + (qs ? "?" + qs : "") + location.hash;
    try { history.replaceState(null, "", url); } catch (e) { /* e.g. file:// pages */ }
  }

  /** Read the page address into the filter state. Unrecognized values are ignored and reported. */
  function readUrl() {
    const p = initialParams;
    const st = blank();
    const ignored = [];
    const campus = p.get("campus"), city = p.get("city");
    if (campus != null) { if (domain.universities.includes(campus)) st.area = { type: "u", value: campus }; else ignored.push("campus"); }
    else if (city != null) { if (domain.cities.includes(city)) st.area = { type: "c", value: city }; else ignored.push("city"); }
    if (p.has("year")) { const y = Number(p.get("year")); if (domain.years.includes(y)) st.year = y; else ignored.push("year"); }
    if (p.has("beds")) { const b = p.get("beds"); if (BEDS.includes(b)) st.beds = b; else ignored.push("beds"); }
    for (const [key, prop] of [["price_min", "priceMin"], ["price_max", "priceMax"], ["miles_min", "milesMin"], ["miles_max", "milesMax"]]) {
      if (!p.has(key)) continue;
      const v = numOrNull(p.get(key));
      if (v != null && !Number.isNaN(v) && v >= 0) st[prop] = v; else ignored.push(key);
    }
    for (const f of FEATURES) {
      if (!p.has(f.key)) continue;
      const v = (p.get(f.key) || "").toLowerCase();
      if (FEATURE_VALUES.includes(v)) st[f.key] = v; else ignored.push(f.key);
    }
    normalizeMiles(st);
    state = st;
    for (const x of extraParams) if (p.has(x.key)) x.write(p.get(x.key));
    urlNotice = ignored.length ? `Some settings in this link were not recognized and were ignored (${ignored.join(", ")}).` : "";
  }

  /** A miles bound at the edge of the data's range is the same as no bound. */
  function normalizeMiles(st) {
    if (st.milesMin != null && !Number.isNaN(st.milesMin) && st.milesMin <= 0) st.milesMin = null;
    if (st.milesMax != null && !Number.isNaN(st.milesMax) && st.milesMax >= domain.milesMax) st.milesMax = null;
  }

  // ---------------------------------------------------------------- controls
  function buildControls(rows) {
    const count = (fn) => rows.filter(fn).length.toLocaleString("en-US");
    const uniOpts = domain.universities.map((u) => `<option value="u:${esc(u)}">${esc(u)}</option>`).join("");
    const cityOpts = domain.cities.map((c) => `<option value="c:${esc(c)}">${esc(c)}</option>`).join("");
    $("fp-area").innerHTML = `<option value="">All campus areas and cities</option>
      <optgroup label="Campus areas">${uniOpts}</optgroup><optgroup label="Cities">${cityOpts}</optgroup>`;
    $("fp-year").innerHTML = `<option value="">All years</option>` + domain.years.map((y) => `<option value="${y}">${y}</option>`).join("");
    $("fp-beds").innerHTML = `<option value="">Any</option>` + BEDS.map((b) => `<option value="${b}">${b === "5+" ? "5 or more" : b}</option>`).join("");
    for (const f of FEATURES) {
      const labels = { any: "Any", yes: "Yes", no: "No", unknown: "Unknown" };
      const n = { yes: count((r) => r[f.field] === 1), no: count((r) => r[f.field] === 0), unknown: count((r) => r[f.field] == null) };
      $(`fp-${f.key}`).innerHTML = FEATURE_VALUES.map((v) =>
        `<option value="${v}">${labels[v]}${v === "any" ? "" : ` (${n[v]})`}</option>`).join("");
    }
    for (const id of ["fp-miles-lo", "fp-miles-hi"]) { $(id).max = String(domain.milesMax); }
    $("fp-miles-min").max = String(domain.milesMax);
    $("fp-miles-max").max = String(domain.milesMax);
    $("fp-miles-max").placeholder = miles(domain.milesMax);
  }

  /** Put the state into the controls (after reading a link, reset or a chip removal). */
  function syncControls() {
    $("fp-area").value = state.area ? `${state.area.type}:${state.area.value}` : "";
    $("fp-year").value = state.year != null ? String(state.year) : "";
    $("fp-beds").value = state.beds;
    const show = (id, v) => { const el = $(id); if (document.activeElement !== el) el.value = v == null || Number.isNaN(v) ? "" : String(v); };
    show("fp-price-min", state.priceMin); show("fp-price-max", state.priceMax);
    show("fp-miles-min", state.milesMin); show("fp-miles-max", state.milesMax);
    for (const f of FEATURES) $(`fp-${f.key}`).value = state[f.key];
    syncSlider();
  }

  /** Slider thumbs follow the miles state; the band between them is filled. */
  function syncSlider() {
    const max = domain.milesMax;
    const lo = state.milesMin != null && !Number.isNaN(state.milesMin) ? Math.min(Math.max(state.milesMin, 0), max) : 0;
    const hi = state.milesMax != null && !Number.isNaN(state.milesMax) ? Math.min(Math.max(state.milesMax, 0), max) : max;
    $("fp-miles-lo").value = String(lo);
    $("fp-miles-hi").value = String(hi);
    const wrap = $("fp-miles-range");
    wrap.style.setProperty("--lo", (Math.min(lo, hi) / max) * 100 + "%");
    wrap.style.setProperty("--hi", (Math.max(lo, hi) / max) * 100 + "%");
    wrap.classList.toggle("is-conflict", lo > hi);
    $("fp-miles-lo").setAttribute("aria-valuetext", `${miles(lo)} miles`);
    $("fp-miles-hi").setAttribute("aria-valuetext", `${miles(hi)} miles`);
  }

  function renderStatus() {
    const errs = errors();
    const act = active();
    const msg = $("fp-msg");
    const notes = [];
    if (urlNotice) notes.push(`<p class="fp-note">${esc(urlNotice)}</p>`);
    errs.forEach((e) => notes.push(`<p class="fp-error" role="alert">${esc(e)} No sales can match until this is corrected.</p>`));
    const outside = [];
    if (state.priceMin != null && state.priceMin < 10000 && !Number.isNaN(state.priceMin)) outside.push("below $10,000");
    if (state.priceMax != null && state.priceMax > 5000000 && !Number.isNaN(state.priceMax)) outside.push("above $5,000,000");
    if (outside.length) notes.push(`<p class="fp-note">Prices ${outside.join(" and ")} are outside the $10,000–$5,000,000 analysis range, so statistics stop at the range limits.</p>`);
    msg.innerHTML = notes.join("");
    ["fp-price-min", "fp-price-max"].forEach((id) => $(id).classList.toggle("is-invalid", errs.some((e) => /price/i.test(e))));
    ["fp-miles-min", "fp-miles-max"].forEach((id) => $(id).classList.toggle("is-invalid", errs.some((e) => /distance|Miles/.test(e))));

    $("fp-chips").innerHTML = act.length
      ? act.map((a) => `<button type="button" class="chip" data-key="${a.key}" aria-label="Remove filter ${esc(a.label)}">${esc(a.label)}<span aria-hidden="true">×</span></button>`).join("")
      : `<span class="fp-none">No filters applied: showing every campus area and city.</span>`;
    const n = act.length;
    $("fp-count").textContent = n ? `${n} active` : "None active";
    $("fp-toggle-count").textContent = n ? `(${n})` : "";
    $("fp-reset").disabled = !n;
  }

  function changed(opts) {
    if (!opts || !opts.keepNotice) urlNotice = "";
    renderStatus();
    writeUrl();
    listeners.forEach((fn) => fn(state));
  }

  function remove(key) {
    const b = blank();
    if (key === "price") { state.priceMin = null; state.priceMax = null; }
    else if (key === "miles") { state.milesMin = null; state.milesMax = null; }
    else state[key] = b[key];
    syncControls();
    changed();
  }

  function wire() {
    $("fp-area").addEventListener("change", (e) => {
      const v = e.target.value;
      state.area = v ? { type: v.slice(0, 1), value: v.slice(2) } : null;
      changed();
    });
    $("fp-year").addEventListener("change", (e) => { state.year = e.target.value ? Number(e.target.value) : null; changed(); });
    $("fp-beds").addEventListener("change", (e) => { state.beds = e.target.value; changed(); });
    for (const f of FEATURES) $(`fp-${f.key}`).addEventListener("change", (e) => { state[f.key] = e.target.value; changed(); });

    // Price: typed values apply as the visitor types (short delay)
    const priceInput = debounce(() => {
      state.priceMin = numOrNull($("fp-price-min").value);
      state.priceMax = numOrNull($("fp-price-max").value);
      changed();
    }, 250);
    ["fp-price-min", "fp-price-max"].forEach((id) => $(id).addEventListener("input", priceInput));

    // Miles: the two slider thumbs and the two number boxes always show the same values
    const fromSlider = (which) => {
      let lo = Number($("fp-miles-lo").value), hi = Number($("fp-miles-hi").value);
      if (lo > hi) { if (which === "lo") lo = hi; else hi = lo; } // thumbs cannot cross
      state.milesMin = lo; state.milesMax = hi;
      normalizeMiles(state);
      $("fp-miles-min").value = state.milesMin == null ? "" : miles(state.milesMin);
      $("fp-miles-max").value = state.milesMax == null ? "" : miles(state.milesMax);
      syncSlider();
      changedMiles();
    };
    const changedMiles = debounce(changed, 120);
    $("fp-miles-lo").addEventListener("input", () => fromSlider("lo"));
    $("fp-miles-hi").addEventListener("input", () => fromSlider("hi"));
    const fromNumbers = () => {
      state.milesMin = numOrNull($("fp-miles-min").value);
      state.milesMax = numOrNull($("fp-miles-max").value);
      normalizeMiles(state);
      syncSlider();
      changed();
    };
    const fromNumbersDebounced = debounce(fromNumbers, 250);
    ["fp-miles-min", "fp-miles-max"].forEach((id) => {
      $(id).addEventListener("input", fromNumbersDebounced);
      $(id).addEventListener("change", fromNumbers);
    });

    $("fp-chips").addEventListener("click", (e) => { const b = e.target.closest(".chip"); if (b) remove(b.dataset.key); });
    $("fp-reset").addEventListener("click", reset);
    $("fp-copy").addEventListener("click", copyLink);
    $("fp-toggle").addEventListener("click", () => setOpen(!$("filters").classList.contains("is-open")));
  }

  /** Phones only: show or hide the filter controls (chips stay visible either way). */
  function setOpen(open) {
    $("filters").classList.toggle("is-open", open);
    $("fp-toggle").setAttribute("aria-expanded", String(open));
    $("fp-toggle-label").textContent = open ? "Hide filters" : "Show filters";
  }

  function reset() {
    state = blank();
    syncControls();
    changed();
  }

  function copyLink() {
    writeUrl();
    const url = location.href;
    const done = (ok) => {
      const s = $("fp-copy-status");
      s.textContent = ok ? "Link copied" : "Copy the address from the browser bar";
      clearTimeout(copyLink.t);
      copyLink.t = setTimeout(() => { s.textContent = ""; }, 2500);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(() => done(true), () => done(fallbackCopy(url)));
    } else done(fallbackCopy(url));
  }
  function fallbackCopy(text) {
    try {
      const ta = document.createElement("textarea");
      ta.value = text; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      return ok;
    } catch (e) { return false; }
  }

  // ---------------------------------------------------------------- public API
  function init(rows) {
    initialParams = new URLSearchParams(location.search);
    domain = {
      milesMax: Math.ceil(Math.max(...rows.map((r) => r.miles_to_campus)) * 2) / 2,
      years: Array.from(new Set(rows.map((r) => r.year).filter((y) => y != null))).sort(),
      universities: Array.from(new Set(rows.map((r) => r.university))).sort(),
      cities: Array.from(new Set(rows.map((r) => r.area_city))).sort(),
    };
    buildControls(rows);
    wire();
    readUrl();
    syncControls();
    renderStatus();
    writeUrl();
    // Open the panel on phones when a shared link carries filters
    if (active().length) setOpen(true);
  }

  function subscribe(fn) { listeners.push(fn); }
  function registerParam(key, handlers) { extraParams.push(Object.assign({ key }, handlers)); }
  /** Re-read registered section settings from the address (call after registering). */
  function readExtraParams() {
    const p = initialParams;
    for (const x of extraParams) if (p.has(x.key)) x.write(p.get(x.key));
  }
  function set(patch) { Object.assign(state, patch); normalizeMiles(state); syncControls(); changed(); }
  function get() { return JSON.parse(JSON.stringify(state)); }

  window.Filters = { init, subscribe, test, errors: () => errors(), active: () => active(), registerParam, readExtraParams,
    set, get, reset, writeUrl, FEATURES };
})();
