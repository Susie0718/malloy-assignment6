# Assignment 6 Reflection: Prioritizing Chicago Food Inspections

## The decision

My dashboard helps Chicago food safety inspectors decide which facilities to prioritize by comparing a baseline risk rule with a multi-factor rule, using 318,244 inspection visits from 2010 to 2026. Fail is the positive outcome, Pass or Pass w/ Conditions is negative, and other results are excluded. I used a temporal split: the rules were built on 2010–2022 data and evaluated only on inspections from 2023 onward, which gives 59,252 inspections, 22.29% of them failures.

Claude Code helped me implement, debug and validate the Malloy model and dashboards. I defined the decision, rules and evaluation design, directed each step and reviewed the results.

## The two rules and how I measured them

Model A flags every inspection of a High-risk facility. Model B flags all of those plus inspections at eight additional facility types, such as grocery stores, bakeries and taverns. Each type had at least 300 development-period inspections and a failure rate at least two points above the 22.46% average; the list was fixed before either rule was evaluated.

I used recall (share of failures caught), precision (share of flagged visits that fail), F1 (their harmonic mean), workload (share of inspections flagged) and precision lift (precision divided by the failure rate; 1.00 means no better than random). They fit a decision that trades missed failures against inspector time. Accuracy is weaker: because 77.7% of evaluable inspections are non-failures, a rule that flags nothing scores 77.7% accuracy, far above Model A (32.1%) and Model B (28.9%), so it rewards ignoring failures.

## What the evidence shows

| | Model A | Model B |
|---|---|---|
| Workload | 82.1% | 88.6% |
| Recall | 81.9% | 89.2% |
| Precision | 22.2% | 22.5% |
| F1 | 0.350 | 0.359 |
| Precision lift | 1.00 | 1.01 |

Model B catches 967 more failures for 3,826 more inspections, about four extra inspections per extra failure versus about 4.5 for random picks. Its F1 is higher every year from 2023 to 2026. However, both flag more than 80% of inspections and score a lower F1 than flagging every inspection (0.365). Restaurants, 70% of evaluation inspections, get identical results under both rules; for grocery stores, recall rises from 48.2% to 100% only because Model B flags every one.

## Recommendation

I recommend neither rule as a standalone prioritization tool: neither targets failures meaningfully better than random. If a choice is required, Model B is preferable when extra inspection capacity is available; the longer-term goal is a more selective risk model. I would monitor precision lift against random selection quarterly, with recall and workload as supporting metrics.

## Improving the semantic model

My Assignment 5 model's only failure rate divided by all records, including Out of Business visits. The improved model adds an explicit evaluation population, model flags, confusion-matrix, precision, recall, F1 and lift measures, limitation notes, and an audit view for Model B's facility list. Reviewing that view exposed a bug that we fixed: when nested, it reported a 19.2% development average instead of 22.46%.

I then asked "What percentage of evaluable food inspections failed from 2023 onward?" in a fresh AI session that could see only the original model. It answered correctly (22.29%), but needed two queries and its own definition of "evaluable," and misstated a side calculation as 18.6% instead of 18.7%. With the improved model, the AI ran one query using named measures. In this test, the improvement did not change the answer; it replaced the AI's definition with the model's and cut the work from two queries to one.

## Comparing Vega-Lite, React and Plotly

I had the "Workload vs. Failures Caught" chart built three ways from one Malloy query; the numbers matched in every state I tested. Build times with Claude Code were 9:24 for Vega-Lite, 5:48 for React and 6:16 for Plotly (minutes:seconds), plus 3:30 of Plotly setup. React was fastest, though it benefited from earlier work. Vega-Lite needed the least chart code but only offered plain browser tooltips. Plotly gave good tooltips cheaply, but its page was about 7 MB larger in the local preview. React needed the most code but gave full control over the tooltip.

## Reviewer feedback and design

A working professional and a graduate accounting student reviewed the dashboards. Both agreed with the assessment and preferred the React version for its clearer tooltip. Both said the random baseline and metrics needed clearer explanations. I made React the preferred version and added a filter-responsive key-findings panel, plain-English definitions and F1 in the tooltip.

My Chapter 24 example is the React tooltip, which applies CLARIFY, Section 4.3: "Put the extra context in Malloy, then show it in tooltips" ([Chapter 24: Dashboard Design](https://mrtimo.github.io/malloy-textbook/textbook/24_dashboard_design)). Instead of plain browser text, the React card beside each point shows sample size, workload, recall, precision, random-baseline precision and the gap from random, all calculated in Malloy. With each comparison beside its number, a reader can see that both rules are close to random.

## Limitations

The temporal split does not rule out possible data leakage: risk level and facility type are current values, so older records may carry later information. Re-inspections are included and fail far less often than other visits (11.4% vs. 25.5%). Data for 2026 ends on November 10. Small filtered samples are unstable: one ZIP code in 2025 gives a ratio based on only seven extra failures.

## What I learned

Comparing both rules with random selection was the most useful step. Without that baseline, Model B's higher recall looked like a clear improvement; with it, I could see the gain came mainly from inspecting more facilities. The before-and-after test also showed me the value of putting business definitions in the semantic model, even when the AI can find the right answer without them.
