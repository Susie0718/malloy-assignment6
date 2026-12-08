import React from "react";
import { Controls, Given, VegaChart, useQuery } from "@malloyyo/dashboard";

// Companion page to the built-in model_comparison dashboard.
//
// A custom dashboard cannot use the built-in Malloy renderer, so this page
// holds ONLY the charts the built-in tags cannot draw: Model A and Model B as
// side-by-side bars/points from one-row, one-column-per-rule measures, a
// scatter with a random-flagging reference line, and the outcome breakdown.
// Every chart reads the `ab_metrics` query (existing model measures + shared
// baselines, same date/ZIP filters), so every bar, point and baseline follows
// the filters.

// Same blue/teal the built-in Malloy charts use for the 1st/2nd series, so
// Model A and Model B match the model_comparison dashboard.
const MODEL_COLORS = { domain: ["Model A", "Model B"], range: ["#1877F2", "#30C8B4"] };

const modelOf = "indexof(datum.key, 'model_a') === 0 ? 'Model A' : 'Model B'";

// 1. Precision / recall / F1 side by side, with a tick for what random
//    flagging would score at the same workload.
const metricsSpec = {
  height: 260,
  width: "container",
  transform: [
    {
      fold: [
        "model_a_precision", "model_a_recall", "model_a_f1",
        "model_b_precision", "model_b_recall", "model_b_f1",
      ],
      as: ["key", "value"],
    },
    { calculate: modelOf, as: "model" },
    {
      calculate:
        "indexof(datum.key, 'precision') >= 0 ? 'Precision' : indexof(datum.key, 'recall') >= 0 ? 'Recall' : 'F1'",
      as: "metric",
    },
    {
      calculate:
        "datum.metric === 'Precision' ? datum.evaluation_failure_rate" +
        " : datum.metric === 'Recall' ? (datum.model === 'Model A' ? datum.model_a_flagged_rate : datum.model_b_flagged_rate)" +
        " : (datum.model === 'Model A' ? datum.random_f1_at_a_workload : datum.random_f1_at_b_workload)",
      as: "random_baseline",
    },
    {
      calculate:
        "datum.metric === 'F1' ? format(datum.value, '.3f') : format(datum.value, '.1%')",
      as: "label",
    },
  ],
  encoding: {
    x: { field: "metric", type: "nominal", sort: ["Precision", "Recall", "F1"], title: null, axis: { labelAngle: 0 } },
    xOffset: { field: "model", type: "nominal", sort: ["Model A", "Model B"] },
  },
  layer: [
    {
      mark: { type: "bar", tooltip: true },
      encoding: {
        y: { field: "value", type: "quantitative", title: "Score (0–1)", scale: { domain: [0, 1] } },
        color: { field: "model", type: "nominal", scale: MODEL_COLORS, title: null, legend: { orient: "top" } },
        tooltip: [
          { field: "model", title: "Rule" },
          { field: "metric", title: "Metric" },
          { field: "label", title: "Value" },
          { field: "random_baseline", title: "Random at same workload", format: ".3f" },
        ],
      },
    },
    {
      mark: { type: "text", dy: -6, fontSize: 11 },
      encoding: {
        y: { field: "value", type: "quantitative" },
        text: { field: "label" },
      },
    },
    {
      mark: { type: "tick", color: "#222", thickness: 2, size: 34 },
      encoding: {
        y: { field: "random_baseline", type: "quantitative" },
        tooltip: [
          { field: "model", title: "Rule" },
          { field: "metric", title: "Metric" },
          { field: "random_baseline", title: "Random flagging at this rule's workload", format: ".3f" },
        ],
      },
    },
  ],
};

// 2. Workload: what each rule's flags turn into (the confusion matrix as
//    stacked bars). The two "flagged" segments together are the workload.
const outcomeKeys = {
  true_positives: ["Caught (flagged, failed)", 1],
  false_positives: ["No failure found (flagged, passed)", 2],
  false_negatives: ["Missed (not flagged, failed)", 3],
  true_negatives: ["Skipped (not flagged, passed)", 4],
};
const outcomeExpr = (i) =>
  Object.entries(outcomeKeys)
    .map(([k, v]) => `indexof(datum.key, '${k}') >= 0 ? ${i === 0 ? `'${v[0]}'` : v[1]}`)
    .join(" : ") + " : null";

const workloadSpec = {
  height: 140,
  width: "container",
  transform: [
    {
      fold: [
        "model_a_true_positives", "model_a_false_positives", "model_a_false_negatives", "model_a_true_negatives",
        "model_b_true_positives", "model_b_false_positives", "model_b_false_negatives", "model_b_true_negatives",
      ],
      as: ["key", "count"],
    },
    { calculate: modelOf, as: "model" },
    { calculate: outcomeExpr(0), as: "outcome" },
    { calculate: outcomeExpr(1), as: "outcome_order" },
    { calculate: "datum.evaluation_count > 0 ? datum.count / datum.evaluation_count : null", as: "share" },
  ],
  mark: { type: "bar", tooltip: true },
  encoding: {
    y: { field: "model", type: "nominal", title: null, sort: ["Model A", "Model B"] },
    x: { field: "count", type: "quantitative", stack: "zero", title: "Evaluation inspections", axis: { format: ",d" } },
    color: {
      field: "outcome",
      type: "nominal",
      title: null,
      scale: {
        domain: Object.values(outcomeKeys).map((v) => v[0]),
        range: ["#C0392B", "#F5B7B1", "#7D3C98", "#D5D8DC"],
      },
      legend: { orient: "bottom", direction: "horizontal", columns: 4, labelLimit: 0, columnPadding: 24 },
    },
    order: { field: "outcome_order", type: "quantitative" },
    tooltip: [
      { field: "model", title: "Rule" },
      { field: "outcome", title: "Outcome" },
      { field: "count", title: "Inspections", format: "," },
      { field: "share", title: "Share of evaluation inspections", format: ".1%" },
    ],
  },
};

// 3. Workload vs recall, against the diagonal a random rule would sit on.
const tradeoffSpec = {
  height: 300,
  width: "container",
  transform: [
    { fold: ["model_a_flagged_rate", "model_b_flagged_rate"], as: ["key", "workload"] },
    { calculate: modelOf, as: "model" },
    { calculate: "datum.model === 'Model A' ? datum.model_a_recall : datum.model_b_recall", as: "recall" },
    { calculate: "datum.model === 'Model A' ? datum.model_a_precision : datum.model_b_precision", as: "precision" },
    { calculate: "datum.model === 'Model A' ? datum.model_a_flagged_count : datum.model_b_flagged_count", as: "flagged" },
    { calculate: "datum.model === 'Model A' ? datum.model_a_precision_lift : datum.model_b_precision_lift", as: "lift" },
  ],
  layer: [
    {
      mark: { type: "rule", strokeDash: [6, 4], color: "#888" },
      encoding: {
        x: { datum: 0, type: "quantitative" },
        y: { datum: 0, type: "quantitative" },
        x2: { datum: 1 },
        y2: { datum: 1 },
      },
    },
    {
      mark: { type: "text", text: "Random flagging (recall = share flagged)", color: "#666", angle: 0, align: "left", fontSize: 11 },
      encoding: {
        x: { datum: 0.05, type: "quantitative" },
        y: { datum: 0.12, type: "quantitative" },
      },
    },
    {
      mark: { type: "point", filled: true, size: 140, tooltip: true },
      encoding: {
        x: {
          field: "workload", type: "quantitative", title: "Workload: share of inspections flagged",
          scale: { domain: [0, 1] }, axis: { format: "%" },
        },
        y: {
          field: "recall", type: "quantitative", title: "Recall: share of actual failures caught",
          scale: { domain: [0, 1] }, axis: { format: "%" },
        },
        color: { field: "model", type: "nominal", scale: MODEL_COLORS, title: null, legend: { orient: "top" } },
        tooltip: [
          { field: "model", title: "Rule" },
          { field: "flagged", title: "Inspections flagged", format: "," },
          { field: "workload", title: "Share flagged", format: ".1%" },
          { field: "recall", title: "Recall", format: ".1%" },
          { field: "precision", title: "Precision", format: ".1%" },
          { field: "lift", title: "Precision lift vs random", format: ".2f" },
        ],
      },
    },
    {
      mark: { type: "text", align: "right", dx: -10, dy: -8, fontSize: 12, fontWeight: "bold" },
      encoding: {
        x: { field: "workload", type: "quantitative" },
        y: { field: "recall", type: "quantitative" },
        text: { field: "model" },
        color: { field: "model", type: "nominal", scale: MODEL_COLORS, legend: null },
      },
    },
  ],
};

const card = {
  border: "1px solid var(--dash-border)",
  borderRadius: "var(--dash-radius, 8px)",
  background: "var(--dash-panel-bg)",
  padding: 16,
  minWidth: 0,
};
const sectionTitle = { margin: "28px 0 4px", fontSize: 18 };
const help = { margin: "0 0 12px", color: "var(--dash-muted)", fontSize: 14, lineHeight: 1.45 };
const cardTitle = { margin: "0 0 4px", fontSize: 15 };

const pct = (v) => (v == null ? "—" : `${(v * 100).toFixed(1)}%`);
const int = (v) => (v == null ? "—" : Number(v).toLocaleString());
// Difference between two rates, in percentage points.
const pp = (a, b) => (a == null || b == null ? "—" : `${(b - a) * 100 >= 0 ? "+" : ""}${((b - a) * 100).toFixed(1)} pp`);

// A one-sentence reading of the current selection, computed from the same
// filtered row the charts use.
function Headline({ givens }) {
  const { rows, loading, error } = useQuery({ query: "ab_metrics", givens });
  if (loading) return <p style={help}>Loading…</p>;
  if (error) return <p style={{ ...help, color: "var(--dash-danger)" }}>Query failed: {String(error.message || error)}</p>;
  const r = rows && rows[0];
  if (!r || !r.evaluation_count) {
    return (
      <p style={help}>
        No evaluation inspections match these filters. Evaluation data starts on 2023-01-01.
      </p>
    );
  }
  return (
    <div style={{ ...card, margin: "12px 0" }}>
      <b>In this selection ({int(r.evaluation_count)} evaluation inspections, {pct(r.evaluation_failure_rate)} failed):</b>{" "}
      Model B flags {int(r.model_b_extra_flagged)} more inspections than Model A ({pct(r.model_a_flagged_rate)} →{" "}
      {pct(r.model_b_flagged_rate)} of all inspections, {pp(r.model_a_flagged_rate, r.model_b_flagged_rate)}) and
      catches {int(r.model_b_extra_true_positives)} more failures (recall {pct(r.model_a_recall)} →{" "}
      {pct(r.model_b_recall)}, {pp(r.model_a_recall, r.model_b_recall)}). Precision is {pct(r.model_a_precision)} for
      A and {pct(r.model_b_precision)} for B ({pp(r.model_a_precision, r.model_b_precision)}). Picking inspections at
      random would give {pct(r.evaluation_failure_rate)}.
    </div>
  );
}

export default function Dashboard({ dashboard, givens }) {
  return (
    <div style={{ maxWidth: 1280, margin: "0 auto", padding: 24 }}>
      <h1 style={{ margin: "0 0 6px" }}>{dashboard.title}</h1>
      <p style={help}>
        This page goes with the <b>Model A vs Model B: Inspection Rule Comparison</b> dashboard (the
        scorecard, year trends, facility types and audit). Both rules are tested on evaluable inspections
        (Pass, Pass w/ Conditions, Fail) dated <b>2023-01-01 or later</b>. <b>Model A</b> flags High-risk
        facilities. <b>Model B</b> flags High-risk facilities <i>or</i> one of 8 facility types fixed from
        2010–2022 data.
      </p>

      <Controls>
        <Given name="INSPECTION_DATE" />
        <Given name="ZIP_CODE" />
      </Controls>
      <p style={{ ...help, fontSize: 13, marginTop: 8 }}>
        The filters apply to every chart and baseline on this page. Risk Level and Facility Type filters are
        left out on purpose: each rule is built from one of them, so filtering on either would make a rule
        flag everything or nothing.
      </p>

      <Headline givens={givens} />

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(420px, 1fr))", gap: 16 }}>
        <div style={card}>
          <h3 style={cardTitle}>Workload vs. failures caught</h3>
          <p style={help}>
            A useful rule sits well above the dashed line: it catches more failures than the share of
            inspections it uses. Points on the line are no better than random.
          </p>
          <VegaChart spec={tradeoffSpec} query="ab_metrics" givens={givens} />
        </div>
        <div style={card}>
          <h3 style={cardTitle}>Precision, recall and F1</h3>
          <p style={help}>Bars are the rules. Black ticks show random flagging at the same workload.</p>
          <VegaChart spec={metricsSpec} query="ab_metrics" givens={givens} />
        </div>
      </div>
      <div style={{ ...card, marginTop: 16 }}>
        <h3 style={cardTitle}>Where each rule's inspections go</h3>
        <p style={help}>
          The two red segments together are the workload: "Caught" are flagged inspections that failed, "No failure
          found" are flagged inspections that passed. Purple is failures the rule missed.
        </p>
        <VegaChart spec={workloadSpec} query="ab_metrics" givens={givens} />
      </div>

      <p style={{ ...help, marginTop: 24, fontSize: 13 }}>
        Limitations: risk level and facility type are each facility's current values, which may differ from
        the inspection date. Re-inspections are included, and they fail less often than first visits. 2026
        is incomplete (last record 2026-11-10).
      </p>
    </div>
  );
}
