// Runs the website's calculation module (js/calc.js) outside the browser and prints the results as JSON.
// Used by scripts/verify_part2.py to compare the site's answers with an independent pandas/SQL calculation.
//
//   node scripts/run_calc.js cases.json      (cases.json lists the Q7–Q10 inputs to test)
//
// Reads data/site_sales.csv, the same file the website loads, with the same CSV parser (Papa Parse).
"use strict";
const fs = require("fs");
const path = require("path");
const root = path.resolve(__dirname, "..");
const Papa = require(path.join(root, "vendor", "papaparse.min.js"));
const Calc = require(path.join(root, "js", "calc.js"));

const csv = fs.readFileSync(path.join(root, "data", "site_sales.csv"), "utf8");
const parsed = Papa.parse(csv, { header: true, skipEmptyLines: true, dynamicTyping: false });
if (parsed.errors.length) throw new Error("CSV parse errors: " + JSON.stringify(parsed.errors.slice(0, 3)));
const rows = Calc.prepareRows(parsed.data);
const cases = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const names = (ws) => ws.map((w) => w.name);

const out = {
  rows: rows.length,
  q1: { cities: Calc.q1(rows).cities, winners: names(Calc.q1(rows).winners) },
  q2: (() => { const r = Calc.q2(rows); return { cities: r.cities, winners: names(r.winners) }; })(),
  q3: Calc.q3(rows),
  q4: (() => { const r = Calc.q4(rows); return { areas: r.areas, largestIncrease: names(r.largestIncrease), decreases: names(r.decreases) }; })(),
  q5: (() => { const r = Calc.q5(rows); return { areas: r.areas, slowest: names(r.slowest), fastest: names(r.fastest) }; })(),
  q6: (() => { const r = Calc.q6(rows); return { areas: r.areas, highest: names(r.highest), lowest: names(r.lowest), rowsUsed: r.rowsUsed }; })(),
  q7: cases.q7.map((beds) => { const r = Calc.q7(rows, beds); return { input: beds, cities: r.cities, winners: names(r.winners) }; }),
  q8: cases.q8.map(([lo, hi]) => { const r = Calc.q8(rows, lo, hi); return { input: [lo, hi], cities: r.cities, winners: names(r.winners) }; }),
  q9: cases.q9.map(([city, year]) => { const r = Calc.q9(rows, city, year); return { input: [city, year], months: r.months.map((m) => m.n), winners: r.winners.map((m) => m.month) }; }),
  q10: cases.q10.map(([u, b, beds]) => { const r = Calc.q10(rows, u, b, beds); return { input: [u, b, beds], n: r.n, medianMiles: r.medianMiles }; }),
  cityLocations: Calc.cityLocations(rows),
};
process.stdout.write(JSON.stringify(out));
