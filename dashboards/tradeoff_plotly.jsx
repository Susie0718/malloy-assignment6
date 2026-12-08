import React, { useEffect, useRef } from "react";
import Plotly from "plotly.js-dist-min";
import { Controls, Given, useQuery, useUrlState } from "@malloyyo/dashboard";

// Step 5, version 3 of 3: Plotly (plotly.js-dist-min, bundled from
// node_modules; the dashboard frame has no network, so no CDN).
// Query: tradeoff_points (dashboards/tradeoff_common.malloy), identical in all
// three versions. Every metric, gap and sentence comes from Malloy; this file
// only maps the wide row to two traces. Number formats in the hover template
// are display-only d3-format strings.

const MODELS = [
  { key: "a", name: "Model A", color: "#1877F2" },
  { key: "b", name: "Model B", color: "#30C8B4" },
];

// Column picking only, no arithmetic. customdata order is used by TEMPLATE.
function customdataFor(r, k) {
  const c = (a, b) => (k === "a" ? r[a] : r[b]);
  return [
    r.evaluation_count,
    c("model_a_flagged_count", "model_b_flagged_count"),
    c("model_a_true_positives", "model_b_true_positives"),
    c("a_recall_gap_pp", "b_recall_gap_pp"),
    c("model_a_precision", "model_b_precision"),
    r.evaluation_failure_rate,
    c("a_precision_gap_pp", "b_precision_gap_pp"),
    c("model_a_precision_lift", "model_b_precision_lift"),
  ];
}

// Tooltip design 1 ("template"): an hovertemplate table over customdata.
const TEMPLATE =
  "<b>%{fullData.name}</b><br>" +
  "Sample: %{customdata[0]:,} evaluation inspections<br>" +
  "Flagged: %{customdata[1]:,}  ·  workload <b>%{x:.1%}</b><br>" +
  "Recall: <b>%{y:.1%}</b>  (%{customdata[2]:,} failures caught)<br>" +
  "Recall vs. random, same workload: <b>%{customdata[3]:+.1f} pp</b><br>" +
  "Precision: <b>%{customdata[4]:.1%}</b>  vs. random %{customdata[5]:.1%}<br>" +
  "Precision vs. random: <b>%{customdata[6]:+.1f} pp</b>  ·  lift %{customdata[7]:.2f}" +
  "<extra></extra>";

// Tooltip design 2 ("narrative"): the four sentences written in Malloy.
function narrativeFor(r, k) {
  const c = (a, b) => (k === "a" ? r[a] : r[b]);
  return [
    `<b>${c("a_line_sample", "b_line_sample")}</b>`,
    c("a_line_recall", "b_line_recall"),
    c("a_line_random_recall", "b_line_random_recall"),
    c("a_line_precision", "b_line_precision"),
  ].join("<br>");
}

function traces(r, design) {
  return MODELS.map((m) => {
    const x = m.key === "a" ? r.model_a_flagged_rate : r.model_b_flagged_rate;
    const y = m.key === "a" ? r.model_a_recall : r.model_b_recall;
    const ok = x != null && y != null;
    const base = {
      type: "scatter",
      mode: "markers+text",
      name: m.name,
      x: ok ? [x] : [],
      y: ok ? [y] : [],
      text: ok ? [m.name] : [],
      textposition: "top left",
      textfont: { color: m.color, size: 12, family: "inherit" },
      marker: { color: m.color, size: 14, line: { color: "#fff", width: 2 } },
      hoverlabel: { bgcolor: "#fff", bordercolor: m.color, font: { color: "#1c1e21", size: 12 }, align: "left" },
    };
    return design === "narrative"
      ? { ...base, hovertext: ok ? [narrativeFor(r, m.key)] : [], hoverinfo: "text" }
      : { ...base, customdata: ok ? [customdataFor(r, m.key)] : [], hovertemplate: TEMPLATE };
  });
}

const LAYOUT = {
  height: 440,
  margin: { t: 30, r: 20, b: 60, l: 70 },
  paper_bgcolor: "rgba(0,0,0,0)",
  plot_bgcolor: "rgba(0,0,0,0)",
  font: { size: 12 },
  showlegend: true,
  legend: { orientation: "h", x: 0, y: 1.08 },
  hovermode: "closest",
  xaxis: { title: { text: "<b>Workload: share of inspections flagged</b>" }, range: [0, 1], tickformat: ".0%", dtick: 0.1, zeroline: false, gridcolor: "#e4e6eb" },
  yaxis: { title: { text: "<b>Recall: share of actual failures caught</b>" }, range: [0, 1], tickformat: ".0%", dtick: 0.1, zeroline: false, gridcolor: "#e4e6eb" },
  shapes: [
    // Random flagging: recall equals the share flagged.
    { type: "line", x0: 0, y0: 0, x1: 1, y1: 1, line: { color: "#888", dash: "dash", width: 1 } },
  ],
  annotations: [
    { x: 0.04, y: 0.1, text: "Random flagging (recall = share flagged)", showarrow: false, xanchor: "left", font: { color: "#666", size: 11 } },
  ],
};

// Kept design: "template" (see reflection/step5_comparison.md). The narrative
// design stays reachable for comparison with ?~tip=narrative.
const KEPT_TOOLTIP = "template";

function PlotlyScatter({ row, design }) {
  const ref = useRef(null);
  useEffect(() => {
    if (!ref.current) return;
    const data = row ? traces(row, design) : MODELS.map((m) => ({ type: "scatter", mode: "markers", name: m.name, x: [], y: [], marker: { color: m.color } }));
    Plotly.react(ref.current, data, LAYOUT, { responsive: true, displaylogo: false, modeBarButtonsToRemove: ["lasso2d", "select2d"] });
  }, [row, design]);
  useEffect(() => () => { if (ref.current) Plotly.purge(ref.current); }, []);
  // Explicit height: with responsive:true Plotly sizes its container to 100% of
  // this div, which otherwise collapses to 0 and lets the chart overflow the card.
  return <div ref={ref} data-chart="plotly" style={{ width: "100%", height: LAYOUT.height }} />;
}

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
        {loading && <p style={help}>Loading…</p>}
        {error && <p style={{ ...help, color: "var(--dash-danger)" }}>Query failed: {String(error.message || error)}</p>}
        {empty && <p style={help}>No evaluation inspections match these filters. Evaluation data starts on 2023-01-01.</p>}
        {r && !empty && (
          <p style={{ ...help, margin: "0 0 8px" }}>Sample: {Number(r.evaluation_count).toLocaleString("en-US")} evaluation inspections.</p>
        )}
        <PlotlyScatter row={r && !empty ? r : null} design={tip === "narrative" ? "narrative" : "template"} />
      </div>
    </div>
  );
}
