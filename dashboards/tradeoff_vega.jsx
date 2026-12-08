import React from "react";
import { Controls, Given, VegaChart, useQuery, useUrlState } from "@malloyyo/dashboard";

// Step 5, version 1 of 3: Vega-Lite via <VegaChart>.
// Query: tradeoff_points (dashboards/tradeoff_common.malloy), identical in all
// three versions. Every number, gap and sentence comes from Malloy; the spec
// only folds the one wide row into two points (Model A, Model B).

const MODEL_COLORS = { domain: ["Model A", "Model B"], range: ["#1877F2", "#30C8B4"] };

// [output name, Model A column, Model B column]: column picking only, no math.
const COLUMNS = [
  ["flagged", "model_a_flagged_count", "model_b_flagged_count"],
  ["workload", "model_a_flagged_rate", "model_b_flagged_rate"],
  ["caught", "model_a_true_positives", "model_b_true_positives"],
  ["recall", "model_a_recall", "model_b_recall"],
  ["precision", "model_a_precision", "model_b_precision"],
  ["lift", "model_a_precision_lift", "model_b_precision_lift"],
  ["recall_gap_pp", "a_recall_gap_pp", "b_recall_gap_pp"],
  ["precision_gap_pp", "a_precision_gap_pp", "b_precision_gap_pp"],
  ["line_sample", "a_line_sample", "b_line_sample"],
  ["line_recall", "a_line_recall", "b_line_recall"],
  ["line_random_recall", "a_line_random_recall", "b_line_random_recall"],
  ["line_precision", "a_line_precision", "b_line_precision"],
];

const toPoints = [
  // Two copies of the row, one per model.
  { fold: ["model_a_flagged_rate", "model_b_flagged_rate"], as: ["source_column", "unused"] },
  { calculate: "indexof(datum.source_column, 'model_a') === 0 ? 'Model A' : 'Model B'", as: "model" },
  ...COLUMNS.map(([as, a, b]) => ({ calculate: `datum.model === 'Model A' ? datum.${a} : datum.${b}`, as })),
  { filter: "isValid(datum.workload) && isValid(datum.recall)" },
];

// Tooltip design 1 ("fields"): a labelled table of numbers, formatted by Vega.
const FIELDS_TOOLTIP = [
  { field: "model", title: "Rule" },
  { field: "evaluation_count", title: "Sample: evaluation inspections", format: "," },
  { field: "flagged", title: "Inspections flagged", format: "," },
  { field: "workload", title: "Workload (share flagged)", format: ".1%" },
  { field: "recall", title: "Recall (failures caught)", format: ".1%" },
  { field: "caught", title: "Failures caught", format: "," },
  { field: "recall_gap_pp", title: "Recall vs. random at same workload (pp)", format: "+.1f" },
  { field: "precision", title: "Precision", format: ".1%" },
  { field: "evaluation_failure_rate", title: "Random benchmark precision", format: ".1%" },
  { field: "precision_gap_pp", title: "Precision vs. random (pp)", format: "+.1f" },
  { field: "lift", title: "Lift (1.00 = random)", format: ".2f" },
];

// Tooltip design 2 ("narrative"): four sentences written in Malloy.
const NARRATIVE_TOOLTIP = [
  { field: "line_sample", title: "Sample" },
  { field: "line_recall", title: "Coverage" },
  { field: "line_random_recall", title: "Benchmark" },
  { field: "line_precision", title: "Hit rate" },
];

function spec(tooltip) {
  return {
    width: "container",
    height: 360,
    transform: toPoints,
    layer: [
      {
        // Random flagging: recall equals the share flagged.
        mark: { type: "rule", strokeDash: [6, 4], color: "#888" },
        encoding: {
          x: { datum: 0, type: "quantitative" },
          y: { datum: 0, type: "quantitative" },
          x2: { datum: 1 },
          y2: { datum: 1 },
        },
      },
      {
        mark: { type: "text", text: "Random flagging (recall = share flagged)", color: "#666", align: "left", fontSize: 11 },
        encoding: { x: { datum: 0.04, type: "quantitative" }, y: { datum: 0.1, type: "quantitative" } },
      },
      {
        mark: { type: "point", filled: true, size: 160, opacity: 1, cursor: "pointer" },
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
          tooltip,
        },
      },
      {
        mark: { type: "text", dx: -10, dy: -12, align: "right", fontWeight: "bold" },
        encoding: {
          x: { field: "workload", type: "quantitative" },
          y: { field: "recall", type: "quantitative" },
          text: { field: "model" },
          color: { field: "model", type: "nominal", scale: MODEL_COLORS, legend: null },
        },
      },
    ],
  };
}

const SPECS = { fields: spec(FIELDS_TOOLTIP), narrative: spec(NARRATIVE_TOOLTIP) };
// Kept design: "narrative" (see reflection/step5_comparison.md). <VegaChart>
// shows Vega's default tooltip, which is the browser's native title text: no
// styling or column alignment, so four short sentences read better than an
// eleven-row field list. The field-list design stays reachable with ?~tip=fields.
const KEPT_TOOLTIP = "narrative";

const help = { color: "var(--dash-muted)", margin: "4px 0 12px", lineHeight: 1.5 };
const card = { border: "1px solid var(--dash-border)", borderRadius: "var(--dash-radius, 8px)", padding: 16, background: "var(--dash-panel-bg)" };

export default function Dashboard({ dashboard, givens }) {
  const [tip] = useUrlState("tip", KEPT_TOOLTIP);
  const { rows, loading, error } = useQuery({ query: "tradeoff_points", givens });
  const r = rows && rows[0];
  const empty = !loading && !error && (!r || !r.evaluation_count);
  return (
    <div style={{ maxWidth: 960, margin: "0 auto", padding: 24 }}>
      <h1 style={{ margin: "0 0 6px" }}>{dashboard.title}</h1>
      <p style={help}>
        Each point is a rule tested on evaluable inspections dated 2023-01-01 or later. A rule above the dashed line
        catches a larger share of failures than the share of inspections it uses. Hover a point for details. Comparison version: the preferred dashboard, with key findings and plain-English definitions, is the React + useQuery version.
      </p>
      <Controls>
        <Given name="INSPECTION_DATE" />
        <Given name="ZIP_CODE" />
      </Controls>
      <div style={{ ...card, marginTop: 16 }}>
        {error && <p style={{ ...help, color: "var(--dash-danger)" }}>Query failed: {String(error.message || error)}</p>}
        {empty && <p style={help}>No evaluation inspections match these filters. Evaluation data starts on 2023-01-01.</p>}
        {r && !empty && (
          <p style={{ ...help, margin: "0 0 8px" }}>
            Sample: {Number(r.evaluation_count).toLocaleString()} evaluation inspections.
          </p>
        )}
        <VegaChart spec={SPECS[tip] || SPECS[KEPT_TOOLTIP]} query="tradeoff_points" givens={givens} />
      </div>
    </div>
  );
}
