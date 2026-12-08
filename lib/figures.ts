import type { Chart, ExplorerConfig } from "./configuration";
import { dimensions } from "./dimensions";
import { count, inr, lpa, percent } from "./format";
import type { Dataset } from "./client-state";
import type { Posting } from "./source";
import { boxSummary, formatMetric, groupMetrics, groupPostings, metrics, midpointValues,
  rankGroups, sharedHistograms, sparseSampleSize, statusLabels,
  type Bin, type Box, type GroupResult, type Metric, type MetricStatus } from "./stats";

export type Cell = string | number | null;
export type FigureColumn = { key: string; label: string; format?: (value: number) => string };
export type FigureRow = { key: string; cells: Record<string, Cell>; filterKey?: string };
export type HistogramSeries = { key: string; label: string; color: string; bins: Bin[]; n: number; visible: boolean };
export type Plot =
  | { kind: "bar" | "column" | "line" | "scatter"; metric: Metric; groups: GroupResult[] }
  | { kind: "box"; groups: { key: string; label: string; box: Box | null; postings: number; observations: number; status: MetricStatus }[] }
  | { kind: "histogram"; series: HistogramSeries[]; scale: "count" | "share" };
export type Figure = {
  title: string;
  subtitle: string;
  filename: string;
  plot: Plot;
  columns: FigureColumn[];
  rows: FigureRow[];
  sample: string;
  note?: string;
  empty: string | null;
};

export const blue = "#286bbb";
export const teal = "#27837c";

const observationsColumn = { key: "observations", label: "Observations", format: count };
const postingsColumn = { key: "postings", label: "Postings", format: count };
const statusColumn = { key: "status", label: "Status" };

function readingStatus(status: MetricStatus, n: number) {
  if (status !== "available") return statusLabels[status];
  return n < sparseSampleSize ? "Small sample" : statusLabels.available;
}

export function buildExplorerFigure(data: Dataset, filtered: Posting[], config: ExplorerConfig): Figure {
  const { chart, dimension, metric, sort, top, minimum, filters, histogramCategory } = config;
  const groups = groupPostings(filtered, dimension, data.categories, data, filters);
  const groupLabel = dimensions[dimension];
  const base = { filename: "payatlas-exploration", sample: `${count(filtered.length)} matching postings` };
  const noPostings = "No postings match these filters.";
  const noMeasure = "No groups meet the minimum sample or have observations for this metric.";
  if (chart === "histogram") {
    const selected = groups.find(({ key }) => key === histogramCategory);
    const rows = histogramCategory === null ? filtered : selected?.rows ?? [];
    const values = midpointValues(rows);
    const title = selected ? `Advertised salary distribution · ${selected.label}` : "Distribution of advertised salaries";
    const eligible = values.length >= minimum;
    const [bins] = eligible ? sharedHistograms([values]) : [[]];
    const figure = histogramFigure(title, "Each bar counts postings within an annual salary midpoint band.",
      [{ key: "sample", label: "Matching postings", color: blue, bins, n: values.length, visible: true }], "count");
    const status = !rows.length ? "No matching postings" : !values.length ? "No usable observations" : eligible ? "Available" : "Below minimum sample";
    return { ...figure, ...base, sample: `${count(rows.length)} matching postings · ${count(values.length)} salary observations`,
      empty: !rows.length ? noPostings : !eligible ? noMeasure : null,
      rows: eligible ? figure.rows : [{ key: "none", cells: { from: null, to: null, interval: null, sample: null, status } }],
      columns: eligible ? figure.columns : [...figure.columns, statusColumn] };
  }

  const groupColumn = { key: "group", label: groupLabel };
  const metricRows = groupMetrics(groups, metric, filtered.length, minimum);
  const ranked = rankGroups(metricRows, dimension, sort, top);
  const figureGroups = ranked.length ? ranked : metricRows.filter((group) => group.status === "below-threshold").slice(0, top);
  const sparseNote = figureGroups.some((group) => group.status === "available" && group.observations < sparseSampleSize)
    ? "Small samples have fewer than 20 observations." : undefined;
  const empty = !filtered.length ? noPostings : !figureGroups.some((group) => group.value !== null) ? noMeasure : null;

  if (chart === "box") {
    const byKey = new Map(groups.map((group) => [group.key, group]));
    const boxGroups = figureGroups.map((group) => ({
      ...group,
      box: group.status === "available" ? boxSummary(midpointValues(byKey.get(group.key)!.rows)) : null,
    }));
    const salaryColumn = (key: string, label: string) => ({ key, label, format: inr });
    return { ...base, title: `Advertised salary distribution by ${groupLabel.toLowerCase()}`,
      subtitle: "Boxes show the middle half of advertised salary midpoints. Dots show observations beyond the whiskers.",
      plot: { kind: "box", groups: boxGroups },
      columns: [groupColumn, salaryColumn("low", "Lower whisker (INR)"), salaryColumn("q1", "25th percentile (INR)"),
        salaryColumn("median", "Median (INR)"), salaryColumn("q3", "75th percentile (INR)"), salaryColumn("high", "Upper whisker (INR)"),
        observationsColumn, postingsColumn, { key: "nOutliers", label: "Outliers", format: count },
        { key: "outliers", label: "Outlier values (INR)" }, statusColumn],
      rows: boxGroups.map(({ key, label, postings, observations, status, box }) => ({
        key, filterKey: status === "available" ? key : undefined, cells: {
          group: label, postings, observations, low: box?.low ?? null, q1: box?.q1 ?? null,
          median: box?.median ?? null, q3: box?.q3 ?? null, high: box?.high ?? null,
          nOutliers: box?.outliers.length ?? null, outliers: box?.outliers.join("; ") ?? null, status: readingStatus(status, observations),
        },
      })), empty, note: sparseNote };
  }

  const definition = metrics[metric];
  const suffix = definition.kind === "salary" ? " (INR/year)" : definition.kind === "percent" ? " (%)" : "";
  let subtitle = definition.kind === "salary" ? "Annual advertised pay in the Fliar BI sample, shown in lakhs of rupees."
    : "Counts describe the matching postings in the Fliar BI sample.";
  if (metric === "share") subtitle = "Each category’s share of all filtered postings, before the sample threshold and display limit.";
  if (metric === "companies") subtitle = "Distinct named employers in the Fliar BI sample. Masked or missing names are excluded.";
  if (chart === "scatter") subtitle = `${definition.short} versus the number of matching postings. Each point is a ${groupLabel.toLowerCase()}.`;
  const clickable: Chart[] = ["bar", "column", "scatter"];
  return { ...base, title: `${definition.short} by ${groupLabel.toLowerCase()}`, subtitle,
    plot: { kind: chart, metric, groups: figureGroups },
    columns: [groupColumn, { key: "value", label: `${definition.short}${suffix}`, format: (value) => definition.kind === "salary" ? inr(value) : formatMetric(value, metric) },
      postingsColumn, observationsColumn, statusColumn],
    rows: figureGroups.map(({ key, label, postings, observations, value, status }) => ({
      key, filterKey: clickable.includes(chart) && status === "available" ? key : undefined,
      cells: { group: label, value, postings, observations, status: readingStatus(status, observations) },
    })),
    empty, note: sparseNote };
}

export function histogramFigure(title: string, subtitle: string, series: HistogramSeries[], scale: "share" | "count"): Figure {
  const visible = series.filter((entry) => entry.visible);
  const bins = series[0]?.bins ?? [];
  const columns: FigureColumn[] = [
    { key: "from", label: "Lower bound (INR)", format: inr },
    { key: "to", label: "Upper bound (INR)", format: inr },
    { key: "interval", label: "Upper bound" },
  ];
  for (const entry of visible) {
    columns.push({ key: entry.key, label: `${entry.label} · postings`, format: count });
    if (scale === "share") columns.push({ key: entry.key + "Share", label: `${entry.label} · share (%)`, format: percent });
  }
  const rows = bins.map((bin, index) => {
    const cells: Record<string, Cell> = { from: bin.from, to: bin.to, interval: bin.last ? "Inclusive" : "Exclusive" };
    for (const entry of visible) {
      cells[entry.key] = entry.n ? entry.bins[index].count : null;
      if (scale === "share") cells[entry.key + "Share"] = entry.n ? entry.bins[index].count * 100 / entry.n : null;
    }
    return { key: String(index), cells };
  });
  return { title, subtitle, filename: "payatlas-distribution", plot: { kind: "histogram", series, scale },
    columns, rows, sample: series.map((entry) => `${entry.label}: ${count(entry.n)} salary observations`).join(" · "),
    empty: visible.some((entry) => entry.n > 0) ? null : "No salary observations for the visible selection." };
}

export function binLabel(bin: Bin) {
  return `${lpa(bin.from)} to ${lpa(bin.to)}${bin.last ? " (inclusive)" : ""}`;
}
