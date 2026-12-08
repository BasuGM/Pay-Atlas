"use client";

import { ListFilter, RotateCcw } from "lucide-react";
import { useMemo } from "react";
import { useComparison, useDataset, type Dataset } from "@/lib/client-state";
import { configurationUrl, defaultCompare, type CompareConfig } from "@/lib/configuration";
import { blue, histogramFigure, teal } from "@/lib/figures";
import { emptyFilters, filterPostings, type Filters } from "@/lib/filters";
import { count, inr, lpa, percent } from "@/lib/format";
import { calculateMetric, compensationDifference, midpointValues, sharedHistograms, summarize, type MetricResult } from "@/lib/stats";
import { DatasetState } from "./dataset-state";
import { SelectField } from "./select-field";
import { FilterChips, FilterFields, filterSummary } from "./filters";
import { Grapher } from "./grapher";
import { DialogPanel } from "./ui/dialog";

type Segment = "a" | "b";
const presetFilters: { label: string; a: Filters; b: Filters }[] = [
  { label: "Bengaluru vs Hyderabad", a: defaultCompare.a, b: defaultCompare.b },
  { label: "Software engineering vs data engineering",
    a: { ...emptyFilters, categories: { role_family: ["software-eng"] } }, b: { ...emptyFilters, title: "data engineer" } },
  { label: "Entry-level vs senior positions",
    a: { ...emptyFilters, categories: { seniority: ["entry"] } }, b: { ...emptyFilters, categories: { seniority: ["senior"] } } },
  { label: "4–6 years vs 7–10 years",
    a: { ...emptyFilters, categories: { experience_band: ["4-6 yrs"] } }, b: { ...emptyFilters, categories: { experience_band: ["7-10 yrs"] } } },
];

function segmentResults(data: Dataset, filters: Filters) {
  const rows = filterPostings(data.rows, filters);
  const midpoints = midpointValues(rows);
  return {
    postingCount: rows.length, midpoints, summary: summarize(midpoints),
    minimum: calculateMetric(rows, "minMedian"), maximum: calculateMetric(rows, "maxMedian"), range: calculateMetric(rows, "rangeMedian"),
  };
}

function segmentName(data: Dataset, filters: Filters) {
  for (const dimension of ["city", "role_family", "company", "industry_category", "seniority", "experience_band", "job_title"] as const) {
    const keys = filters.categories[dimension];
    if (keys?.length === 1) return data.categories[dimension].get(keys[0])?.label ?? keys[0];
    if (keys && keys.length > 1) return `${keys.length} selected categories`;
  }
  return filters.title ? `Titles containing “${filters.title}”` : filterSummary(filters) ? "Filtered postings" : "All postings";
}

function SegmentControls({ segment, data, filters, onChange, n, color }: {
  segment: Segment; data: Dataset; filters: Filters; onChange: (value: Filters) => void; n: number; color: string;
}) {
  const id = segment.toUpperCase();
  const active = filterSummary(filters);
  return <section className="comparison-segment" style={{ borderTopColor: color }} aria-label={`Segment ${id} settings`}>
    <div className="segment-heading">
      <div><p>Segment {id}</p><h2>{segmentName(data, filters)}</h2></div>
      <DialogPanel title={`Segment ${id} filters`} description="These filters apply to this segment." className="segment-dialog"
        trigger={<button type="button" className="button secondary" aria-label={`Edit segment ${id} filters`}><ListFilter size={16} /> Filters</button>}>
        <div className="dialog-filter-scroll"><FilterFields filters={filters} onChange={onChange} categories={data.categories} /></div>
        <div className="dialog-filter-footer">
          <button type="button" className="plain-button" onClick={() => onChange(emptyFilters)} disabled={!active}><RotateCcw size={15} />Clear segment filters</button>
        </div>
      </DialogPanel>
    </div>
    <p className="segment-sample" aria-live="polite"><strong>{count(n)}</strong> matching postings</p>
    <FilterChips filters={filters} onChange={onChange} categories={data.categories} />
  </section>;
}

function SalaryCell({ result }: { result: MetricResult }) {
  return <td>{result.value === null ? "—" : inr(result.value)}<small>{count(result.observations)} observations</small></td>;
}

export function Comparison() {
  const { data, failed, retry } = useDataset();
  const { config, update, ready, invalidUrl } = useComparison();
  const a = useMemo(() => data ? segmentResults(data, config.a) : null, [data, config.a]);
  const b = useMemo(() => data ? segmentResults(data, config.b) : null, [data, config.b]);
  const bins = useMemo(() => a && b ? sharedHistograms([a.midpoints, b.midpoints]) : null, [a, b]);
  if (!data || !ready || !a || !b || !bins) return <DatasetState failed={failed} retry={retry} />;

  const labelA = `A · ${segmentName(data, config.a)}`;
  const labelB = `B · ${segmentName(data, config.b)}`;
  const activeA = config.visible !== "b";
  const activeB = config.visible !== "a";
  const activePreset = presetFilters.findIndex((preset) =>
    JSON.stringify(preset.a) === JSON.stringify(config.a) && JSON.stringify(preset.b) === JSON.stringify(config.b));
  const chart = histogramFigure("Advertised salary distributions",
    config.scale === "share"
      ? "Share of each segment’s salary observations in the same annual salary bands."
      : "Number of salary observations in each annual salary band, using the same bands for both segments.",
    [
      { key: "a", label: labelA, color: blue, n: a.summary.n, bins: bins[0], visible: activeA },
      { key: "b", label: labelB, color: teal, n: b.summary.n, bins: bins[1], visible: activeB },
    ], config.scale);
  const difference = compensationDifference(a.summary.median, b.summary.median);
  const updateSegment = (segment: Segment, filters: Filters) => update({ ...config, [segment]: filters });
  const signed = (value: number, format: (number: number) => string) => `${value > 0 ? "+" : ""}${format(value)}`;
  const comparativeStats = [
    ["Mean salary midpoint", a.summary.mean, b.summary.mean],
    ["25th percentile", a.summary.p25, b.summary.p25],
    ["75th percentile", a.summary.p75, b.summary.p75],
    ["90th percentile", a.summary.p90, b.summary.p90],
  ] as const;
  return <>
    {invalidUrl && <p className="notice" role="status">This shared configuration could not be opened. The default comparison is shown.</p>}
    <div className="comparison-options">
      <SelectField label="Comparison examples" value={activePreset < 0 ? "" : activePreset} onChange={(value) => {
        const preset = presetFilters[Number(value)];
        if (preset) update({ ...config, a: preset.a, b: preset.b, visible: "both" });
      }}>
        <option value="" disabled>Custom comparison</option>
        {presetFilters.map((preset, index) => <option key={preset.label} value={index}>{preset.label}</option>)}
      </SelectField>
      <button className="plain-button" type="button" onClick={() => update(defaultCompare)}><RotateCcw size={15} /> Reset comparison</button>
    </div>
    <div className="comparison-segments">
      <SegmentControls segment="a" data={data} filters={config.a} onChange={(filters) => updateSegment("a", filters)} n={a.postingCount} color={blue} />
      <SegmentControls segment="b" data={data} filters={config.b} onChange={(filters) => updateSegment("b", filters)} n={b.postingCount} color={teal} />
    </div>
    <dl className="comparison-strip">
      <div><dt>Median · Segment A</dt><dd>{a.summary.median === null ? "—" : lpa(a.summary.median)}</dd><small>{count(a.summary.n)} observations</small></div>
      <div><dt>Median · Segment B</dt><dd>{b.summary.median === null ? "—" : lpa(b.summary.median)}</dd><small>{count(b.summary.n)} observations</small></div>
      <div><dt>Median difference · B − A</dt><dd>{difference.absolute === null ? "—" : signed(difference.absolute, inr)}</dd><small>Annual INR</small></div>
      <div><dt>Percentage difference</dt><dd>{difference.percentage === null ? "—" : signed(difference.percentage, percent)}</dd>
        <small>{difference.percentage === null ? "Unavailable for this baseline" : "Relative to Segment A"}</small></div>
    </dl>

    <Grapher figure={chart} view={config.view} onView={(view) => update({ ...config, view })}
      shareUrl={configurationUrl("/compare/", config)} legend={[
        { key: "a", label: labelA, color: blue, visible: activeA, disabled: activeA && !activeB,
          onToggle: () => update({ ...config, visible: activeA ? "b" : "both" }) },
        { key: "b", label: labelB, color: teal, visible: activeB, disabled: activeB && !activeA,
          onToggle: () => update({ ...config, visible: activeB ? "a" : "both" }) },
      ]}
      options={<div className="plot-options"><SelectField label="Distribution scale" value={config.scale}
        onChange={(scale) => update({ ...config, scale: scale as CompareConfig["scale"] })}>
        <option value="share">Share of segment</option><option value="count">Posting count</option>
      </SelectField></div>} />

    <section className="comparison-detail" aria-labelledby="comparison-detail-heading">
      <h2 id="comparison-detail-heading">Salary statistics</h2>
      <p>Annual INR. Each measure uses the postings with the required salary values.</p>
      <div className="comparison-table-wrap" role="region" tabIndex={0} aria-label="Segment statistics">
        <table className="comparison-table">
          <thead><tr><th scope="col">Measure</th><th scope="col">{labelA}</th><th scope="col">{labelB}</th></tr></thead>
          <tbody>
            <tr><th scope="row">Job postings</th><td>{count(a.postingCount)}</td><td>{count(b.postingCount)}</td></tr>
            <tr><th scope="row">Median salary midpoint</th><td>{a.summary.median === null ? "—" : inr(a.summary.median)}<small>{count(a.summary.n)} observations</small></td>
              <td>{b.summary.median === null ? "—" : inr(b.summary.median)}<small>{count(b.summary.n)} observations</small></td></tr>
            {comparativeStats.map(([label, first, second]) => <tr key={label}><th scope="row">{label}</th>
              <td>{first === null ? "—" : inr(first)}</td><td>{second === null ? "—" : inr(second)}</td></tr>)}
            <tr><th scope="row">Median advertised minimum</th><SalaryCell result={a.minimum} /><SalaryCell result={b.minimum} /></tr>
            <tr><th scope="row">Median advertised maximum</th><SalaryCell result={a.maximum} /><SalaryCell result={b.maximum} /></tr>
            <tr><th scope="row">Median advertised range width</th><SalaryCell result={a.range} /><SalaryCell result={b.range} /></tr>
          </tbody>
        </table>
      </div>
      <p>These figures describe observed differences between two sets of postings. Individual earnings and career outcomes depend on factors outside this sample.</p>
    </section>
  </>;
}
