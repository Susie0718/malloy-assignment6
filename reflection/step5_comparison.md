# Step 5: one chart, three implementations

**Key view: workload vs. failures caught.** Each rule (Model A, Model B) is one
point:
- x = workload, the share of evaluation inspections the rule flags;
- y = recall, the share of failures it catches.

The dashed diagonal is random flagging: flagging X% of inspections at random
catches about X% of failures.

| Version | Files | Draws with |
|---|---|---|
| Vega-Lite | `dashboards/tradeoff_vega.malloy` + `.jsx` | `<VegaChart>` from `@malloyyo/dashboard` |
| React + useQuery (**preferred**) | `dashboards/tradeoff_react.malloy` + `.jsx` | `useQuery` rows → hand-built SVG |
| Plotly | `dashboards/tradeoff_plotly.malloy` + `.jsx` | `useQuery` rows → `plotly.js-dist-min` 4.3.1 |

## What is held constant

- **One query.** All three `.malloy` files run
  `query: tradeoff_points is tradeoff_eval -> tradeoff_points`. The view is
  defined once in `dashboards/tradeoff_common.malloy` and returns one wide row
  for the current filters.
- **Same filters and defaults:** Inspection Date (*All time*) and ZIP Code
  (blank).
- **Same population:** the model's evaluation set, Pass / Pass w/ Conditions /
  Fail inspections dated 2023-01-01 or later.
- **Every metric and sentence is computed in Malloy.** That includes:
  - the gaps from random, recall − workload and precision − failure rate;
  - lift and F1;
  - the extra-inspections-per-extra-failure ratio;
  - the tooltip and findings sentences.

  The components only pick columns and format numbers for display.
- **Same look:**
  - colours: Model A `#1877F2`, Model B `#30C8B4`;
  - axes from 0 to 100%, with the same titles;
  - the dashed benchmark line;
  - the same empty-state message.

## Implementation effort

### Measured time

These are wall-clock timestamps taken while the AI assistant built each
version, in the order shown. They show relative effort, not how long a person
would take.

| Step | Time | Included in that time |
|---|---|---|
| Shared Malloy query + three one-line dashboard files | 0 min 30 s | Written once and used by all versions |
| Plotly setup: `npm install`, `.gitignore`, bundling smoke test | 3 min 30 s | Confirming the sandboxed frame could bundle an npm package |
| Vega-Lite version | 9 min 24 s | Learning that the tooltip is the browser's native `title`; fixing the missing filter controls (`import "../givens.malloy"`, a fix that then applied to all three) |
| **React version** | **5 min 48 s** (shortest) | Finding and fixing a hover flicker in tooltip design 2 |
| Plotly version | 6 min 16 s | Fixing a zero-height container |
| Cross-version testing | 10 min 22 s | 3 versions × 3 states, a live filter change, page weight |

**React had the shortest measured time, but the comparison is not
like-for-like.** React was built second, so it reused:
- the shared query;
- the filter fix found during the Vega-Lite build;
- the hover-test script.

**Vega-Lite needed the least custom chart code.** Its chart is about 40 lines
of declarative spec. React draws the axes, grid, scales, points and tooltip
positioning by hand.

### Code size and page weight

- **Component size (`.jsx`):**

  | Version | At the Step 5 build | Now |
  |---|---|---|
  | Vega-Lite | 144 lines | 144 lines |
  | React | 233 lines | 293 lines, after adding key findings and definitions |
  | Plotly | 144 lines | 144 lines |

- **Frame document in the dev preview:**
  - Vega-Lite and React: about 8.2 MB each.
  - Plotly: about 15.5 MB, because the Plotly library is inlined (4.8 MB
    minified on its own).
- **Time until the points appeared** (two runs; mostly query time):
  - Vega-Lite: 6.0–7.8 s
  - React: 4.9–5.6 s
  - Plotly: 7.4–8.1 s

## Tooltip designs

Every tooltip shows the sample size, workload, recall, precision and the gaps
from the random baseline. In each version the design not kept is still
reachable for comparison by adding `~tip=<name>` to the URL.

| Version | Kept | Alternative (`~tip=`) | Why the kept design won |
|---|---|---|---|
| Vega-Lite | Four sentences written in Malloy | `fields`: an 11-row label/value list | `<VegaChart>` only supports the browser's native `title` tooltip: unstyled text that appears after a delay. Four short sentences, with units beside the numbers, are easier to scan than 11 unaligned rows. |
| React | Floating card next to the point | `panel`: a fixed side panel | The details appear where the eye already is, and the chart keeps its full width. The panel first flickered: it grew with its content and shrank the chart, so `mouseleave` fired. A fixed width fixed that, but the panel still takes 380 px. It would suit many points or touch screens. |
| Plotly | Hover template with bold key numbers | `narrative`: the same four sentences | Plotly's hover text supports bold and line breaks, so the decision numbers and the random benchmark stand out at no extra cost. The plain sentences have no emphasis. |

![Vega-Lite version](img/vega_chart.png)

The native Vega tooltip is drawn by the operating system, so headless
screenshots don't capture it; its text was recorded instead (see Validation).

| React: floating card (kept) | React: side panel |
|---|---|
| ![React floating-card tooltip](img/react_tooltip_floating_kept.png) | ![React side-panel tooltip](img/react_tooltip_panel.png) |

| Plotly: hover template (kept) | Plotly: narrative |
|---|---|
| ![Plotly hover-template tooltip](img/plotly_tooltip_template_kept.png) | ![Plotly narrative tooltip](img/plotly_tooltip_narrative.png) |

These screenshots were taken before the later wording changes: the
"comparison version" line in the Vega-Lite and Plotly intros, and the F1 row
in the React tooltip.

## Technical comparison

| | Vega-Lite (`<VegaChart>`) | React + useQuery + SVG | Plotly |
|---|---|---|---|
| **Appearance** | Clean, and matches the other Vega charts in the project. Only the tooltip looks native. | Exactly as designed. Uses the dashboard theme variables and a colour-matched card. | Polished by default. Adds a toolbar (zoom, pan, PNG export), and its fonts differ slightly from the page. |
| **Tooltip quality** | Weakest: unstyled native text, shown after a delay | Best: styled, aligned, works with keyboard focus | Good: bold text and a coloured border, with little code |
| **Advantages** | Least custom chart code. Declarative spec. Built into the runtime, nothing to install. Accessible SVG labels. | No dependency, fastest to render, full control over interaction and layout | Rich interaction built in. Flexible hover templates. Familiar to analysts. |
| **Limitations** | No custom tooltip handler. Reshaping one wide row needs fold/calculate transforms. | Most code to maintain, with its own bugs (the panel flicker). A new chart type starts from scratch. | Largest page (~7 MB more). Needs an npm dependency with `node_modules/` ignored by Git. The container needs an explicit height. The toolbar adds visual noise. |
| **Best for** | Standard charts with minimal code | One bespoke, polished view | Exploratory charts where zoom and export matter |

**Overall:**
- **Vega-Lite** needs the least chart code but has the weakest tooltip.
- **Plotly** gives a good tooltip cheaply, at the cost of a heavy dependency.
- **React** gives the clearest result and was the version the reviewers
  preferred, but it has the most code to maintain.

## User review and design decisions

Two reviewers, a working professional and a graduate accounting student,
looked at all three versions.
- Both agreed with the assessment of the two models.
- Both preferred the React visualization because its tooltip was clearer and
  easier to read.
- Both said the random baseline and the technical metrics needed clearer
  explanations.

**Decisions:**
1. **React + useQuery is the preferred version.** The Vega-Lite and Plotly
   versions are kept for comparison. Their intro text points to the React
   version, and nothing else in them changed.
2. **A "Key findings for this selection" panel** sits under the React chart.
   Its three sentences are built in Malloy:
   - **Coverage:** recall and F1.
   - **Workload trade-off:** extra inspections per extra failure, against
     random picking.
   - **Targeting efficiency vs. random:** precision and lift.
3. **A "How to read these numbers" section** gives the plain-English
   definitions below.
4. **F1 added to the React tooltip.**
5. **No hard-coded verdicts or thresholds.** The comparison words ("higher" /
   "lower" / "the same") are computed in Malloy, so the panel stays correct
   when filters change. "Close to random" is stated here, for the full
   evaluation set, rather than printed by the dashboard for every selection.

![React version with key findings and definitions](img/react_preferred_with_findings.png)

### The metrics in plain English

- **Workload:** the share of inspections a model flags. More flags means more
  inspector visits.
- **Recall:** of all inspections that actually failed, the share the model
  flagged. Higher recall means fewer missed failures.
- **Precision:** of the inspections the model flagged, the share that actually
  failed. Higher precision means less wasted effort.
- **Random baseline:** flagging the same number of inspections at random.
  - Random picks catch failures in proportion to how many are picked: the
    dashed diagonal.
  - Their precision equals the overall failure rate.
- **Lift:** precision divided by the overall failure rate. 1.00 means no
  better than random; 1.20 would mean flagged inspections fail 20% more often
  than random picks.
- **F1:** the harmonic mean of precision and recall:
  2 × precision × recall ÷ (precision + recall).
  - It ranges from 0 to 1 and is pulled toward the lower of the two.
  - So a model cannot score well by maximising recall while precision stays
    low.
- **pp (percentage points):** the plain difference between two percentages.
  82% vs. 80% is +2 pp.

### Practical interpretation (all evaluation inspections, 2023-01-01 onward)

- **Model B has higher recall and higher F1.**
  - Recall: 81.9% → 89.2% (+7.3 pp).
  - F1: 0.350 → 0.359.
- **The cost:** Model B flags 3,826 more inspections and catches 967 more
  failures. That is **about 4.0 extra inspections per extra failure caught**,
  vs. about 4.5 per failure for random picks (1 ÷ the 22.3% failure rate).
- **Both models are close to random selection in targeting efficiency:**
  - flagged inspections failed 22.2% of the time for Model A and 22.5% for
    Model B, vs. 22.3% for a random list;
  - lift is 1.00 and 1.01;
  - both points sit almost on the diagonal.
- **Conclusion:** Model B catches more failures mainly by inspecting more, not
  by targeting better. The choice between the models is largely a decision
  about inspection capacity.

**How the ratio is computed (in Malloy):**
- extra flagged ÷ extra true positives (Model B minus Model A).
- It is recomputed for every filter selection.
- When Model B catches no extra failures, the ratio is null and the sentence
  says so.

## Analytical limitations

- **Possible data leakage.** Risk level and facility type are each facility's
  current values, not necessarily its values on the inspection date.
  - Older rows may therefore carry information recorded later.
  - Model B's facility types were chosen on pre-2023 data and tested on 2023
    onward. That holds out time, but it doesn't remove this feature-level
    leakage.
- **Re-inspections are included.** They follow an earlier visit and fail far
  less often than first visits.
  - Several visits to the same facility are therefore not independent.
  - The mix of visit types affects the failure rate, and with it the random
    baseline.
- **2026 is incomplete.** The last record is dated 2026-11-10, so
  "All time" and any 2026 selection under-represent that year.
- **Small filtered samples are unstable.** For one ZIP code in one year (595
  inspections), the extra-failure ratio rests on 7 extra failures.
  - One more or one fewer would move it noticeably.
  - The dashboard shows the sample size but no confidence interval or warning.

## Validation

Local preview (`malloyyo dashboard dev`), after the final changes:
- **`malloyyo lint`:** all six dashboards pass.
- **Console:** no errors other than the dev server's `/favicon.ico` 404.
- **Tooltip values are identical in all three versions.** The Model A and
  Model B cells give flagged / workload / recall / recall gap / precision gap
  / lift.

  | State | Inspections | Model A | Model B | Findings (React) |
  |---|---|---|---|---|
  | Default (all time) | 59,252 | 48,645 / 82.1% / 81.9% / −0.2 pp / −0.1 pp / 1.00 | 52,471 / 88.6% / 89.2% / +0.7 pp / +0.2 pp / 1.01 | F1 0.350 → 0.359; 4.0 extra per extra failure vs. 4.5 random |
  | 2025 + ZIP 60614 | 595 | 501 / 84.2% / 85.0% / +0.8 pp / +0.2 pp / 1.01 | 529 / 88.9% / 91.2% / +2.2 pp / +0.5 pp / 1.03 | F1 0.313 → 0.321; 28 ÷ 7 = 4.0 vs. 5.3 random |
  | 2019 | 0 | Empty-state message | Empty-state message | Panel hidden; definitions still shown |

- **Live filter change:** choosing *Last 12 months* changed every version
  from 59,252 to 11,784 inspections and updated the URL.
- **Model definitions and evaluation results are unchanged.** The new values
  are only extra outputs of the dashboard query.
- **Screenshots:** all six images referenced above exist in `reflection/img/`
  and use paths relative to this file.

## Files added for Step 5

- `dashboards/tradeoff_common.malloy`: the shared query
- `dashboards/tradeoff_{vega,react,plotly}.malloy` and `.jsx`
- `package.json`, `package-lock.json`: the `plotly.js-dist-min` dependency
- `.gitignore`: excludes `node_modules/`
- `reflection/step5_comparison.md`, `reflection/img/`: these notes and their
  screenshots

Nothing has been committed or published, and `docs/` has not been rebuilt.
