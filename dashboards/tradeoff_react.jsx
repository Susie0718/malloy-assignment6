import React, { useState } from "react";
import { Controls, Given, useQuery, useUrlState } from "@malloyyo/dashboard";

// Step 5, version 2 of 3: hand-built React + SVG over useQuery rows.
// PREFERRED VERSION after user review (see reflection/step5_comparison.md);
// the Vega-Lite and Plotly versions are kept for comparison.
// Query: tradeoff_points (dashboards/tradeoff_common.malloy), identical in all
// three versions. Every metric and gap comes from Malloy; this file only maps
// the wide row to two points and formats numbers for display (Intl).

const MODELS = [
  { key: "a", name: "Model A", color: "#1877F2" },
  { key: "b", name: "Model B", color: "#30C8B4" },
];

// Column picking only, no arithmetic.
function pointsFrom(r) {
  const pick = (a, b) => (m) => (m === "a" ? r[a] : r[b]);
  const cols = {
    flagged: pick("model_a_flagged_count", "model_b_flagged_count"),
    workload: pick("model_a_flagged_rate", "model_b_flagged_rate"),
    caught: pick("model_a_true_positives", "model_b_true_positives"),
    recall: pick("model_a_recall", "model_b_recall"),
    precision: pick("model_a_precision", "model_b_precision"),
    lift: pick("model_a_precision_lift", "model_b_precision_lift"),
    recallGap: pick("a_recall_gap_pp", "b_recall_gap_pp"),
    precisionGap: pick("a_precision_gap_pp", "b_precision_gap_pp"),
    f1: pick("model_a_f1", "model_b_f1"),
  };
  return MODELS.map((m) => {
    const p = { ...m, sample: r.evaluation_count, benchmark: r.evaluation_failure_rate };
    for (const [k, f] of Object.entries(cols)) p[k] = f(m.key);
    return p;
  }).filter((p) => p.workload != null && p.recall != null);
}

// Display formatting only.
const pctF = new Intl.NumberFormat("en-US", { style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 });
const ppF = new Intl.NumberFormat("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1, signDisplay: "exceptZero" });
const intF = new Intl.NumberFormat("en-US");
const decF = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const pct = (v) => (v == null ? "n/a" : pctF.format(v));
const pp = (v) => (v == null ? "n/a" : `${ppF.format(v)} pp`);
const int = (v) => (v == null ? "n/a" : intF.format(v));
const dec = (v) => (v == null ? "n/a" : decF.format(v));
const f1F = new Intl.NumberFormat("en-US", { minimumFractionDigits: 3, maximumFractionDigits: 3 });
const f1 = (v) => (v == null ? "n/a" : f1F.format(v));

// Chart geometry (SVG viewBox units; the SVG scales to the card width).
const W = 860, H = 440, M = { top: 20, right: 24, bottom: 56, left: 64 };
const PW = W - M.left - M.right, PH = H - M.top - M.bottom;
const sx = (v) => M.left + v * PW;
const sy = (v) => M.top + (1 - v) * PH;
const TICKS = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1];

// The rows both tooltip designs show.
function DetailRows({ p }) {
  const rows = [
    ["Sample (evaluation inspections)", int(p.sample)],
    ["Inspections flagged", int(p.flagged)],
    ["Workload (share flagged)", pct(p.workload)],
    ["Recall (failures caught)", `${pct(p.recall)} · ${int(p.caught)}`],
    ["Recall vs. random, same workload", pp(p.recallGap)],
    ["Precision", pct(p.precision)],
    ["Random benchmark precision", pct(p.benchmark)],
    ["Precision vs. random", `${pp(p.precisionGap)} · lift ${dec(p.lift)}`],
    ["F1 (balance of recall and precision)", f1(p.f1)],
  ];
  return (
    <table style={{ borderCollapse: "collapse", fontSize: 13, width: "100%" }}>
      <tbody>
        {rows.map(([k, v]) => (
          <tr key={k}>
            <td style={{ color: "var(--dash-muted)", padding: "2px 12px 2px 0", whiteSpace: "nowrap" }}>{k}</td>
            <td style={{ textAlign: "right", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap", fontWeight: 600 }}>{v}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const Swatch = ({ color }) => (
  <span style={{ display: "inline-block", width: 10, height: 10, borderRadius: 5, background: color, marginRight: 6 }} />
);

// Tooltip design 1 ("floating"): a card anchored next to the hovered point.
// The points sit at 80–90% workload, so the card opens to the LEFT of a point
// in the right half of the chart, and below it near the top.
function FloatingCard({ p }) {
  const leftPct = (sx(p.workload) / W) * 100;
  const topPct = (sy(p.recall) / H) * 100;
  const openLeft = leftPct > 50;
  return (
    <div
      role="tooltip"
      data-tooltip="floating"
      style={{
        position: "absolute",
        top: `${topPct}%`,
        left: `${leftPct}%`,
        transform: `translate(${openLeft ? "calc(-100% - 14px)" : "14px"}, ${topPct < 30 ? "0" : "-50%"})`,
        background: "var(--dash-bg, #fff)",
        border: `2px solid ${p.color}`,
        borderRadius: 8,
        padding: "10px 12px",
        boxShadow: "0 4px 16px rgba(0,0,0,0.15)",
        pointerEvents: "none",
        minWidth: 300,
        zIndex: 2,
      }}
    >
      <div style={{ fontWeight: 700, marginBottom: 6 }}><Swatch color={p.color} />{p.name}</div>
      <DetailRows p={p} />
    </div>
  );
}

// Tooltip design 2 ("panel"): a fixed detail panel beside the chart that
// shows the hovered or focused point (and Model B by default).
function SidePanel({ p }) {
  return (
    // Fixed width: if the panel grew with its content it would shrink the chart,
    // move the point out from under the cursor and fire mouseleave (flicker).
    <aside data-tooltip="panel" style={{ border: "1px solid var(--dash-border)", borderRadius: 8, padding: 12, width: 380, flex: "none", boxSizing: "border-box" }}>
      {p ? (
        <>
          <div style={{ fontWeight: 700, marginBottom: 6 }}><Swatch color={p.color} />{p.name}</div>
          <DetailRows p={p} />
        </>
      ) : (
        <p style={{ color: "var(--dash-muted)", margin: 0 }}>Hover or focus a point to see its details.</p>
      )}
    </aside>
  );
}

function Scatter({ points, active, setActive }) {
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", height: "auto", display: "block" }} role="img"
      aria-label="Scatter plot of workload against recall for Model A and Model B">
      {/* grid + axes */}
      {TICKS.map((t) => (
        <g key={t}>
          <line x1={sx(t)} x2={sx(t)} y1={M.top} y2={M.top + PH} stroke="var(--dash-border, #e4e6eb)" />
          <line x1={M.left} x2={M.left + PW} y1={sy(t)} y2={sy(t)} stroke="var(--dash-border, #e4e6eb)" />
          <text x={sx(t)} y={M.top + PH + 18} textAnchor="middle" fontSize="11" fill="currentColor">{`${t * 100}%`}</text>
          <text x={M.left - 8} y={sy(t) + 4} textAnchor="end" fontSize="11" fill="currentColor">{`${t * 100}%`}</text>
        </g>
      ))}
      <text x={M.left + PW / 2} y={H - 12} textAnchor="middle" fontSize="12" fontWeight="600" fill="currentColor">
        Workload: share of inspections flagged
      </text>
      <text transform={`translate(16 ${M.top + PH / 2}) rotate(-90)`} textAnchor="middle" fontSize="12" fontWeight="600" fill="currentColor">
        Recall: share of actual failures caught
      </text>
      {/* random benchmark: recall = share flagged */}
      <line x1={sx(0)} y1={sy(0)} x2={sx(1)} y2={sy(1)} stroke="#888" strokeDasharray="6 4" />
      <text x={sx(0.04)} y={sy(0.1)} fontSize="11" fill="#666">Random flagging (recall = share flagged)</text>
      {/* points */}
      {points.map((p) => (
        <g key={p.key}>
          <circle
            data-model={p.name}
            cx={sx(p.workload)}
            cy={sy(p.recall)}
            r={active === p.key ? 10 : 8}
            fill={p.color}
            stroke="#fff"
            strokeWidth="2"
            tabIndex={0}
            aria-label={`${p.name}: workload ${pct(p.workload)}, recall ${pct(p.recall)}`}
            style={{ cursor: "pointer", outline: "none" }}
            onMouseEnter={() => setActive(p.key)}
            onMouseLeave={() => setActive(null)}
            onFocus={() => setActive(p.key)}
            onBlur={() => setActive(null)}
          />
          <text x={sx(p.workload) - 12} y={sy(p.recall) - 12} textAnchor="end" fontSize="12" fontWeight="700" fill={p.color}>
            {p.name}
          </text>
        </g>
      ))}
    </svg>
  );
}

// Key findings: every sentence (numbers and "higher"/"lower") is built in Malloy
// (line_headline, line_tradeoff, line_efficiency) so it follows the filters.
function KeyFindings({ r }) {
  const items = [
    ["Coverage", r.line_headline],
    ["Workload trade-off", r.line_tradeoff],
    ["Targeting efficiency vs. random", r.line_efficiency],
  ];
  return (
    <section data-section="findings" style={{ ...card, marginTop: 16 }}>
      <h2 style={{ fontSize: 16, margin: "0 0 8px" }}>Key findings for this selection</h2>
      <ul style={{ margin: 0, paddingLeft: 18, lineHeight: 1.55 }}>
        {items.map(([k, v]) => (
          <li key={k} style={{ marginBottom: 6 }}><strong>{k}:</strong> {v}</li>
        ))}
      </ul>
      <p style={{ ...help, margin: "8px 0 0", fontSize: 13 }}>
        How to read this: if the extra inspections per extra failure is close to the random figure, Model B's additional
        flags find failures about as often as random picks would. A lift near 1.00 means a model's flagged list fails at
        about the same rate as a random list of the same size.
      </p>
    </section>
  );
}

// Plain-English definitions (static text; requested by both reviewers).
const GLOSSARY = [
  ["Workload", "The share of inspections a model flags. More flags means more inspector visits."],
  ["Recall", "Of all the inspections that actually failed, the share the model flagged. Higher recall = fewer missed failures."],
  ["Precision", "Of the inspections the model flagged, the share that actually failed. Higher precision = less wasted effort."],
  ["Random baseline", "What you would get by flagging the same number of inspections at random. Random picks catch failures in proportion to how many you pick (the dashed line), and their precision equals the overall failure rate."],
  ["Lift", "Precision divided by the random baseline. 1.00 means no better than random; 1.20 would mean flagged inspections fail 20% more often than random picks."],
  ["F1", "One score (0 to 1) that combines recall and precision; it rises only when both are reasonably high."],
  ["pp (percentage points)", "The plain difference between two percentages, e.g. 82% vs. 80% is +2 pp."],
];

function Glossary() {
  return (
    <section data-section="glossary" style={{ ...card, marginTop: 16 }}>
      <h2 style={{ fontSize: 16, margin: "0 0 8px" }}>How to read these numbers</h2>
      <dl style={{ display: "grid", gridTemplateColumns: "minmax(140px, max-content) 1fr", gap: "6px 16px", margin: 0, fontSize: 14, lineHeight: 1.5 }}>
        {GLOSSARY.map(([term, text]) => (
          <React.Fragment key={term}>
            <dt style={{ fontWeight: 600 }}>{term}</dt>
            <dd style={{ margin: 0, color: "var(--dash-muted)" }}>{text}</dd>
          </React.Fragment>
        ))}
      </dl>
    </section>
  );
}

// Kept design: "floating" (see reflection/step5_comparison.md). The panel
// design stays reachable for comparison with ?~tip=panel.
const KEPT_TOOLTIP = "floating";

const help = { color: "var(--dash-muted)", margin: "4px 0 12px", lineHeight: 1.5 };
const card = { border: "1px solid var(--dash-border)", borderRadius: "var(--dash-radius, 8px)", padding: 16, background: "var(--dash-panel-bg)" };

export default function Dashboard({ dashboard, givens }) {
  const [tip] = useUrlState("tip", KEPT_TOOLTIP);
  const [active, setActive] = useState(null);
  const { rows, loading, error } = useQuery({ query: "tradeoff_points", givens });
  const r = rows && rows[0];
  const empty = !loading && !error && (!r || !r.evaluation_count);
  const points = r && !empty ? pointsFrom(r) : [];
  const activePoint = points.find((p) => p.key === active);
  const design = tip === "panel" ? "panel" : "floating";

  return (
    <div style={{ maxWidth: design === "panel" ? 1240 : 960, margin: "0 auto", padding: 24 }}>
      <h1 style={{ margin: "0 0 6px" }}>{dashboard.title}</h1>
      <p style={help}>
        Each point is a rule tested on evaluable inspections dated 2023-01-01 or later. A rule above the dashed line
        catches a larger share of failures than the share of inspections it uses. Hover a point for details.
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
          <p style={{ ...help, margin: "0 0 8px" }}>Sample: {int(r.evaluation_count)} evaluation inspections.</p>
        )}
        <div style={{ display: "flex", gap: 16, alignItems: "flex-start" }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: "flex", gap: 16, fontSize: 12, marginBottom: 4 }}>
              {MODELS.map((m) => <span key={m.key}><Swatch color={m.color} />{m.name}</span>)}
            </div>
            {/* The card is positioned in % of this wrapper, which holds only the SVG. */}
            <div style={{ position: "relative" }}>
              <Scatter points={points} active={active} setActive={setActive} />
              {design === "floating" && activePoint && <FloatingCard p={activePoint} />}
            </div>
          </div>
          {design === "panel" && <SidePanel p={activePoint} />}
        </div>
      </div>
      {r && !empty && <KeyFindings r={r} />}
      <Glossary />
    </div>
  );
}
