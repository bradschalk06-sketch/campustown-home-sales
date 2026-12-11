# Scripts

Scripts that make data files for the site go here. An example is a script that writes a small JSON summary from `data/college_town_home_sales.csv`, so the site doesn't have to load the full 9 MB file.

If the site reads a file that a script made, commit both the script and the file it makes. Say in the main README how to run the script, so anyone can rerun it and get the same file.

Unless you switch to a framework that needs a build step (and update `.github/workflows/pages.yml` to match), the site must work as committed: GitHub Pages publishes the files as they are.

## Scripts in this repository

| Script | What it does |
|---|---|
| `build_site_data.py` | Writes `data/site_sales.csv` (all 35,442 rows, 21 of the 34 columns, values unchanged) from the original CSV. Rerunning it gives an identical file. |
| `verify_stats.sql`, `verify_stats.py` | Part 1 check: recomputes the overview figures with SQL on the SQLite copy. |
| `verify_part2.py` | Part 2 check: recomputes every graded answer (Q1–Q10, plus 31 visitor-input cases for Q7–Q10) with pandas on the original CSV and with SQL on the SQLite copy, and compares them with the website's own calculations. Exits with an error on any difference. |
| `check_benchmarks_display.py` | Browser check of the Q1–Q6 section: compares every displayed value and named leader with pandas, confirms Q1–Q6 ignore the page filters and theme, and checks the phone layout. Needs playwright, Chrome and a local server (`python3 -m http.server 8765`). |
| `check_filters.py` | Browser check of the shared filters: 18 filter settings and combinations compared with pandas (number of sales, median price, explorer count); slider and number-box sync; "Unknown" kept separate from "No"; conflicting ranges; shareable links reopened in a fresh browser session; unrecognized link values; Q1–Q6 unaffected; phone layout. Same requirements as above. |
| `check_map_compare.py` | Browser check of the map filter and the side-by-side comparison: marker counts and all comparison values against pandas, with and without page filters; map selection by click, keyboard, filter menu and shared link; empty and identical selections; Q1–Q6 unaffected. |
| `check_interactive.py` | Browser check of Q7–Q10 over 33 input sets (boundaries, ties, empty results, invalid inputs) against pandas, plus independence from page filters, shared links and phone layout. |
| `check_design_round2.py` | Browser check of design round 2: scorecard values against pandas, accessible sort buttons, map location list, comparison table roles, Q10 median line, navigation targets. |
| `check_insights.py` | Browser check of the Insights section: P1's table and figures against pandas, headline means against SQL, P1/P2 word counts, P2 draft label. |
| `run_calc.js` | Runs the website's calculation module (`js/calc.js`) in Node so `verify_part2.py` can compare it. |

Run from the repository root: `python3 scripts/build_site_data.py`, then `python3 scripts/verify_part2.py` (needs pandas and Node.js).
