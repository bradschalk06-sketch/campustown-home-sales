/* Campus Housing Explorer: map filter.
 *
 * A self-contained SVG map (no outside map service): U.S. state outlines from the public-domain
 * Census cartographic boundaries (us-atlas, Albers USA projection), with one marker per campus area
 * and, when zoomed in, one marker per city.
 *
 * Marker positions are the median latitude and longitude of each area's or city's sales
 * (documented in docs/data_description_sheet.md). Marker size shows the number of sales in the
 * $10,000–$5,000,000 analysis range that match every page filter except campus area or city.
 *
 * Clicking (or pressing Enter on) a campus-area marker sets the page's campus-area filter and zooms in;
 * clicking a city marker sets the city filter. The map also follows the filter menu, so the two always agree.
 */
(function () {
  "use strict";

  const NS = "http://www.w3.org/2000/svg";
  const W = 975, H = 610;                // us-atlas Albers USA frame
  const projection = () => d3.geoAlbersUsa().scale(1300).translate([487.5, 305]);

  let api, rows, svg, world, overlay, proj;
  let areas = [], cities = [];
  let view = { k: 1, x: 0, y: 0 };       // current zoom: screen = base * k + (x, y)
  let zoomedArea = null;                  // university name when zoomed in
  let pxPerUnit = 1;                      // screen pixels per viewBox unit (for constant-size markers and text)
  let sizeScale = 1;                      // markers shrink on small maps so neighbors do not overlap
  let narrow = false;

  const $ = (id) => document.getElementById(id);
  const el = (name, attrs, parent) => {
    const n = document.createElementNS(NS, name);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  };
  const median = (v) => Calc.median(v);

  // ---------------------------------------------------------------- data
  function positions() {
    const group = (key) => {
      const m = new Map();
      for (const r of rows) {
        if (!m.has(r[key])) m.set(r[key], []);
        m.get(r[key]).push(r);
      }
      return Array.from(m, ([name, rs]) => {
        const lon = median(rs.map((r) => r.longitude)), lat = median(rs.map((r) => r.latitude));
        const [x, y] = proj([lon, lat]) || [NaN, NaN];
        return { name, university: rs[0].university, lat, lon, x, y };
      });
    };
    areas = group("university");
    cities = group("area_city");
    // Each sale's own position, for the dot layer shown when zoomed in
    for (const r of rows) {
      const p = r.latitude != null && r.longitude != null ? proj([r.longitude, r.latitude]) : null;
      r._mx = p ? p[0] : null; r._my = p ? p[1] : null;
    }
  }

  /** Sales in the analysis range matching every page filter except campus area / city. */
  function counts() {
    const byArea = new Map(), byCity = new Map();
    for (const r of rows) {
      if (!r.valid || !Filters.test(r, { ignore: ["area"] })) continue;
      byArea.set(r.university, (byArea.get(r.university) || 0) + 1);
      byCity.set(r.area_city, (byCity.get(r.area_city) || 0) + 1);
    }
    return { byArea, byCity };
  }

  // ---------------------------------------------------------------- drawing
  async function drawBase() {
    const us = await fetch("vendor/us-states-albers-10m.json").then((r) => {
      if (!r.ok) throw new Error("Map outlines could not be loaded.");
      return r.json();
    });
    const path = d3.geoPath();
    el("path", { class: "map-nation", d: path(topojson.feature(us, us.objects.nation)) }, world);
    el("path", { class: "map-states", d: path(topojson.mesh(us, us.objects.states, (a, b) => a !== b)) }, world);
  }

  /** Screen-size constants expressed in viewBox units, so markers and text stay the same size at any width. */
  function measure() {
    const box = svg.getBoundingClientRect();
    // The drawing is scaled to fit both width and height (preserveAspectRatio "meet")
    pxPerUnit = box.width > 0 && box.height > 0 ? Math.min(box.width / W, box.height / H) : 1;
    sizeScale = Math.max(0.45, Math.min(1, box.width / 900));
    narrow = box.width < 560;
  }
  const u = (px) => px / pxPerUnit;           // screen px → viewBox units
  const sx = (x) => x * view.k + view.x;      // base map → viewBox (after zoom)
  const sy = (y) => y * view.k + view.y;

  function render() {
    measure();
    world.setAttribute("transform", `translate(${view.x},${view.y}) scale(${view.k})`);
    overlay.innerHTML = "";
    const { byArea, byCity } = counts();
    drawSales();
    const st = Filters.get();
    const selectedCity = st.area && st.area.type === "c" ? st.area.value : null;
    const selectedArea = st.area ? (st.area.type === "u" ? st.area.value : (cities.find((c) => c.name === st.area.value) || {}).university) : null;

    let items;
    if (!zoomedArea) {
      const max = Math.max(1, ...areas.map((a) => byArea.get(a.name) || 0));
      items = areas.map((a) => ({
        kind: "u", name: a.name, label: api.shortUni(a.name), n: byArea.get(a.name) || 0, x: sx(a.x), y: sy(a.y),
        r: (5 + 13 * Math.sqrt((byArea.get(a.name) || 0) / max)) * sizeScale, selected: selectedArea === a.name,
      }));
    } else {
      const local = cities.filter((c) => c.university === zoomedArea);
      const max = Math.max(1, ...local.map((c) => byCity.get(c.name) || 0));
      items = local.map((c) => ({
        kind: "c", name: c.name, label: c.name, n: byCity.get(c.name) || 0, x: sx(c.x), y: sy(c.y),
        r: (7 + 15 * Math.sqrt((byCity.get(c.name) || 0) / max)) * Math.max(0.7, sizeScale), selected: selectedCity === c.name,
      }));
    }
    // Larger markers underneath, so small ones stay clickable
    items.sort((a, b) => b.r - a.r);
    const placed = [];
    for (const it of items) drawMarker(it);
    const bar = drawScaleBar();
    if (bar) placed.push(bar); // labels keep clear of the scale bar
    // Labels: place each beside its marker where it does not collide with labels already placed
    const byPriority = [...items].sort((a, b) => (b.selected - a.selected) || b.n - a.n);
    for (const it of byPriority) placeLabel(it, placed, items);
    updateHeader(byArea, byCity, selectedArea, selectedCity);
  }

  function drawMarker(it) {
    const g = el("g", {
      class: `map-marker${it.selected ? " is-selected" : ""}${it.n === 0 ? " is-empty" : ""}`,
      tabindex: "0", role: "button",
      "aria-pressed": String(it.selected),
      "aria-label": `${it.kind === "u" ? "Campus area" : "City"}: ${it.name}, ${it.n.toLocaleString("en-US")} matching sales. ${it.kind === "u" ? "Select to filter the page and zoom in." : it.selected ? "Selected; select again to show the whole campus area." : "Select to filter the page to this city."}`,
    }, overlay);
    el("circle", { cx: it.x, cy: it.y, r: u(it.r + 6), class: "map-hit" }, g);
    el("circle", { cx: it.x, cy: it.y, r: u(it.r), class: "map-dot", "stroke-width": u(it.selected ? 2.5 : 1.5) }, g);
    const title = el("title", {}, g);
    title.textContent = `${it.name}: ${it.n.toLocaleString("en-US")} matching sales`;
    const activate = () => select(it);
    g.addEventListener("click", activate);
    g.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); activate(); } });
  }

  function placeLabel(it, placed, items) {
    const fs = narrow ? 11 : 12, lh = fs + 2;
    const showCount = !narrow || it.kind === "c";   // small national map: names only (counts stay in tooltips)
    const name = it.label, count = it.n.toLocaleString("en-US");
    const w = u(Math.max(name.length, showCount ? count.length + 6 : 0) * fs * 0.56), h = u(lh * (showCount ? 2 : 1));
    const gap = u(it.r + 5);
    const options = [
      { x: it.x + gap, y: it.y - h / 2, anchor: "start" },
      { x: it.x - gap - w, y: it.y - h / 2, anchor: "end" },
      { x: it.x - w / 2, y: it.y - gap - h, anchor: "middle" },
      { x: it.x - w / 2, y: it.y + gap, anchor: "middle" },
    ];
    const hits = (b) => placed.some((p) => b.x < p.x + p.w && b.x + w > p.x && b.y < p.y + p.h && b.y + h > p.y) ||
      items.some((m) => m !== it && Math.hypot(Math.max(b.x - m.x, 0, m.x - (b.x + w)), Math.max(b.y - m.y, 0, m.y - (b.y + h))) < u(m.r));
    const inside = (b) => b.x >= 0 && b.x + w <= W && b.y >= 0 && b.y + h <= H;
    const spot = options.find((b) => inside(b) && !hits(b));
    if (!spot) return; // the marker keeps its tooltip and spoken label
    placed.push({ x: spot.x, y: spot.y, w, h });
    const tx = spot.anchor === "start" ? spot.x : spot.anchor === "end" ? spot.x + w : spot.x + w / 2;
    const t = el("text", { class: `map-label${it.selected ? " is-selected" : ""}`, x: tx, y: spot.y + u(lh - 3), "text-anchor": spot.anchor, "font-size": u(fs) }, overlay);
    t.textContent = name;
    if (!showCount) return;
    const c = el("text", { class: "map-count", x: tx, y: spot.y + u(2 * lh - 3), "text-anchor": spot.anchor, "font-size": u(fs - 1) }, overlay);
    c.textContent = `${count} sales`;
  }

  /** Zoomed in: every matching sale as a faint dot, so the market's footprint is visible. */
  function drawSales() {
    if (!zoomedArea) return;
    const size = u(2.4), half = size / 2;
    let d = "";
    for (const r of rows) {
      if (r.university !== zoomedArea || r._mx == null || !r.valid || !Filters.test(r, { ignore: ["area"] })) continue;
      const x = sx(r._mx), y = sy(r._my); // sales beyond the frame are clipped by the map itself
      d += `M${(x - half).toFixed(1)},${(y - half).toFixed(1)}h${size.toFixed(2)}v${size.toFixed(2)}h${(-size).toFixed(2)}z`;
    }
    if (d) el("path", { class: "map-sales", d }, overlay);
  }

  /** Scale bar when zoomed in (Albers USA distances are meaningful at local scale). */
  function drawScaleBar() {
    if (!zoomedArea) return null;
    const a = areas.find((x) => x.name === zoomedArea);
    const p1 = proj([a.lon, a.lat]), p2 = proj([a.lon + 0.1, a.lat]);
    const R = 3958.8, toRad = Math.PI / 180;
    const milesPerTenth = 2 * R * Math.asin(Math.sqrt(Math.cos(a.lat * toRad) ** 2 * Math.sin(0.05 * toRad) ** 2));
    const unitsPerMile = (Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) * view.k) / milesPerTenth;
    const nice = [1, 2, 5, 10, 20, 50].find((m) => m * unitsPerMile * pxPerUnit >= 60) || 50;
    const len = nice * unitsPerMile;
    const x0 = W - u(24) - len, y0 = H - u(22);
    const g = el("g", { class: "map-scale", "aria-hidden": "true" }, overlay);
    el("path", { d: `M${x0},${y0 - u(5)}V${y0}H${x0 + len}V${y0 - u(5)}`, "stroke-width": u(1.5) }, g);
    const t = el("text", { x: x0 + len / 2, y: y0 - u(8), "text-anchor": "middle", "font-size": u(11) }, g);
    t.textContent = `${nice} ${nice === 1 ? "mile" : "miles"}`;
    return { x: x0 - u(6), y: y0 - u(22), w: len + u(12), h: u(28) };
  }

  function updateHeader(byArea, byCity, selectedArea, selectedCity) {
    $("map-back").hidden = !zoomedArea;
    const status = $("map-status");
    if (selectedCity) status.textContent = `Showing ${selectedCity}. Select the city again, or "All campus areas", to widen the view.`;
    else if (selectedArea) status.textContent = `Showing ${selectedArea}. Select a city to narrow the page to it.`;
    else status.textContent = "Select a campus area to filter the page and zoom in; then select a city.";
  }

  // ---------------------------------------------------------------- zoom
  function targetView(university) {
    if (!university) return { k: 1, x: 0, y: 0 };
    // Fit the central 95% of the area's sales (so a few outlying sales do not shrink the view)
    const pts = rows.filter((r) => r.university === university && r._mx != null);
    const q = (arr, p) => { const v = arr.slice().sort((a, b) => a - b); return v[Math.min(v.length - 1, Math.max(0, Math.floor(p * (v.length - 1))))]; };
    const xs = pts.map((p) => p._mx), ys = pts.map((p) => p._my);
    const minSpan = 4; // base units (about 8 miles)
    const x0 = q(xs, 0.025), x1 = q(xs, 0.975), y0 = q(ys, 0.025), y1 = q(ys, 0.975);
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    const spanX = Math.max(x1 - x0, minSpan) * 1.15, spanY = Math.max(y1 - y0, minSpan * 0.62) * 1.15;
    const k = Math.min(W / spanX, H / spanY);
    return { k, x: W / 2 - cx * k, y: H / 2 - cy * k };
  }

  let anim = 0;
  function zoomTo(university) {
    zoomedArea = university;
    const from = { ...view }, to = targetView(university);
    const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    cancelAnimationFrame(anim);
    if (reduce) { view = to; render(); return; }
    const t0 = performance.now(), dur = 550;
    // Interpolate in log-zoom so large zoom changes feel even
    const lk0 = Math.log(from.k), lk1 = Math.log(to.k);
    const cFrom = [(W / 2 - from.x) / from.k, (H / 2 - from.y) / from.k], cTo = [(W / 2 - to.x) / to.k, (H / 2 - to.y) / to.k];
    const step = (now) => {
      const p = Math.min(1, (now - t0) / dur), e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
      const k = Math.exp(lk0 + (lk1 - lk0) * e);
      const c = [cFrom[0] + (cTo[0] - cFrom[0]) * e, cFrom[1] + (cTo[1] - cFrom[1]) * e];
      view = { k, x: W / 2 - c[0] * k, y: H / 2 - c[1] * k };
      render();
      if (p < 1) anim = requestAnimationFrame(step);
    };
    anim = requestAnimationFrame(step);
  }

  // ---------------------------------------------------------------- selection ↔ filters
  function select(it) {
    const st = Filters.get();
    if (it.kind === "u") Filters.set({ area: { type: "u", value: it.name } });
    else if (st.area && st.area.type === "c" && st.area.value === it.name) Filters.set({ area: { type: "u", value: it.university || zoomedArea } });
    else Filters.set({ area: { type: "c", value: it.name } });
  }

  /** Text alternative to the markers: every campus area with its cities, as buttons. */
  function renderList() {
    const box = $("map-list");
    const focused = document.activeElement && box.contains(document.activeElement) ? document.activeElement.dataset.key : null;
    const { byArea, byCity } = counts();
    const st = Filters.get();
    const selCity = st.area && st.area.type === "c" ? st.area.value : null;
    const selArea = st.area && st.area.type === "u" ? st.area.value : null;
    const esc = api.escapeHtml;
    const btn = (kind, name, n, pressed, extra) =>
      `<button type="button" class="map-list-btn${pressed ? " is-selected" : ""}" data-key="${kind}:${esc(name)}" aria-pressed="${pressed}"
        aria-label="${kind === "u" ? "Campus area" : "City"}: ${esc(name)}, ${n.toLocaleString("en-US")} matching sales${pressed ? ", selected" : ""}">
        <span class="map-list-name">${esc(name)}</span><span class="map-list-n">${n.toLocaleString("en-US")}</span></button>${extra || ""}`;
    const sortName = (n) => n.replace(/^The /, "");
    const groups = [...areas].sort((a, b) => sortName(a.name).localeCompare(sortName(b.name))).map((a) => {
      const local = cities.filter((c) => c.university === a.name).sort((x, y) => x.name.localeCompare(y.name));
      const sub = `<ul class="map-list-cities">${local.map((c) => `<li>${btn("c", c.name, byCity.get(c.name) || 0, selCity === c.name)}</li>`).join("")}</ul>`;
      return `<li>${btn("u", a.name, byArea.get(a.name) || 0, selArea === a.name, sub)}</li>`;
    }).join("");
    box.innerHTML = `<ul class="map-list-areas">${groups}</ul>
      <button type="button" class="btn btn-ghost map-list-clear" data-key="all" ${st.area ? "" : "disabled"}>Show all campus areas</button>`;
    if (focused) { const again = box.querySelector(`[data-key="${CSS.escape(focused)}"]`); if (again) again.focus(); }
  }

  function listClick(e) {
    const b = e.target.closest("button[data-key]");
    if (!b) return;
    const key = b.dataset.key;
    if (key === "all") return Filters.set({ area: null });
    const kind = key.slice(0, 1), name = key.slice(2);
    if (kind === "u") Filters.set({ area: { type: "u", value: name } });
    else select({ kind: "c", name, university: (cities.find((c) => c.name === name) || {}).university });
  }

  /** Keep the map in step with the filter state (menu, chips, reset or a shared link). */
  function sync() {
    renderList();
    const st = Filters.get();
    const want = !st.area ? null : st.area.type === "u" ? st.area.value : (cities.find((c) => c.name === st.area.value) || {}).university || null;
    if (want !== zoomedArea) zoomTo(want);
    else render();
  }

  // ---------------------------------------------------------------- init
  async function init(allRows, sharedApi) {
    api = sharedApi;
    rows = allRows;
    proj = projection();
    svg = $("map-svg");
    world = el("g", { class: "map-world" }, svg);
    overlay = el("g", { class: "map-overlay" }, svg);
    positions();
    try {
      await drawBase();
    } catch (e) {
      $("map-status").textContent = "The map outlines could not be loaded; campus markers are shown without state borders.";
    }
    $("map-back").addEventListener("click", () => Filters.set({ area: null }));
    $("map-list").addEventListener("click", listClick);
    Filters.subscribe(sync);
    if ("ResizeObserver" in window) new ResizeObserver(() => render()).observe(svg);
    const st = Filters.get();
    const start = !st.area ? null : st.area.type === "u" ? st.area.value : (cities.find((c) => c.name === st.area.value) || {}).university;
    zoomedArea = start || null;
    view = targetView(zoomedArea);
    render();
    renderList();
  }

  window.MapFilter = { init };
})();
