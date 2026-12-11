# Final rubric audit (140 points)

Audit of the site against `docs/BDI475_Part2_Assignment_Instructions.md`. It was prepared during design round 3 (PR #11) on December 11, 2026.

Each item is marked as one of the following:

- **Satisfied:** the requirement is met, and the evidence is listed.
- **Partial:** the requirement is met only in part.
- **Pending (author):** the requirement needs an action that only the repository owner can take.

Point values come from the assignment. The audit records evidence. It does not award a grade.

## Summary

| Area | Points | Status |
|---|---:|---|
| Q1–Q10 answers and charts | 50 | Satisfied |
| Insights P1 and P2 | 10 | Satisfied |
| 10 required interactive features | 50 | Satisfied |
| Design and polish (three reviewable rounds) | 20 | Satisfied once PR #11 is merged |
| Repository and submission | 10 | Satisfied in the repository; the Canvas entry and session-link sharing are pending (author) |

There are no missing items. Three items wait on the repository owner:

1. **Merge PR #11.** This puts the design round 3 commit on `main` and deploys it.
2. **Enable sharing for the Claude Code session link.** Then open it in a private window to confirm it loads.
3. **Submit the Canvas text entry.** It is in the PR #11 description and at the end of this file.

An optional fourth item: add a one-line repository description in the GitHub About box. The site URL is already set there. The description is currently empty, and the assignment does not require one.

## 1. Q1–Q10 (50 points): satisfied

| Item | Evidence |
|---|---|
| Q1–Q6 use the full dataset and ignore page filters | `check_benchmarks_display.py` changes 8 filter controls and the theme. The Q1–Q6 values stay unchanged. |
| Q1 | Davis, CA has the highest median at $889,000. Shown as a horizontal bar chart with a value table. |
| Q2 | Athens, GA has the largest gap at 32.8%: mean $491,377, median $370,000. The answer explains the $81,510,000 sale. Without that sale the mean is $462,575, the median stays at $370,000 and the gap falls to 25.0%. Shown as a dot chart. |
| Q3 | The rank changes are Athens 9→11, Madison 10→9 and State College 11→10. Shown as a slope chart. |
| Q4 | UIUC rose 7.6% ($245,000 → $263,500). The only decreases were UNC (−4.6%) and UC Davis (−1.7%). Shown as a diverging bar chart. |
| Q5 | Georgia is the slowest at 27.0 days. Four areas tie for fastest at 7.0 days, and all four are reported. Shown as a lollipop chart. |
| Q6 | Illinois has the highest tax burden at 1.93% and Purdue the lowest at 0.63%. The figures use 34,683 rows, with 688 excluded. Shown as a column chart. |
| Q7–Q10 have their own inputs; the answers and charts update | `check_interactive.py` passes 53 of 53 checks. They cover 31 input cases, error messages for invalid input, empty results, ties and the Q10 median line. |
| Calculations match independent methods | `verify_part2.py` checks `js/calc.js` against pandas on the original CSV and against SQL on the SQLite copy, for Q1–Q10 and 31 visitor-input cases. All checks pass. |
| At least 3 chart types | 7 types are used: horizontal bar, dot, slope, diverging bar, lollipop, column and histogram. The Methodology section lists them. |
| Rounding and rules | Prices are shown in whole dollars, percentages and days to one decimal, tax burden to two decimals and Q10 miles to two decimals. Ranges are inclusive, medians are used throughout, and ties list every winner. |

## 2. Insights (10 points): satisfied

| Item | Evidence |
|---|---|
| Section titled exactly "Insights" | `#insights` heading. Checked by `check_insights.py`. |
| P1: 150–300 words, with a chart or table | 235 words, with a chart and a 10-row table computed live. The figures are checked against pandas and SQL (`check_insights.py`, 8 of 8). |
| P2: 150–300 words, with a chart or table | 272 words, with a 6-row table, "How problems were caught". The text is final, with no draft label. |

## 3. Ten required features (50 points): satisfied

| # | Feature | Evidence |
|---|---|---|
| 1 | Filters and key numbers | The filter panel covers campus area or city, year, bedrooms and price. The KPI tiles update with the filters, and an empty state appears when nothing matches. `check_filters.py` passes 56 of 56. |
| 2 | Map filter | An SVG map of the US with a marker for each area. Clicking a marker filters the page and zooms in to that area's sales. It includes a "Back to all areas" button and an accessible location list. `check_map_compare.py` passes 25 of 25. |
| 3 | Range slider with min/max inputs | A dual slider for miles to campus, with linked minimum and maximum number boxes. The price filter also has min/max inputs. |
| 4 | Home-feature filter | Garage, basement and fireplace each offer Any, Yes, No and Unknown. A blank value counts as Unknown, never as No. |
| 5 | Shareable URL | Filters, the comparison, the Q7–Q10 inputs and the explorer settings are all stored in the page address. A "Copy link" button is provided, and opening a shared link restores the view. Tested in `check_filters.py`. |
| 6 | Side-by-side comparison | Compares two campus areas or two cities in a real `<table>` with a caption. It includes a swap button. |
| 7 | Sortable table | Explorer columns are sortable buttons with ▲ ▼ indicators and `aria-sort`. A matching "Sort by" menu is shown on phones. The scorecard table is also sortable. |
| 8 | Responsive, no sideways scrolling on phones | Every suite checks 390 px widths. Design round 3 also checks 360 px, and the explorer table now fits at 820–1,440 px without inner scrolling. |
| 9 | Light and dark modes | The theme is set before first paint and saved in the browser. The charts recolor when the theme changes. `theme_shots` finds no errors and no sideways scrolling at three widths in both themes. |
| 10 | Data and methods | The Methodology section states the $10,000–$5,000,000 price range and its exceptions, defines days on market (contract minus list date, only when both dates exist), explains how missing data is handled, lists the chart types and cites the dataset. |

## 4. Design and polish (20 points): satisfied once PR #11 is merged

| Item | Evidence |
|---|---|
| Round 1 | `bbd226e`, "Design round 1: typography, color system and light/dark mode" (PR #4, Dec 1). |
| Round 2 | `e71d988`, "Design round 2: consolidated scorecard, accessible sorting, map list, navigation" (PR #9, Dec 11). |
| Round 3 | "Design round 3: …" (PR #11, this PR). |
| Round 3 changes | Axis titles were added to the overview trend chart and price distribution chart, to the Champaign–Urbana days-on-market chart and to the all-cities chart. The x-axis title changes with the chosen measure. Chart labels on phones no longer overlap. A tooltip title was added. The explorer table fits at tablet and desktop widths and becomes cards below 900 px. The comparison and city-measure toggles now use `aria-pressed` instead of incomplete tab roles. A skip link was added, along with a `<noscript>` notice and a link to the source code in the footer. |
| Screenshots | `docs/screenshots/design-round-1/`, `design-round-2/` and `design-round-3/`. Round 3 covers desktop, tablet and phone, in light and dark. |

## 5. Repository and submission (10 points)

| Item | Status | Evidence |
|---|---|---|
| Public repository | Satisfied | The visibility is public. |
| Site URL in the About box | Satisfied | Homepage is `https://bradschalk06-sketch.github.io/campustown-home-sales/`. |
| GitHub Pages deployment | Satisfied | `.github/workflows/pages.yml` deploys `main`. The last run, for `f8f04e9`, succeeded. |
| Multiple genuine commits | Satisfied | More than 20 commits across PRs #1–#11, each scoped to one feature. |
| README: audience, usage, features, live link, how it was built and the agent used | Satisfied | `README.md`. It names Claude Code on the web (model: Claude Opus 5.5) and gives the session link. |
| No "Start here" template text | Satisfied | A search of the repository finds none. |
| Original datasets unchanged | Satisfied | The five `data/college_town_home_sales.*` files are untouched. The derived `data/site_sales.csv` is built by `scripts/build_site_data.py`. |
| Canvas text entry | Pending (author) | The text is below. Enable session sharing first. |

## Accessibility and navigation (cross-cutting)

- **Navigation:** a skip link, landmark sections and a sticky nav that collapses into a Menu button below 1,200 px. The hero has jump links to Q1–Q10 and every section. `check_design_round2.py` confirms that every link has a target.
- **Labels and status:** every input has a label. Errors are announced with `role="alert"`. The loading state uses `role="status"`.
- **Tables:** they have captions and column scopes. On phones the column headers are hidden visually but stay available to screen readers.
- **Controls:** toggle buttons use `aria-pressed`. The map has a text list of locations.

## Test results (design round 3)

| Suite | Result |
|---|---|
| `scripts/check_insights.py` | 8 passed, 0 failed |
| `scripts/check_design_round2.py` | 26 passed, 0 failed |
| `scripts/check_interactive.py` | 53 passed, 0 failed |
| `scripts/check_map_compare.py` | 25 passed, 0 failed |
| `scripts/check_filters.py` | 56 passed, 0 failed |
| `scripts/check_benchmarks_display.py` | All display checks passed |
| `scripts/verify_part2.py` | All checks passed: pandas, SQL and `calc.js` agree |
| `scripts/verify_stats.py` | Passed |
| Theme sweep, 1,440 / 820 / 390 px, light and dark | No sideways scrolling, no JavaScript errors |

## Canvas submission text

```
https://github.com/bradschalk06-sketch/campustown-home-sales
https://bradschalk06-sketch.github.io/campustown-home-sales/
Claude Code on the web, Claude Opus 5.5
https://claude.ai/code/session_01PVPF22P7nE5y6S3KPRJ9Ua
```
