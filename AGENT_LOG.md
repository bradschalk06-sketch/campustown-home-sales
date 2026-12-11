# Agent log

Add a dated entry each time you work with your AI coding agent, with the newest entry at the bottom. Each entry records what you asked the agent, what it produced, and what you checked or changed. Paste your key prompts in exactly as you typed them. Include at least one time the agent got something wrong, and how you caught it.

Copy this outline for each entry:

```markdown
## YYYY-MM-DD: What you worked on

- **Asked:** "Paste your prompt here."
- **Agent produced:** What it made or changed.
- **Checked or changed:** How you checked it, and what you fixed.
```

---

## 2026-11-17: Inspecting the starter and planning the Campus Housing Explorer

- **Agent:** Claude (Anthropic), in a cloud workspace with access to this repository.
- **Asked** (excerpt from my project brief; the full brief also listed the four site features, the dataset rules and the GitHub requirements): "Build and publish a polished, interactive, public website using the provided dataset containing 35,442 home sales near 11 university campuses. … Create a professional, modern housing-market analytics dashboard. It should look like a polished real-estate research platform rather than a basic school project. … First, inspect the repository and tell me your implementation plan. Then proceed with the work, following the repository's approval requirements."
- **Agent produced:** Its first step tried to attach the professor's starter repository (`uidfc-business-emerging-technologies/campustown-home-sales-starter`) instead of my own copy.
- **Checked or changed:** **The agent got this wrong, and I caught it.** I rejected the request and redirected it: "I've created my own public GitHub repository from the course template. My repository: https://github.com/bradschalk06-sketch/campustown-home-sales Please use MY repository for all development, commits, branches, and pull requests. Do not attempt to modify the professor's original starter repository. Read AGENTS.md and docs/data_description_sheet.md in my repository before making changes."
- **Agent produced (after the fix):** It cloned my repository and read `AGENTS.md`, `docs/data_description_sheet.md`, the README and the Pages workflow. Then it proposed a plan and waited for approval, as `AGENTS.md` requires before a large change. The plan covered:
  - a price rule ($10K–$5M)
  - $/sq ft only where living area > 0
  - days on market = contract − list date, with no blank treated as 0
  - `listing_id` as the key
  - no use of `home_type`
  - a script that makes a smaller CSV
  - plain HTML/CSS/JS with Chart.js
  - a `dashboard` branch and pull request

## 2026-11-17: Building, testing and verifying the dashboard

- **Asked:** "I approve your implementation plan. I've already enabled GitHub Pages with GitHub Actions. Please proceed with building the complete Campus Housing Explorer dashboard in my repository. Keep the proposed data-cleaning rules, preserve all original dataset files, and prioritize a polished, professional website with fully functional interactive features. Work on the `dashboard` branch and open a pull request when finished. Verify the calculations carefully and complete the README and AGENT_LOG.md."
- **Agent produced:**
  - `scripts/build_site_data.py` makes `data/site_sales.csv`: all 35,442 rows, 15 columns, values unchanged. Rerunning it gives a byte-identical file (same MD5).
  - `index.html`, `css/styles.css` and `js/app.js` are the dashboard: Market Overview with university/city filters and four KPIs; a University Comparison chart with a metric toggle, a volume chart and a sortable scorecard, with UIUC in orange; the Champaign–Urbana Spotlight; a Property Explorer with search, six filters, sorting, paging and CSV download; and a Methodology section whose counts are computed live.
  - `vendor/` holds local copies of Chart.js 4.4.1 and Papa Parse 5.4.1, with their MIT licenses.
  - `scripts/verify_stats.sql` and `scripts/verify_stats.py` are an independent SQL check against the SQLite copy of the data.
  - The README was rewritten and this log entry added.
- **Checked:**
  - The site was loaded in headless Chrome at 1440 px and 390 px wide, with no JavaScript errors. Every filter, toggle, sort, the pager, the "include excluded sales" checkbox and the CSV download were exercised by script.
  - The figures were compared with SQL on the SQLite file and with pandas: analysis-set count 35,371, median price $410,000, median $/sq ft $211.92, median days on market 11 (n = 28,028), all 11 university medians, the Champaign, Urbana and Savoy figures, and an explorer filter result of 159 rows. All matched. The table is in the README.
  - Searching "456 E Beaver" in the explorer returns all 10 condo units, so nothing was deduplicated by address. That matches the data description sheet.
  - `git diff` confirms the five original dataset files are unchanged.
- **Mistakes the agent caught and fixed during testing:**
  - The Spotlight summary first read "ranks 1st-lowest." It was spotted in a screenshot and rewritten to "is the lowest of the 11."
  - The scorecard table was wider than the card on a desktop screen and cut off its last column. The headings now wrap.
  - On phones, the explorer table needed sideways scrolling. Rows now turn into cards on narrow screens.
  - The day-range labels on the days-on-market chart were tilted and hard to read. They were shortened.
  - The short-money formatter would have shown $10,000,000 as "$1M". It was fixed before release, although no sale in the analysis set goes above $5M.

2026-11-17: Final website review and deployment

Asked: I asked Claude to build an interactive housing-market dashboard using the college-town home sales dataset and publish the changes through GitHub.

Agent produced: Claude created the Campus Housing Explorer dashboard, including market statistics, university comparisons, a Champaign–Urbana spotlight, a property explorer, and documentation.

Checked or changed: I reviewed the completed dashboard, merged Pull Request #1 into the main branch, enabled GitHub Pages, and opened the published website to verify that the dashboard loaded correctly. I also added the public website URL to the repository's About section. Earlier, I caught that Claude was attempting to connect to the professor's starter repository rather than my own and redirected it to the correct repository.

## 2026-11-17: Editorial revision of the website's wording

- **Asked:** "Please revise the wording throughout the Campus Housing Explorer website to ensure it reads like a professional, public-facing real estate analytics platform. Most importantly, the website should speak to its visitors, not to me as the person who commissioned or developed it." The prompt also gave eight guidelines: a neutral third-person editorial voice; no references to coding or the development process; no direct address such as "your browser"; writing for a general audience; a concise Methodology without file names or scripts; keeping every figure, threshold and caveat, and describing the $10,000–$5,000,000 range as an analytical filtering choice rather than proof that excluded sales are invalid; reviewing headings, captions, tooltips, filters and the Property Explorer; and keeping the six Methodology cards and the design. It ended: "Do not change any calculations, underlying data, charts, interactive functionality, layout, or styling. This is strictly an editorial revision."
- **Agent produced:** Text-only edits to `index.html` and to the display strings in `js/app.js`:
  - The Methodology was rewritten as "About the data and methods," with no file names, column names or code. It explains why medians are used, and the six cards are kept.
  - "Price rule" became "Price range." It is described as an analytical choice that "does not imply that the excluded transactions are invalid."
  - "Outside price rule" became "Outside analysis range" in the KPI notes, the explorer tag, the explorer summary and the checkbox.
  - Instructions such as "Hover a bar," "Click a column heading," "Search…" and "Try widening…" were rewritten in a neutral voice. The "DOM coverage" heading was spelled out.
  - The footer no longer credits programming libraries. Their licenses remain in `vendor/`.
- **Checked:**
  - The page was reloaded at desktop and phone widths with no errors.
  - Every KPI, the university scorecard, the Champaign–Urbana cards, the Methodology counts and the explorer test (159 sales) show the same values as before the revision.
  - `git diff` shows only text changes, with no changes to calculations, data, CSS or layout.

## 2026-12-01: Part 2 planning and the data and calculation foundation (PR A)

- **Asked:** "Let's officially begin Part 2 of the BD! 475 College-Town Home Sales final project. … First, create a detailed implementation plan that maps every graded question (Q1–Q10), both insights, and all 10 required interactive features to specific website components. … Begin with the implementation plan and a proposed first development phase. Wait for my approval before making major changes."
- **Agent produced, at first:** Nothing it could act on. The Part 2 instructions weren't attached or in the repository, and the agent couldn't reach Google Drive. It asked for the file instead of guessing at the questions. I told it to look in GitHub. It searched my repository, its wiki and issues, and the professor's starter (read-only), and found nothing there either. I then added the assignment instructions to the repository as `BDI475_Part2_Assignment_Instructions.md`, and the agent pulled them.
- **Agent produced, after reading the instructions:**
  - A gap analysis against all 140 points and a plan for 9 pull requests. I approved it with "approve."
  - Its preview of the data found two things the plan had to allow for: a four-way tie for the fastest median days on market in Q5, and two campus areas with price decreases in Q4.
- **PR A (`part2-data-foundation`):**
  - `scripts/build_site_data.py` now adds the tax, garage, basement, fireplace, latitude and longitude columns to `data/site_sales.csv`. All 35,442 rows are kept, and every value matches the original text exactly.
  - New `js/calc.js` holds one function per question, with tie handling and inclusive ranges, and the $10K–$5M scope applied where the rules require it.
  - New `scripts/verify_part2.py` and `scripts/run_calc.js` form the independent check.
  - The data description sheet has a new section with the derived city map positions.
  - The instructions file moved to `docs/`.
- **Checked:**
  - `verify_part2.py` compares the site's code with pandas on the original CSV and with SQL on the SQLite file, for Q1–Q10 and 31 visitor-input cases, including impossible ranges, a $0 budget, 0 bedrooms and a year with no data. Everything matched.
  - To prove the check works, the agent temporarily set the price cap to $4,999,999. The check reported 19 differences and failed, and the agent then restored the code.
  - The existing site still loads with the expanded file and shows the same numbers.
  - The five original dataset files are unchanged.
- **Deviation from the approved plan:** the plan called for a second file, `site_sales_v2.csv`. The agent extended the existing `site_sales.csv` instead, to avoid a near-duplicate 5 MB file. It said so in the PR.

## 2026-12-01: Design round 1, typography, color system and light/dark mode (PR B)

- **Asked:** "PR A is approved and merged. The calculation foundation looks good. Please proceed with PR B, the first design round, as planned. Maintain the existing professional housing-research aesthetic, introduce a consistent color and typography system, and implement a fully functional light/dark mode toggle. Make sure charts, text, tables, filters, and eventually the interactive map will remain readable in both themes. Keep this as a separate, reviewable pull request. Do not merge it until we've reviewed the implementation and desktop/mobile screenshots."
- **Agent produced:**
  - **Typography:** Source Serif 4 for page headings and Inter for interface text and figures. Both are free, open-source Google Fonts, stored in `fonts/` with their licenses.
  - **Color system:** the stylesheet now uses named color variables throughout, with a dark version of each, so every component switches theme together.
  - **Theme toggle:** a sun/moon button in the top bar. The first visit follows the device setting, the visitor's choice is remembered, and the theme is set before the page draws so it never flashes the wrong colors.
  - **Charts:** they read their colors from the theme and redraw when it changes.
  - **Map:** color variables for the markers are already defined for PR E.
  - **Screenshots:** saved in `docs/screenshots/design-round-1/`.
- **Checked:**
  - Headless Chrome at desktop (1440 px), tablet (820 px) and phone (390 px) widths, in both themes, with no JavaScript errors and no sideways page scrolling.
  - Both font files load, and their status reads "loaded."
  - Clicking the toggle changes the page, the charts and the button's label; the choice survives a reload; clicking again restores light mode.
  - Every number on the page is unchanged.
- **Fixed during review:** on a phone, the site name wrapped onto two lines once the toggle button was added, and in dark mode the hero band blended into the page below it. Both were fixed before the pull request.

## 2026-12-01: Graded questions Q1–Q6, the Market benchmarks section (PR C)

- **Asked:** "PR B is approved. Proceed with PR C after the merge. Focus on implementing all six fixed graded questions (Q1–Q6), with exact written answers and supporting visualizations." The prompt also required: following the assignment's numerical, filtering and rounding rules precisely; Q1–Q6 never changing with dashboard filters; showing all cities or campus areas; reporting every tied winner; varied chart types with polished titles, axes, formatted numbers and tooltips; highlighting the answers; both themes; keeping the existing dashboard; correcting the README's outdated "15 columns"; testing at desktop and mobile widths; and checking the displayed numbers against PR A's calculations.
- **Agent produced:**
  - A new "Market benchmarks" section with one card per question. Each card has the question, a written answer built from the computed numbers, the rule it uses, a chart, and an expandable table of every value.
  - Six chart types: horizontal bars (Q1), a mean-vs-median dot chart (Q2), a rank slope chart (Q3), a bar chart that splits increases from decreases (Q4), a lollipop chart (Q5) and columns (Q6, which switch to horizontal bars on phones).
  - Answers are highlighted in orange (highest, largest, slowest) and teal (lowest, decreases, fastest), with a key on every chart.
  - Q5 names all four campus areas tied for fastest at 7.0 days.
  - The Q2 explanation is computed from the data: a single $81,510,000 sale is the main cause. Without it, Athens's gap would fall to 25.0%, below Charlottesville's 29.3%.
  - New files `js/benchmarks.js` and `scripts/check_benchmarks_display.py`. The README now says 21 columns.
- **Checked:**
  - The browser check compared all 279 displayed values and the leaders named in all six answers with pandas on the original CSV. All matched.
  - Q1–Q6 text stayed identical after changing 9 filter controls and the theme.
  - The value tables fit on a 390 px phone without sideways scrolling.
  - To test the check itself, the agent switched Q5 to whole-number days. The check reported 11 differences and failed, and the code was then restored.
  - `verify_part2.py` still passes, and the Part 1 sections still show the same numbers.
- **Mistakes the agent caught in its own screenshots and fixed before opening the PR:**
  - In Q3, the vertical axis title was drawn on top of the city names.
  - In Q6, the slanted campus names collided on desktop and were unreadable on phones.
  - On phones, the bold value labels at the end of the longest bars in Q1 and Q5 were cut off.
  - On phones, "Wisconsin–Madison" was clipped in Q5.
  - In Q2, a comma was missing from the explanation.
  - The first screenshots had the sticky top bar covering the cards. That was a problem with how they were captured, not with the page.

## 2026-12-01: Shared page filters and shareable links (PR D)

- **Asked:** "PR C is approved. Proceed with PR D after the merge. Focus on implementing the complete shared filtering system required by Part 2. Include campus/city, year, bedroom count, and price range filters; a miles-to-campus range filter with synchronized draggable slider and minimum/maximum number inputs; the home-feature filter with Any, Yes, No, and Unknown; and shareable URLs that restore the visitor's settings." The prompt also required: Q1–Q6 unaffected; an architecture ready for Q7–Q10; keeping exact bedrooms (Q7) separate from minimum bedrooms (Q10); missing features shown as Unknown, never No; clear handling of empty results and conflicting minimums and maximums; desktop, mobile, light and dark; and testing shared links in a fresh browser session. I also asked: "please check whether the Q2 explanation should recompute the median when hypothetically removing the highest-priced sale." I decided the University Comparison will be consolidated with Q4–Q6 in a later layout round.
- **Agent produced:**
  - **Q2 fix (its own commit):** the answer was yes. The explanation had compared the reduced mean with the original median. It now recomputes both. Athens's median stays at $370,000 without the $81.5M sale, so the published figures didn't change, and the display check now verifies them.
  - **`js/filters.js`:** one filter state for the page. It covers:
    - campus area or city
    - year
    - bedrooms (exact, or 5 or more)
    - sale price minimum and maximum
    - miles to campus, with a two-thumb slider and min/max number boxes kept in sync
    - garage, basement and fireplace, each Any / Yes / No / Unknown, with the counts shown and blanks counted as Unknown

    It also provides removable filter chips, Reset all, and Copy link. Every setting is saved in the page address.
  - **Property Explorer:** it now follows these filters and dropped its duplicate controls. Its search, sort and "include outside range" settings travel in the link through the same mechanism Q7–Q10 will use.
  - **Empty results:** the overview and the explorer explain why there are no results, including when a minimum is above its maximum.
  - **Phones:** the filter panel folds behind a "Show filters" button, and opens automatically when a shared link carries filters.
- **Checked:**
  - New `scripts/check_filters.py` with 56 checks. It compares 18 filter settings and combinations with pandas on the original CSV (sales, median price and explorer count all matched), and covers:
    - slider and number-box sync in both directions, and that the thumbs can't cross
    - that "Unknown" (14,226 basements) stays separate from "No" (5,924)
    - both kinds of conflicting range
    - hand-written and invalid links
    - Q1–Q6 unchanged
    - the phone layout
  - Shared links were reopened in a brand-new browser profile, and every control and the first explorer rows came back identical.
  - The Q1–Q6 display check and `verify_part2.py` still pass. Both themes were checked at desktop, tablet and phone widths.
- **Mistakes the agent's tests caught:**
  - The first link test failed. The filter module rewrote the page address on startup, which deleted the explorer's search and sort settings before the explorer could read them. It was fixed by reading from a copy of the original address. A further test now confirms the reopened page keeps the complete link in its address bar.
  - On phones, the screenshots showed the home-feature dropdowns cut off ("Unknow") and a missing space in "Hide filters (7)". Both were fixed.

## 2026-12-11: Map filter and side-by-side comparison (PR E)

- **Asked:** "ok lets keep going from where we left off". This picks up the approved plan at PR E after a ten-day break, with four days left before the deadline.
- **Agent produced:**
  - **Map: a change from the approved plan.** The plan called for map tiles from CARTO/OpenStreetMap. Both services are blocked in the agent's test environment, so it couldn't verify or screenshot a tile map. It built a self-contained SVG map instead: Census state outlines (public-domain `us-atlas`) drawn with d3-geo, with no outside map service.
  - **National view:** one marker per campus area, sized by the sales matching the other filters. Clicking or pressing Enter on a marker sets the campus-area filter and zooms in.
  - **Zoomed view:** every matching sale is drawn as a faint dot, with a marker for each city and a scale bar. Clicking a city sets the city filter; clicking it again, or using "All campus areas," widens the view. The map also follows the filter menu, chips, reset and shared links.
  - **New "Compare two markets" section:** two campus areas or two cities side by side on six measures (sales, median price, $/sq ft, days on market, living area, miles to campus), with paired bars and a "Difference" column.
  - **Comparison behavior:** it respects the page filters except campus area or city, offers a swap button, explains identical or empty selections, and is saved in the shareable link.
  - **Navigation:** the menu now collapses below 1,200 px, because eight links overflowed on laptop-width screens.
- **Checked:**
  - New `scripts/check_map_compare.py`, 25 checks, all passing:
    - marker counts against pandas, with and without other filters
    - map clicks, keyboard selection, the filter menu moving the map, and shared links opening zoomed in
    - all 12 comparison values against pandas, for campus areas, for cities, and with page filters
    - swap, identical and empty selections
    - the comparison restored from a shared link in a fresh browser session
  - The filter, Q1–Q6 and calculation checks still pass. Both themes were checked at desktop, tablet and phone widths.
- **Mistakes the agent caught and fixed:**
  - The zoomed map was nearly empty, with markers and text too small. Sizes were calculated from the map's width, but large screens are limited by its height. Fixed, and the plotted sales now give the view context.
  - On phones, national markers overlapped and the scale bar covered a label.
  - Two test failures came from the test setup: the map skipped 54 outlying sales outside the frame, and one "empty market" filter combination wasn't actually empty. Both tests were corrected.
  - A width sweep showed the navigation overflowing between 880 and 1,180 px.

## 2026-12-11: Interactive graded questions Q7–Q10 (PR F)

- **Asked:** "PR E is approved. Proceed with PR F after the merge. Implement Q7–Q10 as a dedicated Interactive Questions section, with a clearly written answer and an appropriate chart for each question." The prompt spelled out each question's inputs and rules, and required: answers and charts that update on every change; inputs that accept any valid number, not only presets; independence from conflicting page filters; meaningful explanations for empty results; every tied winner; shareable settings; and tests against independent answers, including boundary values, in both themes and on phones. It also asked, for the later design round, for an accessible location list for the map and an accessibility check of the comparison table.
- **Agent produced:**
  - A new section, "04 · Explore the market," built by `js/interactive.js` on top of the `js/calc.js` functions verified in PR A. It uses all rows, so the page filters never apply.
  - **Q7:** a number box for an exact bedroom count, and a bar chart of all 18 cities' medians, with "No sales" shown where a city has none.
  - **Q8:** minimum and maximum price boxes, inclusive and clamped to $10K–$5M, with the clamp stated. A bar chart shows each city's median days on market, using only sales with both dates.
  - **Q9:** a city and a year. A column chart shows January–December, zero months included, from every dated sale with no price range applied.
  - **Q10:** a campus area, a maximum budget and minimum bedrooms. A histogram of distances to campus has a dashed median line.
  - **Ties:** every tied winner is named in the answer and highlighted in the chart and table.
  - **Invalid and empty inputs:** these replace the answer with an explanation and clear the chart, so no misleading statistic is shown.
  - **Shareable:** all eight settings are saved in the link.
- **Checked:**
  - New `scripts/check_interactive.py`, 53 checks, all passing against pandas on the original CSV. It covers 33 sets of inputs, including:
    - ties of three and four winners (Q8 at $200K–$400K; Q9 for Carrboro in 2025)
    - a one-dollar range ($250,000–$250,000)
    - ranges below or above the analysis limits
    - 0, 34 and 35 bedrooms
    - years with no data, and invalid entries
  - The answers are identical with five page filters set, a shared link restores everything in a fresh session, and the tables fit on a phone.
  - All earlier checks still pass, in both themes at every width.
- **Problems found:**
  - The first test run timed out waiting for a value table hidden inside a collapsed section. The test now waits for the table to exist instead.
  - A planned "letters in the year box" test was impossible, because number boxes accept no letters. It was replaced with an empty year and a two-digit year.
  - The question labels first read "your input." They were changed to "adjustable" to keep the site's third-person voice.

## 2026-12-11: Design round 2, layout, navigation and accessibility (PR G)

- **Asked:** "PR F is approved. Proceed with PR G, the second design and layout round, after the merge." The priorities were:
  1. consolidate the University Comparison with Q4–Q6, keeping its interactive chart and sortable scorecard and reducing page length
  2. a phone scorecard without sideways scrolling
  3. clear sort-direction indicators and accessible labels
  4. an accessible campus and city list as an alternative to the map
  5. an accessibility review of the comparison table, including column and row identification
  6. better navigation to Q1–Q10 and the tools
  7. checking that the Q10 median line is accurate at different chart sizes
- **Agent produced:**
  - **Scorecard:** the separate University Comparison section is gone. A single "Campus area scorecard" card at the end of the Q1–Q6 section keeps the chart with a choice of measure (now including Sales) and the sortable table, and gains the Q4 price change and Q6 tax burden columns. The duplicate sales-volume chart was dropped, since the table and the map show those counts.
  - **Tablets and phones:** below 960 px, each campus area becomes a card, and a "Sort campus areas by" menu stays in sync with the heading buttons.
  - **Sortable headings:** in the scorecard and the Property Explorer, every sortable heading is now a button. It shows ↕, ▲ or ▼, its spoken label says the current order and what selecting will do, and the active column carries `aria-sort`. The explorer's "Sort by" menu now adds any order chosen from a heading that it didn't already list.
  - **Map location list:** "Choose a campus area or city from a list" under the map gives all 11 areas and 18 cities as buttons with counts and pressed states, and keeps keyboard focus when the list refreshes.
  - **Comparison:** rebuilt as a real table with a caption, column headers, a row header for each measure and explicit roles. On phones the headers are hidden visually rather than removed, so screen readers still announce them. The explorer table had the same problem on phones and was fixed too.
  - **Navigation:** a "Key questions" strip (Q1–Q10) and an "Explore" strip in the header, shorter menu labels ("Q1–Q6", "Q7–Q10"), and renumbered sections.
  - **Q10 median line:** it is now positioned from the drawn bar instead of the chart's category spacing, which had been slightly off because the bars fill 94% of their space.
  - **Page length:** on phones the explorer shows 10 sales per page instead of 25.
- **Checked:**
  - New `scripts/check_design_round2.py`, 26 checks, all passing:
    - all 99 scorecard values against pandas, including the new Q4 and Q6 columns
    - sort buttons by mouse, keyboard, the phone menu and a shared link
    - map list counts and behavior
    - the comparison table's roles at desktop and phone widths
    - no sideways scrolling at 820, 600 and 390 px
    - the Q10 median line within 0.5 px of its exact position at six widths
    - every navigation link leading to a real target
  - All earlier suites pass: 53, 25 and 56 checks, the Q1–Q6 display check, `verify_part2.py` and `verify_stats.py`. Both themes were checked at desktop, tablet and phone widths.
  - Page height went from 17,440 to 17,430 px on desktop and from 34,249 to 31,312 px on phones.
- **Problems caught along the way:**
  - The first measurement showed the phone page getting longer; this led to the compact three-column scorecard cards and 10 sales per page.
  - On tablets, the scorecard still scrolled sideways, so the card layout now starts at 960 px.
  - The check found phone column headers missing for screen readers, and the explorer's sort menu out of step with its headings.
  - "Graded questions" in the header was assignment language, changed to "Key questions."

## 2026-12-11: Insights, methodology and README (PR H)

- **Asked:** "PR G is approved. Proceed with PR H after the merge. Focus on completing both required Insights (P1 and P2), the methodology, and repository documentation."
  - **P1:** a data-quality issue from the data description sheet, a verified before-and-after example, a chart or table, about 150–300 words.
  - **P2:** a 150–300-word draft comparing the coding agent with pandas, SQL and Jupyter, using real examples (the shareable-link bug, the Q2 median correction, the design reviews), clearly marked as a draft, with no invented experiences and no claim that I ran tests the agent ran.
  - **Also:** a README covering audience, features, usage, the development process and the agent workflow; a methodology with the data rules and citation; and all tests.
  - **Then I added:** "Please emphasize my prior experience developing websites for my portfolio over the summer … I want P2 to communicate that AI coding agents are most useful when the person directing them has enough foundational knowledge to understand and evaluate the work … my preferred approach is combining foundational technical knowledge and independent analytical verification with the development speed of a coding agent." I asked to see the P2 draft before it is published.
- **Agent produced:**
  - **P2 first:** it sent me the P2 wording (271 words) for review before building it in, with four points for me to check.
  - **Insights section (07):**
    - **P1** (235 words) covers data-sheet issue 3, impossible prices. Every figure in its text, table and chart is computed from the data when the page loads: 71 sales outside $10K–$5M; the overall median unchanged at $410,000 while the mean falls from $509,380 to $500,972; Athens's mean $491,377 → $455,639 with its median unchanged; Athens 9th → 11th by mean.
    - **P2** uses my wording, with a "How problems were caught" table, and shows a visible "Draft: awaiting author review" label until I approve it.
  - **Methodology:** now covers the all-rows exceptions, Q5/Q8 coverage and map positions, plus a "Further rules" panel (missing values, Q6 tax rule, ties and inclusive ranges, rounding, chart types) and the citation.
  - **README:** fully rewritten: audience, how to use the site, features, the Q1–Q6 answers, data rules, the verification table, how it was built, and the PR-by-PR agent workflow.
- **Checked:**
  - New `scripts/check_insights.py`, 7 checks, all passing:
    - P1's table (10 rows × 6 values) against pandas on the original CSV
    - P1's text figures against pandas, and its headline means against SQL on the SQLite copy
    - P1 and P2 within 150–300 words
    - the draft label shown
  - All earlier suites pass (26, 53, 25 and 56 checks, the Q1–Q6 display check, `verify_part2.py` and `verify_stats.py`), in both themes at every width, and the navigation fits on one line at 1,201–1,440 px.
- **Corrected along the way:**
  - The agent's first P1 draft guessed at causes of the extreme prices (non-market transfers, data-entry errors), which the data sheet doesn't state. It was replaced with the sheet's own context: a median of $410,000 and a 99th percentile of about $1.9 million.
  - A double negative ("falls −4.5%") was reworded.
  - The Q1–Q6 display check, which covers every value table on the page, caught the new P1 table being cut off on phones. Columns already stated in the text are now hidden there.

## 2026-12-11: Finalizing P2 and verifying the model (PR H, update)

- **Asked:** "P1 is approved, and I am satisfied with the overall direction and personal substance of P2 … 1. Verify the exact Claude Code model and family used for this project … If it cannot be verified, remove that specific model claim … 2. Finalize P2 and remove the visible 'Draft: awaiting author review' label … 3. Rerun the Insights checks and relevant regression tests after these final edits."
- **Model verification:** the agent checked two independent sources instead of relying on its own statement.
  - **Runtime configuration:** this session's configuration identifies the model as Claude Opus 5.5 (`claude-opus-5-5`).
  - **Commit trailers:** all 11 agent commits, made on November 17, December 1 and December 11, carry the platform-supplied trailer `Co-Authored-By: Claude Opus 5.5` and the same session link, `https://claude.ai/code/session_01PVPF22P7nE5y6S3KPRJ9Ua`.
  - **Product:** the `claude.ai/code` address identifies the product as Claude Code on the web.

  Because the model was verified, the claim stays in P2.
- **Agent produced:**
  - P2 now names "Claude Code, Anthropic's AI coding agent (model: Claude Opus 5.5)."
  - The draft label is removed. The rest of the wording is exactly as I approved it (272 words).
  - The README's workflow section names the product, model and session link.
  - `check_insights.py` now confirms that P2 is final and keeps its required content.
- **Checked:**
  - `check_insights.py`: 8 of 8.
  - The browser suites: 26, 53, 25 and 56 checks, plus the Q1–Q6 display check.
  - `verify_part2.py` and `verify_stats.py`.
  - Both themes at desktop, tablet and phone widths: all passing.

## 2026-12-11: Design round 3 and final rubric audit (PR I)

- **Asked:** "Please proceed with PR I, our third and final design round … a comprehensive final quality review against the complete 140-point assignment rubric … Do not make unnecessary major structural changes. Preserve the working functionality and original datasets. Create PR I as a separate pull request with final screenshots. Do not merge until we review it. Also prepare the exact Canvas submission text …"
- **Agent produced:**
  - **Chart polish.**
    - Axis titles added to the overview trend chart (x axis), the sale price distribution chart, the Champaign–Urbana days-on-market chart and the all-cities chart. The all-cities chart's x-axis title follows the selected measure.
    - The days-on-market tooltip now has a title.
    - On narrow phones, the Champaign–Urbana chart labels shrink so they no longer overlap. This was checked at 360 and 390 px.
  - **Explorer table.**
    - The table now fits at 1,100–1,440 px, where its last columns had been cut off behind an inner scroll.
    - It becomes cards below 900 px. Before, it scrolled sideways inside its card at tablet widths.
  - **Accessibility.**
    - The "Campus areas / Cities" and city-measure toggles use `aria-pressed` buttons instead of tab roles that had no tab panels.
    - Added a skip link and a `<noscript>` notice. The footer now links to the source code.
  - **Audit.**
    - `docs/RUBRIC_AUDIT.md` maps every rubric item to evidence and marks its status, with the Canvas text at the end.
    - Final screenshots are in `docs/screenshots/design-round-3/`, at desktop, tablet and phone widths in light and dark themes.
- **Checked:** every suite was rerun. The results are recorded in `docs/RUBRIC_AUDIT.md`.
- **Corrected along the way:**
  - The first version of the chart change stopped Chart.js from skipping and rotating labels. On phones this made the Champaign/Urbana labels and the days-on-market labels run into each other. The screenshot review caught it. The " days" suffix moved into the axis title, and the font size now scales with chart width.
