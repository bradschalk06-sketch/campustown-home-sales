# Campus Housing Explorer

An interactive housing-market research site built on 35,442 recorded home sales in 18 cities near 11 U.S. university campuses (March 2023 to March 2026), with a closer look at Champaign–Urbana.

**Live site: https://bradschalk06-sketch.github.io/campustown-home-sales/**

The site is public and needs no sign-in. GitHub Pages publishes it from the `main` branch.

## Who it is for

- Students, families, faculty and staff deciding where to live near a campus, or comparing college towns before a move.
- Anyone curious about how campus-area housing markets differ in price, size, selling speed and cost of ownership.
- Readers who want to check the numbers. Every figure is computed from the data in the browser, the rules are stated on the page, and independent checks are included in this repository.

## How to use it

1. **Start with the header.** The "Key questions" links jump straight to Q1–Q10, and the "Explore" links go to the tools.
2. **Narrow the market** with the **Filters** panel in the Market overview: campus area or city, year, bedrooms, sale price, miles to campus (drag the slider or type values) and home features (garage, basement, fireplace: Any, Yes, No or Unknown). The key figures, monthly and price charts, map, comparison and Property Explorer all follow. On a phone, tap **Show filters**.
3. **Use the map** in the same section. Select a campus area to filter the page and zoom in, then a city. Or choose from the list under the map.
4. **Compare two markets** side by side: two campus areas or two cities.
5. **Read the benchmarks (Q1–Q6).** These always use the full dataset, so the filters don't change them. Each has a written answer, a chart and an expandable table of every value. The Campus area scorecard closes the section.
6. **Explore the market (Q7–Q10).** Each question has its own settings, and its answer, chart and table recalculate as they change.
7. **Search individual sales** in the Property Explorer, sort by any column and download the results as CSV.
8. **Share a view.** Every filter and question setting is saved in the page address. **Copy link** copies it, and opening the link restores the same view.
9. Switch between **light and dark** mode with the sun/moon button.

## Key features

| Feature | Where |
|---|---|
| Filters with live key figures (median price, number of sales, $/sq ft, days on market) | Market overview |
| Map filter: 11 campus areas and 18 cities, with a list alternative | Market overview |
| Range slider with synchronized minimum and maximum inputs (miles to campus) | Filters panel |
| Home-feature filter (garage, basement, fireplace; a blank counts as Unknown) | Filters panel |
| Shareable links for every setting | Copy link; the page address |
| Side-by-side comparison of two campus areas or two cities | Compare two markets |
| Sortable tables with direction icons and spoken labels | Campus area scorecard, Property Explorer |
| Phone, tablet and desktop layouts with no sideways scrolling | Whole site |
| Light and dark modes | Top bar |
| Data and methods, with the dataset citation | Methodology |
| Graded questions Q1–Q6 (full dataset) and Q7–Q10 (visitor settings) | Sections 03 and 04 |
| Insights: P1 data quality and P2 working with a coding agent | Section 07 |

### Benchmark answers (Q1–Q6, full dataset)

| | Answer |
|---|---|
| Q1 | Davis, CA has the highest median sale price, $889,000. |
| Q2 | Athens, GA: its mean ($491,377) is 32.8% above its median ($370,000), using all rows. Most of the gap comes from one $81,510,000 sale. |
| Q3 | Three cities change rank by mean price once the price range applies: Athens, GA (9th → 11th), Madison, WI (10th → 9th) and State College, PA (11th → 10th). |
| Q4 | Largest increase from 2024 to 2025: University of Illinois Urbana-Champaign, +7.6%. Decreases: UNC Chapel Hill (−4.6%) and UC Davis (−1.7%). |
| Q5 | Slowest: University of Georgia, 27.0 days. Four areas tie for fastest at 7.0 days: Illinois, Michigan, Virginia and Wisconsin–Madison. |
| Q6 | Highest tax burden: Illinois, 1.93% of sale price. Lowest: Purdue, 0.63%. |

Q7–Q10 depend on the visitor's settings. The site computes them live.

## Data notes

**Source file.** The site reads `data/site_sales.csv`, made by `scripts/build_site_data.py` from `data/college_town_home_sales.csv`. It has **all 35,442 rows** and 21 of the 34 columns, with values unchanged and blanks kept blank. The **five original dataset files are unchanged**. All calculations run in the browser (`js/calc.js` for Q1–Q10), so no figure is typed in by hand.

**Rules**, following `docs/data_description_sheet.md`:

1. **Price range.** Statistics use sales from **$10,000 to $5,000,000, inclusive**. That excludes 40 sales below $10,000 (one at $0) and 31 above $5,000,000 (up to $81,510,000), leaving **35,371** sales. Q2, the first ranking in Q3, and Q9 use every row, as those questions require. The range is an analytical choice, not a judgment that the excluded sales are invalid. The **Insights** section (P1) shows what it changes.
2. **Days on market** = contract date − list date, only when both exist. **A missing date is never treated as zero.** 28,028 sales in the range qualify. Coverage is shown beside each figure.
3. **Price per square foot** uses only sales with living area above 0 (34,871).
4. **`listing_id` is the key.** Nothing is deduplicated by address: condo units share addresses.
5. **`home_type` is not used.** It labels nearly every sale, condos included, as single family.
6. **Missing home features** (blank garage, basement or fireplace values) are **Unknown**, never No.
7. **Q6 tax burden** = total annual tax ÷ total sale price, using sales with a tax above $0 and below 10% of the price.
8. **Ties** report every tied winner. **Ranges are inclusive.** Values are **rounded only for display**.
9. **Map positions** are the median latitude and longitude of each city's or campus area's sales (documented in the data description sheet). State outlines come from the Census Bureau via the public-domain `us-atlas` package.

## Verifying the figures

Every graded answer is checked against **independent calculations that don't use the site's code**:

| Check | What it compares | Result |
|---|---|---|
| `scripts/verify_part2.py` | Q1–Q10 and 31 visitor-input cases: the site's `js/calc.js` against pandas on the original CSV and SQL on the SQLite copy | All match |
| `scripts/check_benchmarks_display.py` | All 279 values shown in Q1–Q6, the named winners and the Q2 explanation, read from the page, against pandas | All match |
| `scripts/check_interactive.py` | Q7–Q10 over 33 input sets, including boundaries, ties of up to four, empty results and invalid inputs | 53 of 53 pass |
| `scripts/check_filters.py` | 18 filter settings and combinations against pandas; slider sync; Unknown vs No; conflicts; links reopened in a fresh browser session | 56 of 56 pass |
| `scripts/check_map_compare.py` | Map counts and all comparison values against pandas; map selection by click, keyboard, menu and link | 25 of 25 pass |
| `scripts/check_design_round2.py` | Scorecard values (99) against pandas; accessible sorting; map list; comparison table roles; Q10 median line | 26 of 26 pass |
| `scripts/check_insights.py` | P1 text and table against pandas, headline means against SQL; P1 and P2 length | 7 of 7 pass |
| `scripts/verify_stats.py` | Part 1 overview figures against SQL on the SQLite copy | All match |

The checks were themselves tested. A $1 change to the price cap made `verify_part2.py` report 19 differences, and whole-number rounding of days on market made the Q1–Q6 display check report 11.

**To rerun the checks**, from the repository root (Python 3 with pandas; the browser checks also need Playwright and Chrome):

```bash
python3 scripts/verify_part2.py           # calculations: pandas + SQL vs js/calc.js
python3 -m http.server 8765 &             # then the browser checks:
python3 scripts/check_benchmarks_display.py
python3 scripts/check_interactive.py
python3 scripts/check_filters.py
python3 scripts/check_map_compare.py
python3 scripts/check_design_round2.py
python3 scripts/check_insights.py
```

**Without installing anything:** open `data/college_town_home_sales.xlsx` in Excel, filter `sale_price` to 10,000–5,000,000 (35,371 rows; `=MEDIAN()` gives 410,000), then filter `city` to Davis: the median is 889,000, the Q1 answer.

## How it was built

- Plain **HTML, CSS and JavaScript** with no build step: `index.html`, `css/styles.css` and the modules in `js/`.
- Libraries are saved in `vendor/` with their licenses, so the site needs no outside service: **Chart.js 4.4.1** (charts), **Papa Parse 5.4.1** (CSV), **d3-geo**, **d3-array** and **topojson-client** (map), and the **us-atlas** state outlines.
- Fonts: **Source Serif 4** and **Inter** (SIL Open Font License), served from `fonts/`.
- All paths are relative, and `.github/workflows/pages.yml` publishes the repository on every push to `main`.

| Path | What it is |
|---|---|
| `index.html`, `css/styles.css` | The page and its design system (light and dark tokens) |
| `js/calc.js` | Calculations for Q1–Q10, shared by the page and the checks |
| `js/app.js` | Loading, overview, scorecard, Champaign–Urbana spotlight, Property Explorer |
| `js/filters.js`, `js/map.js`, `js/compare.js` | Shared filters and links; map filter; two-market comparison |
| `js/benchmarks.js`, `js/interactive.js`, `js/insights.js` | Q1–Q6; Q7–Q10; Insights (P1) |
| `data/site_sales.csv` | Made by `scripts/build_site_data.py`: all rows, 21 columns |
| `data/college_town_home_sales.*` | The five original dataset files, unchanged |
| `scripts/` | Data build script and the verification checks above |
| `docs/` | Data description sheet, Part 2 instructions, and screenshots from every review round |
| `vendor/`, `fonts/` | Third-party code, map outlines and fonts, with licenses |
| `AGENT_LOG.md` | Session-by-session log of the coding-agent work |

## Development process and coding-agent workflow

The site was built with **Claude Code on the web, Anthropic's AI coding agent (model: Claude Opus 5.5)**, in a single session (https://claude.ai/code/session_01PVPF22P7nE5y6S3KPRJ9Ua) working in a cloud workspace connected to this repository. Every agent commit carries the platform's attribution trailer, `Co-Authored-By: Claude Opus 5.5`. The workflow was the same for every stage:

1. **Plan first.** The agent read `AGENTS.md`, the data description sheet and the assignment, then proposed a plan. Nothing large was built before the plan was approved.
2. **One feature branch and pull request per stage.** The agent never committed to `main`.
3. **Checks before review.** Each pull request came with independent checks (pandas and SQL, and browser tests), desktop, tablet and phone screenshots in both themes, and a list of problems found and fixed.
4. **Human review and merge.** I reviewed every pull request, asked for changes or made decisions (for example the Q2 median recalculation, folding the University Comparison into Q1–Q6, and accessibility requirements), and merged it myself.
5. **Log.** Every session is recorded in `AGENT_LOG.md` with the prompts used.

| PR | Stage |
|---|---|
| #1 | Part 1 dashboard |
| #2 | Editorial revision to a neutral, public-facing voice |
| #3 | Part 2 data foundation: Q1–Q10 calculations and independent checks |
| #4 | **Design round 1:** typography, color system, light/dark mode |
| #5 | Q1–Q6 benchmarks |
| #6 | Shared filters, range slider, home features, shareable links (and the Q2 median correction) |
| #7 | Map filter and side-by-side comparison |
| #8 | Q7–Q10 interactive questions |
| #9 | **Design round 2:** consolidated scorecard, accessible sorting, map list, navigation |
| #10 | Insights (P1, P2), methodology and this README |
| #11 | **Design round 3:** final chart polish (axis titles, phone labels), explorer table fit, toggle accessibility, skip link; full rubric audit in `docs/RUBRIC_AUDIT.md` |

Screenshots from each review round are in `docs/screenshots/`.

## Citation

College-town home sales dataset, version 1.0 (2026). University of Illinois-Deloitte Foundation Center for Business Emerging Technologies. Data collected March 2026.
