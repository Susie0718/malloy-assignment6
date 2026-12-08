# Chicago Food Inspections: Inspection-Prioritization Rules (Assignment 6)

**Decision supported:** which facilities Chicago food safety inspectors should prioritize. The dashboards compare a baseline risk rule (Model A) with a multi-factor rule (Model B) on held-out inspections from 2023 onward, using precision, recall, F1, workload and precision lift against random selection.

- **Live site:** https://susie0718.github.io/malloy-assignment6/
- **Final reflection:** [reflection/final_reflection.md](reflection/final_reflection.md)

## Dashboards

| Dashboard | What it shows |
|---|---|
| [Model A vs Model B: Inspection Rule Comparison](https://susie0718.github.io/malloy-assignment6/model_comparison.html) | Headline comparison: workload, precision, recall, F1, lift and key findings |
| [Model A vs Model B: Workload Trade-off](https://susie0718.github.io/malloy-assignment6/model_tradeoff.html) | What each rule's flags turn into, and workload against failures caught |
| [Workload vs. Failures Caught (React + useQuery)](https://susie0718.github.io/malloy-assignment6/tradeoff_react.html) | **Preferred version** of the key chart, with key findings and plain-English definitions |
| [Workload vs. Failures Caught (Vega-Lite)](https://susie0718.github.io/malloy-assignment6/tradeoff_vega.html) | Same chart and query, kept for comparison |
| [Workload vs. Failures Caught (Plotly)](https://susie0718.github.io/malloy-assignment6/tradeoff_plotly.html) | Same chart and query, kept for comparison |
| [Chicago Food Safety Inspection Dashboard](https://susie0718.github.io/malloy-assignment6/overview.html) | The original Assignment 5 overview, unchanged |

## Write-ups and evidence

- [Final reflection](reflection/final_reflection.md)
- [Visualization comparison: Vega-Lite vs. React vs. Plotly](reflection/step5_comparison.md), with screenshots in [reflection/img/](reflection/img/)
- [Before-and-after AI test](reflection/evidence/before_after_comparison.md), with the step-by-step run records [before_run.json](reflection/evidence/before_run.json) and [after_run.json](reflection/evidence/after_run.json)

## Data

City of Chicago Food Inspections ([data portal](https://data.cityofchicago.org/d/4ijn-s7e5)): 318,244 inspection records from 2010 to 2026-11-10, read as a compressed Parquet file from [Hugging Face](https://huggingface.co/datasets/yangsuyu/chicago-food-inspections). Each row is one inspection visit, not one business.

## Project files

| File | Purpose |
|---|---|
| `food_inspections.malloy` | Improved semantic model: evaluation population, both rules, confusion-matrix, precision, recall, F1 and lift measures |
| `model_before.malloy` | The Assignment 5 model, kept unchanged as the "before" baseline |
| `index.malloy`, `givens.malloy` | Published model entry point and the date / ZIP filters |
| `dashboards/` | Dashboard sources (`.malloy` queries, `.jsx` components) |
| `docs/` | Built static site served by GitHub Pages (`malloyyo dashboard bundle`) |

The Plotly version needs `plotly.js-dist-min` (`npm install`); `node_modules/` is not committed.

Implementation, debugging and validation were done with help from Claude Code.
