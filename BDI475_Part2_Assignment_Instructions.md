# BD! 475 — Website Project Part 2 (Final Project)

**Source:** Transcribed and organized from the course assignment screenshots provided by the student. This is a working transcription for the coding agent, not an official course file. Where wording matters, follow the instructor's original assignment.

**Due:** Tuesday, December 15, 2026, 11:59 PM. **140 points.** No late submissions (any late submission receives zero).

## Objective and repository

Build a *finished public website* based on the College-town Home Sales dataset. This is Part 2, extending the already published Part 1 site. The website may be a long-form data report or dashboard. All required answers must appear on the website, not merely in code or the README. The assignment is individual, and use of a coding agent is expected.

Existing repository: https://github.com/bradschalk06-sketch/campustown-home-sales
Existing public site: https://bradschalk06-sketch.github.io/campustown-home-sales/

**Important:** Do not change `main` after the deadline until grades are released. Improve on feature branches and merge completed, approved changes before the deadline. Never edit the five original data files in `data/`.

## Rules for every graded number (unless a question says otherwise)

- **Price scope:** analyze sales with `sale_price` **$10,000 through $5,000,000, inclusive**. This is a scope choice, not a claim that all excluded prices are wrong. **Q2 and the all-rows Q3 ranking explicitly override this.** Q9 also uses all rows with a sale date.
- **Campus area:** `university` (11 values). **City:** city and state together (18 values), e.g. Champaign, IL.
- **Days on market:** `contract_date` minus `list_date`, in days, using only rows with both dates; missing is NOT zero.
- **Year/month:** from `sale_date`.
- Use **median** unless the question explicitly requires the mean.
- Rounding: whole dollars for prices and one decimal place for other figures is acceptable; display enough precision to match the answer key when rounded equivalently.
- Treat `listing_id` as the unique sale ID. Never deduplicate by address.
- If cities or universities tie, report **all** tied winners.
- For each Q1–Q10: **a written answer with the actual computed numbers (3 points) plus an appropriate chart (2 points)**, showing the values in chart labels or tooltips. Use at least three different chart types across Q1–Q10.
- **Q1–Q6** always use the full dataset under the relevant stated rules and must **not change** when site-level visitor filters change.
- **Q7–Q10** are dynamic based on user-selected inputs; their **written answers and charts must BOTH recalculate**. All range endpoints must be inclusive. Users must be able to enter arbitrary appropriate inputs, not only a few presets. Each Q7–Q10 section may use its own controls or reuse global filters if a grader can set them.
- For Q7, Q8, Q10, the upper $5,000,000 analysis limit still applies even if visitor inputs exceed it. Q9 uses all dated rows as its question states.

## Part 1 — Graded questions (50 points; 5 each)

**Q1.** Which city has the highest **median** sale price? Show the median sale price of **every city**.

**Q2.** Using **all rows (no price rule)**, which city's **mean** sale price is furthest above its **median**, as a percentage of the median? Show the mean and median of every city and explain in one or two sentences what causes the largest gap. Calculate gap = `(mean - median) / median`.

**Q3.** Rank the cities by **mean sale price twice**: once using **all rows**, and once using only sales with `sale_price` from $10,000 to $5,000,000 inclusive. Which cities change rank, and by how many positions? **Rank 1 is the highest mean.**

**Q4.** For each campus area, what was the **percentage change in median sale price from 2024 to 2025**? Which campus area had the largest increase, and which had a decrease?

**Q5.** For each campus area, what is the **median days on market**? Which campus area is the **slowest (highest median)**, and which is the **fastest (lowest median)**?

**Q6.** For each campus area, what is **total annual property tax as a percent of total sale price**? Sum `tax_annual_amount`, sum `sale_price`, then divide the tax sum by the sale-price sum for that campus area. Use rows with a valid sale price and `tax_annual_amount` **greater than 0 and less than 10% of sale price**. Some reported taxes are obvious errors. Which campus area has the **highest tax burden**, and which has the **lowest**?

**Q7.** For a user-selected **exact number of bedrooms**, which city has the **lowest median sale price**? Show every city's median sale price **and number of sales** for that bedroom count.

**Q8.** For a user-selected **price range**, which city has the **shortest median days on market**? Show every city's median days on market and **the number of sales used**. Include price scope and proper treatment of missing dates.

**Q9.** For a user-selected **city and year**, how many sales were recorded in **each month, January through December**? **Use all rows with a `sale_date`.** Identify the month with the most sales.

**Q10.** For a user-selected **campus area, maximum budget, and minimum number of bedrooms**, what is the **median distance to campus (`miles_to_campus`)**, and how many sales meet the conditions?

## Part 2 — Insights (10 points; 5 each)

A section explicitly titled **Insights**, with **both answers approximately 150–300 words**, each supported by at least one chart or table:

1. **P1. Data quality:** Pick one data-quality issue from the five issues in `docs/data_description_sheet.md`. Explain how it was handled and how it changed analysis results; include a meaningful before/after example (e.g. a mean, a ranking, or a changed chart after the rule).
2. **P2. Working with a coding agent:** Discuss how using a coding agent differs from doing the analysis personally with pandas or SQL in a Jupyter notebook, and which method is preferred. Include **specific examples from this project**, such as an agent mistake detected or a task accelerated. This should accurately reflect the student's actual experience; the agent may draft but the student must check and personalize it.

## Part 3 — Required features (50 points; 5 each)

1. **Filters and key numbers.** Campus area or city, year, number of bedrooms, and price range. Key figures such as median sale price and number of sales shown and automatically updated with visitor filters.
2. **Map filter.** An interactive map with campus or city locations. Selecting a location filters related charts and figures to that area. The dataset does not contain campus coordinates; campus landmarks may be researched from an authoritative source or cities positioned using median sale latitude/longitude. Document such derived locations in `docs/data_description_sheet.md` (or follow the instructor's instruction to record them there). Do not overwrite the five original dataset files.
3. **Range filter with slider AND number inputs.** At least one of living area, miles to campus, or year built. BOTH draggable range slider and min/max numeric inputs must stay synchronized. **A price range filter alone does not qualify.**
4. **Home feature filter.** Garage, basement, or fireplace. Options **Any, Yes, No, Unknown**. Blank means Unknown, never automatically No.
5. **Shareable filters.** Current filter settings encoded in URL; opening or copying that URL reproduces the same selected view.
6. **Side-by-side comparison.** Select two cities or campus areas and compare at least median sale price and number of sales side by side.
7. **Sortable table.** Clicking column headers sorts the results table.
8. **Responsive layout.** Desktop, tablet, and phone; no sideways scrolling on phones.
9. **Light/dark modes.** Toggle; charts, map, and controls readable in both.
10. **Data and methods section.** State price range, days-on-market definition, missing data handling; cite dataset. Also checked: Q1–Q10 use at least three different chart types.

## Part 4 — Design and polish (20 points)

A professional finished product, not a draft. Evaluation covers:

1. Typography: free, open-source fonts (e.g. Google Fonts), not premium/paid fonts and not default browser type. Headings, text and captions distinct.
2. Consistent color palette across charts/map/controls; highlight cities/campuses that answer a question.
3. Consistent spacing, alignment, separated sections; no cramped or scattered content.
4. Custom-styled controls with hover/focus states. Sort headers clearly indicate sort field and direction with icons.
5. Chart finish: chart titles and axis labels, formatted values ($410,000 rather than 410000; 7.6% rather than 0.0755), no overlap/cutoff, styled tooltips, dark-mode-compatible charts.
6. Finishing touches: loading indication, no-results message, meaningful browser-page title, consistent capitalization, no placeholder text.
7. **At least three design rounds**, each with its **own commit or pull request** describing what improved, visible in the commit history.

## Part 5 — Repository and submission (10 points)

- Public GitHub repository with public website URL in GitHub About.
- Commit history shows multiple genuine rounds of development, not one single commit.
- README describes who the site is for, how to use it, key features, a live link, and how it was built (coding agent used). Remove residual "Start here" template text.
- Submit in Canvas **Text Entry**, one item per line:
  1. GitHub repository URL
  2. Public website URL
  3. Coding agent **and exact model and family name** actually used (e.g. "Claude Code on the web, Haiku 5.5" is only an example, not a claim about this student's use)
  4. **Link to every shareable coding-agent session used**, one per line. Confirm sharing access as instructed; if an agent ran only locally with no shareable link, write the tool name and "local" instead.
- Do not change the `main` branch after deadline until grades are released.

## Suggested implementation process (not additional course requirements)

1. Inventory current Part 1 implementation and document gap against every item above.
2. Build independently tested calculation functions; separate Q1–Q6 from filters and Q7–Q10. Add written values and visuals for each.
3. Expand CSV generation to include needed source fields (tax, home features, geo coordinates, etc.) without changing originals.
4. Implement filters and map, comparisons, URL state, responsive and dark mode.
5. Prepare P1 data quality analysis; draft P2 only from genuine user/agent experience.
6. Do three reviewable design rounds, and thoroughly test arbitrary grader filter inputs.
7. Keep all work in feature branches and pull requests until approved; do not modify `main` or publish without user's authorization.

## Grading breakdown

- Q1–Q10: 50 points
- P1 & P2 insights: 10 points
- 10 required features: 50 points
- Design/polish: 20 points
- Repository/submission: 10 points
- **TOTAL: 140 points**
