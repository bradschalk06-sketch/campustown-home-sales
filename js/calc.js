/* Campus Housing Explorer: calculations for graded questions Q1–Q10.
 *
 * Plain functions with no page code, so the same file runs in the browser (window.Calc)
 * and in Node for the independent checks (scripts/verify_part2.py runs scripts/run_calc.js).
 *
 * Rules (docs/BDI475_Part2_Assignment_Instructions.md, "Rules for every graded number"):
 *  - Analysis scope: sale_price from $10,000 through $5,000,000, inclusive.
 *    Exceptions: Q2 and the all-rows ranking in Q3 use every row; Q9 uses every row with a sale_date.
 *  - City = city and state together ("Champaign, IL"). Campus area = university.
 *  - Days on market = contract_date − list_date in days, only where both dates exist. Missing is never 0.
 *  - Year and month come from sale_date.
 *  - Median unless a question asks for the mean. listing_id is the key; nothing is deduplicated.
 *  - Ties: every tied winner is reported.
 *  - Q7, Q8 and Q10 keep the $5,000,000 cap (and $10,000 floor) whatever the visitor enters.
 *  - All ranges are inclusive at both ends.
 * Functions return unrounded numbers; rounding happens only when values are displayed.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.Calc = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const PRICE_MIN = 10000;
  const PRICE_MAX = 5000000;
  const EPS = 1e-9; // tolerance for comparing computed values when finding ties

  // ---------------------------------------------------------------- helpers
  const num = (s) => (s === "" || s == null ? null : Number(s));

  function dayNumber(s) {
    if (!s) return null;
    const [y, m, d] = s.split("-").map(Number);
    return Date.UTC(y, m - 1, d) / 86400000;
  }

  /** Middle value, or the mean of the two middle values. Ignores null. */
  function median(values) {
    const v = values.filter((x) => x != null && !Number.isNaN(x)).sort((a, b) => a - b);
    if (!v.length) return null;
    const mid = Math.floor(v.length / 2);
    return v.length % 2 ? v[mid] : (v[mid - 1] + v[mid]) / 2;
  }

  function mean(values) {
    const v = values.filter((x) => x != null && !Number.isNaN(x));
    return v.length ? v.reduce((s, x) => s + x, 0) / v.length : null;
  }

  function groupBy(rows, keyFn) {
    const m = new Map();
    for (const r of rows) {
      const k = keyFn(r);
      if (!m.has(k)) m.set(k, []);
      m.get(k).push(r);
    }
    return m;
  }

  /** Every item whose value equals the best value (all tied winners). */
  function winners(items, key, mode) {
    const vals = items.map((d) => d[key]).filter((x) => x != null);
    if (!vals.length) return [];
    const best = mode === "max" ? Math.max(...vals) : Math.min(...vals);
    return items.filter((d) => d[key] != null && Math.abs(d[key] - best) <= EPS * Math.max(1, Math.abs(best)));
  }

  const inScope = (r) => r.sale_price != null && r.sale_price >= PRICE_MIN && r.sale_price <= PRICE_MAX;
  const byName = (a, b) => a.name.localeCompare(b.name);

  // ---------------------------------------------------------------- rows
  /** Convert parsed CSV objects (all text) into typed rows. Text ids and ZIP codes stay text. */
  function prepareRows(raw) {
    return raw.map((d) => {
      const listDay = dayNumber(d.list_date);
      const contractDay = dayNumber(d.contract_date);
      const sale = d.sale_date || null;
      const r = {
        listing_id: d.listing_id,
        address_street: d.address_street,
        city_name: d.city,
        state: d.state,
        city: d.city + ", " + d.state,
        zipcode: d.zipcode,
        university: d.university,
        miles_to_campus: num(d.miles_to_campus),
        list_date: d.list_date || null,
        contract_date: d.contract_date || null,
        sale_date: sale,
        year: sale ? Number(sale.slice(0, 4)) : null,
        month: sale ? Number(sale.slice(5, 7)) : null,
        sale_price: num(d.sale_price),
        beds: num(d.beds),
        baths: num(d.baths),
        living_area_sqft: num(d.living_area_sqft),
        year_built: num(d.year_built),
        tax_annual_amount: num(d.tax_annual_amount),
        has_garage: num(d.has_garage),       // 1, 0 or null (not reported)
        has_basement: num(d.has_basement),
        has_fireplace: num(d.has_fireplace),
        latitude: num(d.latitude),
        longitude: num(d.longitude),
        dom: listDay != null && contractDay != null ? contractDay - listDay : null,
      };
      r.in_scope = inScope(r);
      r.ppsf = r.sale_price != null && r.living_area_sqft > 0 ? r.sale_price / r.living_area_sqft : null;
      return r;
    });
  }

  const listOf = (rows, key) => Array.from(new Set(rows.map((r) => r[key]))).sort();

  // ---------------------------------------------------------------- Q1–Q6 (full dataset)

  /** Q1. Highest median sale price by city (analysis scope). */
  function q1(rows) {
    const cities = Array.from(groupBy(rows.filter((r) => r.in_scope), (r) => r.city), ([name, g]) => ({
      name, n: g.length, median: median(g.map((r) => r.sale_price)),
    })).sort((a, b) => b.median - a.median || byName(a, b));
    return { cities, winners: winners(cities, "median", "max") };
  }

  /** Q2. All rows: gap = (mean − median) / median by city; the largest gap wins. */
  function q2(rows) {
    const cities = Array.from(groupBy(rows.filter((r) => r.sale_price != null), (r) => r.city), ([name, g]) => {
      const prices = g.map((r) => r.sale_price);
      const md = median(prices), mn = mean(prices);
      return { name, n: g.length, mean: mn, median: md, gap: (mn - md) / md, max: Math.max(...prices), min: Math.min(...prices) };
    }).sort((a, b) => b.gap - a.gap || byName(a, b));
    return { cities, winners: winners(cities, "gap", "max") };
  }

  /** Competition ranking (1, 2, 2, 4) by descending value; rank 1 is the highest. */
  function rankDesc(items, key) {
    const sorted = [...items].sort((a, b) => b[key] - a[key]);
    const ranks = new Map();
    sorted.forEach((d, i) => {
      const prev = sorted[i - 1];
      const tie = prev && Math.abs(prev[key] - d[key]) <= EPS * Math.max(1, Math.abs(d[key]));
      ranks.set(d.name, tie ? ranks.get(prev.name) : i + 1);
    });
    return ranks;
  }

  /** Q3. Rank cities by mean sale price on all rows and on the analysis scope; report rank changes. */
  function q3(rows) {
    const meanBy = (rs) => Array.from(groupBy(rs, (r) => r.city), ([name, g]) => ({ name, n: g.length, mean: mean(g.map((r) => r.sale_price)) }));
    const all = meanBy(rows.filter((r) => r.sale_price != null));
    const scoped = meanBy(rows.filter((r) => r.in_scope));
    const rAll = rankDesc(all, "mean"), rScoped = rankDesc(scoped, "mean");
    const scopedBy = new Map(scoped.map((d) => [d.name, d]));
    const cities = all.map((d) => {
      const s = scopedBy.get(d.name);
      const rankAll = rAll.get(d.name), rankScoped = rScoped.get(d.name);
      // positive = moved up (toward rank 1) once the price scope is applied
      return { name: d.name, meanAll: d.mean, nAll: d.n, meanScoped: s ? s.mean : null, nScoped: s ? s.n : 0,
        rankAll, rankScoped, change: rankAll - rankScoped };
    }).sort((a, b) => a.rankAll - b.rankAll || byName(a, b));
    return { cities, changed: cities.filter((d) => d.change !== 0) };
  }

  /** Q4. Percentage change in median sale price, 2024 to 2025, by campus area (analysis scope). */
  function q4(rows, fromYear = 2024, toYear = 2025) {
    const scoped = rows.filter((r) => r.in_scope && (r.year === fromYear || r.year === toYear));
    const areas = Array.from(groupBy(scoped, (r) => r.university), ([name, g]) => {
      const a = g.filter((r) => r.year === fromYear), b = g.filter((r) => r.year === toYear);
      const m1 = median(a.map((r) => r.sale_price)), m2 = median(b.map((r) => r.sale_price));
      return { name, nFrom: a.length, nTo: b.length, medianFrom: m1, medianTo: m2,
        pctChange: m1 && m2 != null ? ((m2 - m1) / m1) * 100 : null };
    }).sort((a, b) => b.pctChange - a.pctChange || byName(a, b));
    return { areas, largestIncrease: winners(areas, "pctChange", "max"), decreases: areas.filter((d) => d.pctChange < 0) };
  }

  /** Q5. Median days on market by campus area (analysis scope, rows with both dates). */
  function q5(rows) {
    const areas = Array.from(groupBy(rows.filter((r) => r.in_scope), (r) => r.university), ([name, g]) => {
      const d = g.filter((r) => r.dom != null);
      return { name, n: d.length, nScope: g.length, medianDom: median(d.map((r) => r.dom)) };
    }).sort((a, b) => b.medianDom - a.medianDom || byName(a, b));
    return { areas, slowest: winners(areas, "medianDom", "max"), fastest: winners(areas, "medianDom", "min") };
  }

  /** Q6. Sum of annual tax / sum of sale price by campus area, using rows with 0 < tax < 10% of price. */
  function q6(rows) {
    const usable = rows.filter((r) => r.in_scope && r.tax_annual_amount != null &&
      r.tax_annual_amount > 0 && r.tax_annual_amount < 0.1 * r.sale_price);
    const areas = Array.from(groupBy(usable, (r) => r.university), ([name, g]) => {
      const tax = g.reduce((s, r) => s + r.tax_annual_amount, 0);
      const price = g.reduce((s, r) => s + r.sale_price, 0);
      return { name, n: g.length, taxSum: tax, priceSum: price, taxPct: (tax / price) * 100 };
    }).sort((a, b) => b.taxPct - a.taxPct || byName(a, b));
    const inScopeCount = rows.filter((r) => r.in_scope).length;
    return { areas, highest: winners(areas, "taxPct", "max"), lowest: winners(areas, "taxPct", "min"),
      rowsUsed: usable.length, rowsExcluded: inScopeCount - usable.length };
  }

  // ---------------------------------------------------------------- Q7–Q10 (visitor inputs)

  /** Clamp a visitor price range to the analysis scope. Returns null for an empty range. */
  function scopeRange(min, max) {
    const lo = Math.max(PRICE_MIN, min == null || Number.isNaN(min) ? PRICE_MIN : min);
    const hi = Math.min(PRICE_MAX, max == null || Number.isNaN(max) ? PRICE_MAX : max);
    return lo <= hi ? { lo, hi } : null;
  }

  /** Q7. For an exact bedroom count: median sale price and number of sales for every city; lowest median wins.
   *  Cities with no sales at that count are listed with n = 0 and no median. */
  function q7(rows, beds) {
    const allCities = listOf(rows, "city");
    const match = rows.filter((r) => r.in_scope && r.beds === beds);
    const g = groupBy(match, (r) => r.city);
    const cities = allCities.map((name) => {
      const rs = g.get(name) || [];
      return { name, n: rs.length, median: median(rs.map((r) => r.sale_price)) };
    }).sort((a, b) => (a.median == null) - (b.median == null) || a.median - b.median || byName(a, b));
    return { beds, cities, winners: winners(cities.filter((d) => d.n > 0), "median", "min"), totalSales: match.length };
  }

  /** Q8. For a price range (inclusive, clamped to $10,000–$5,000,000): median days on market and sales used
   *  for every city; shortest median wins. Only sales with both dates count. */
  function q8(rows, minPrice, maxPrice) {
    const range = scopeRange(minPrice, maxPrice);
    const allCities = listOf(rows, "city");
    const inRange = range ? rows.filter((r) => r.in_scope && r.sale_price >= range.lo && r.sale_price <= range.hi) : [];
    const g = groupBy(inRange.filter((r) => r.dom != null), (r) => r.city);
    const gAll = groupBy(inRange, (r) => r.city);
    const cities = allCities.map((name) => {
      const rs = g.get(name) || [];
      return { name, n: rs.length, nInRange: (gAll.get(name) || []).length, medianDom: median(rs.map((r) => r.dom)) };
    }).sort((a, b) => (a.medianDom == null) - (b.medianDom == null) || a.medianDom - b.medianDom || byName(a, b));
    return { range, cities, winners: winners(cities.filter((d) => d.n > 0), "medianDom", "min"),
      salesUsed: cities.reduce((s, d) => s + d.n, 0), salesInRange: inRange.length };
  }

  /** Q9. For a city and year: sales per month, January–December, using every row with a sale_date
   *  (no price scope). The month(s) with the most sales win. */
  function q9(rows, city, year) {
    const counts = Array(12).fill(0);
    for (const r of rows) if (r.sale_date && r.city === city && r.year === year) counts[r.month - 1]++;
    const months = counts.map((n, i) => ({ month: i + 1, n }));
    const total = counts.reduce((s, n) => s + n, 0);
    return { city, year, months, total, winners: total ? winners(months, "n", "max") : [] };
  }

  /** Q10. For a campus area, maximum budget (inclusive, capped at $5,000,000) and minimum bedrooms (inclusive):
   *  median miles to campus and number of matching sales (analysis scope). */
  function q10(rows, university, maxBudget, minBeds) {
    const cap = Math.min(PRICE_MAX, maxBudget == null || Number.isNaN(maxBudget) ? PRICE_MAX : maxBudget);
    const match = rows.filter((r) => r.in_scope && r.university === university &&
      r.sale_price <= cap && r.beds != null && r.beds >= minBeds);
    return { university, maxBudget: cap, minBeds, n: match.length,
      medianMiles: median(match.map((r) => r.miles_to_campus)), miles: match.map((r) => r.miles_to_campus) };
  }

  /** Median latitude and longitude of each city's sales: the map's city positions (documented in the data sheet). */
  function cityLocations(rows) {
    return Array.from(groupBy(rows, (r) => r.city), ([name, g]) => ({
      name, university: g[0].university, n: g.length,
      latitude: median(g.map((r) => r.latitude)), longitude: median(g.map((r) => r.longitude)),
    })).sort(byName);
  }

  return { PRICE_MIN, PRICE_MAX, median, mean, winners, prepareRows, inScope, scopeRange, listOf,
    q1, q2, q3, q4, q5, q6, q7, q8, q9, q10, cityLocations };
});
