# Before-and-after AI test: the same question against two semantic models

**Question (identical in both runs):**

> What percentage of evaluable food inspections failed from 2023 onward? Please show the exact Malloy query you ran. Do not modify any files.

**Outcome:** the improved model did **not** change the correct answer. Both
runs answered **22.29% (13,206 of 59,252)**. What changed is how the AI got
there:
- the business definition is fixed in the model, not chosen by the AI;
- one query instead of two;
- less reliance on the AI's own interpretation.

The original model answered the main question correctly.

## Test conditions

| | Before | After |
|---|---|---|
| Semantic model | Unchanged copy of `model_before.malloy` (byte-identical, checked with `cmp`) | Improved model: `index.malloy` → `food_inspections.malloy` |
| AI | Claude Opus 5.5 (`claude-opus-5-5`) | Claude Opus 5.5 (`claude-opus-5-5`) |
| Context | Fresh, separate session in an isolated folder containing only the model copy, the DuckDB config and the Malloy tool server. File reading, shell and web tools were disabled, so it could not see the improved model, its measures or the expected answer. | First question of a new session in the project folder |
| Tools actually used | Malloy MCP tools only (`compile_file`, `query`) | Malloy MCP tools only (`compile_file`, `query`) |

The two runs were not set up identically. The "after" session could in
principle have read other project files, but it used only the Malloy tools.

## Before: `model_before.malloy`

**Query 1**, to decide what counts as evaluable (the AI said: "Here are the
distinct result values, to decide which ones count as evaluable:"):

```malloy
run: inspections -> {
  where: inspection_date >= @2023-01-01
  group_by: results
  aggregate: total_inspections
  order_by: total_inspections desc
}
```

| results | total_inspections |
|---|---|
| Pass | 37,109 |
| Fail | 13,206 |
| Pass w/ Conditions | 8,937 |
| No Entry | 4,844 |
| Out of Business | 4,793 |
| Not Ready | 1,686 |
| Business Not Located | 15 |

**Query 2**, the answer, with a filter the AI wrote itself:

```malloy
run: inspections -> {
  where:
    inspection_date >= @2023-01-01
    and results = 'Pass' | 'Pass w/ Conditions' | 'Fail'
  aggregate:
    total_inspections
    failed_inspections
    failure_rate
}
```

| total_inspections | failed_inspections | failure_rate |
|---|---|---|
| 59,252 | 13,206 | 0.22288 (22.29%) |

**AI response (verbatim):**

> **About 22.3% of evaluable inspections failed from 2023 onward.** That's 13,206 failures out of 59,252 inspections.
>
> **The query I ran** (model `index.malloy`):
>
> ```malloy
> run: inspections -> {
>   where:
>     inspection_date >= @2023-01-01
>     and results = 'Pass' | 'Pass w/ Conditions' | 'Fail'
>   aggregate:
>     total_inspections
>     failed_inspections
>     failure_rate
> }
> ```
>
> | total_inspections | failed_inspections | failure_rate |
> |---|---|---|
> | 59,252 | 13,206 | 22.29% |
>
> **What "evaluable" means here:** I counted only visits that ended in an actual result: Pass (37,109), Pass w/ Conditions (8,937) and Fail (13,206). I left out visits where no inspection could happen: No Entry (4,844), Out of Business (4,793), Not Ready (1,686) and Business Not Located (15). I checked this split with a separate breakdown by result for 2023 onward before running the query above.
>
> - **Why the definition matters:** the model's built-in `failure_rate` divides by all inspection records, including the ones I excluded. Measured that way, the rate for the same period would be about 18.6% (13,206 out of 70,590).
> - **2026 data is partial:** the last record is dated 2026-11-10, so 2026 is only partly covered.
>
> I didn't modify any files.

In that response, the model is called `index.malloy` because the isolated
folder stored the copy of `model_before.malloy` under that name.

**Minor numerical error, kept as recorded.** The response says the all-records
rate would be "about 18.6% (13,206 out of 70,590)". That fraction is
0.18708, which is **18.7%**. The error is only in this side remark; the main
answer (22.29%) is correct.

## After: improved semantic model

**Query (one):**

```malloy
run: inspections -> {
  aggregate:
    evaluation_count
    evaluation_fail_count
    evaluation_pass_count
    evaluation_failure_rate
}
```

| evaluation_count | evaluation_fail_count | evaluation_pass_count | evaluation_failure_rate |
|---|---|---|---|
| 59,252 | 13,206 | 46,046 | 0.22288 (22.29%) |

**AI response (verbatim):**

> **22.29%** of evaluable food inspections from 2023 onward failed: 13,206 of 59,252.
>
> This is the query I ran against `index.malloy`:
>
> ```malloy
> run: inspections -> {
>   aggregate:
>     evaluation_count
>     evaluation_fail_count
>     evaluation_pass_count
>     evaluation_failure_rate
> }
> ```
>
> | Evaluation Inspections | Evaluation Fails | Evaluation Passes | Evaluation Failure Rate |
> |---|---|---|---|
> | 59,252 | 13,206 | 46,046 | 22.29% (0.22288) |
>
> - **No extra filters needed:** the `evaluation_*` measures already count only results of Pass, Pass w/ Conditions or Fail, dated 2023-01-01 or later.
> - **Totals check out:** 13,206 failures plus 46,046 passes equals 59,252.
> - **This is a different number from `failure_rate`:** that measure divides by all records, including Out of Business, No Entry and Not Ready visits. Because of that, it isn't the right base rate for this question.
> - **2026 is a partial year:** the last record is dated 2026-11-10.
>
> I didn't change any files.

## Comparison

| | Before | After |
|---|---|---|
| Main answer | 22.29% (13,206 / 59,252): **correct** | 22.29% (13,206 / 59,252): correct |
| Malloy queries | 2 (a breakdown by result, then the answer) | 1 |
| Where "evaluable" is defined | By the AI, from the data, as an inline `where:` filter | In the model (`is_evaluable`, `evaluation_*` measures) |
| Evaluation period | Typed by the AI (`inspection_date >= @2023-01-01`) | Built into the measures |
| Warning that the all-records rate is different | Yes. Helped by the old model's agent note on `failure_rate` and by the word "evaluable" in the question | Yes, from the model's descriptions |
| Numerical slips | Side remark gives 18.6% instead of 18.7% | None |

**Why it matters:**
- Before the improvement, a correct answer depended on the AI choosing the
  right result values and the right date filter each time it was asked.
- After it, the definition is part of the model, so every AI session, query
  and dashboard uses the same population. The answer can be traced to a named
  measure.
- This one run does not show that the old model gives wrong answers. It shows
  that the improved model makes the answer reproducible and leaves less to the
  AI's judgement.

## Files

- `before_run.json`: the before run, step by step: prompt, every tool call,
  query results with SQL, and AI text, verbatim.
- `after_run.json`: the same for the after run.

**What was left out of the JSON records:**
- session and message identifiers;
- usage data;
- the list of available tools;
- the full compiled-model dumps (summarised instead);
- the tool-loading step's output.

Local folder paths are replaced with placeholders. The only external address
kept is the public Hugging Face URL of the project's dataset, which already
appears in the model files.
