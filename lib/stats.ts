import { categoryKey, categoryOrder, dimensionLabel, experienceOrder, orderedDimension, type Category, type CategoryIndex, type Dimension } from "./dimensions";
import { count, lpa, percent } from "./format";
import type { Filters } from "./filters";
import type { Posting, PreparedDataset } from "./source";

export const metrics = {
  median: { label: "Median advertised salary midpoint", short: "Median advertised salary", kind: "salary" },
  mean: { label: "Mean advertised salary midpoint", short: "Mean advertised salary", kind: "salary" },
  p25: { label: "25th percentile", short: "25th percentile of salary", kind: "salary" },
  p75: { label: "75th percentile", short: "75th percentile of salary", kind: "salary" },
  p90: { label: "90th percentile", short: "90th percentile of salary", kind: "salary" },
  minMedian: { label: "Median advertised minimum salary", short: "Median advertised minimum", kind: "salary" },
  maxMedian: { label: "Median advertised maximum salary", short: "Median advertised maximum", kind: "salary" },
  rangeMedian: { label: "Median advertised salary range", short: "Median advertised range width", kind: "salary" },
  postings: { label: "Job posting count", short: "Job postings", kind: "count" },
  companies: { label: "Number of unique companies", short: "Unique companies", kind: "count" },
  share: { label: "Percentage of matching postings", short: "Share of matching postings", kind: "percent" },
} as const;
export type Metric = keyof typeof metrics;
export const metricKeys = Object.keys(metrics) as [Metric, ...Metric[]];
export const salaryMetrics = metricKeys.filter((metric) => metrics[metric].kind === "salary");
export const sparseSampleSize = 20;

export type MetricStatus = "available" | "missing" | "empty" | "undefined" | "below-threshold";
export const statusLabels: Record<MetricStatus, string> = {
  available: "Available",
  missing: "No usable observations",
  empty: "No matching postings",
  undefined: "Metric undefined",
  "below-threshold": "Below minimum sample",
};
export type MetricResult = { value: number | null; status: MetricStatus; observations: number };
export type GroupResult = Category & MetricResult & { postings: number };
export type Group = Category & { rows: Posting[] };

export function quantile(sorted: readonly number[], fraction: number) {
  if (!sorted.length) return null;
  const position = (sorted.length - 1) * fraction;
  const left = Math.floor(position);
  const right = Math.min(left + 1, sorted.length - 1);
  return sorted[left] + (sorted[right] - sorted[left]) * (position - left);
}

const sortedNumbers = (values: number[]) => values.sort((a, b) => a - b);
const present = (value: number | null): value is number => value !== null;
export const midpointValues = (rows: Posting[]) => rows.map((row) => row.salary_mid_inr).filter(present);
const mean = (values: number[]) => values.length ? values.reduce((total, value) => total + value, 0) / values.length : null;
const rangeWidth = (row: Posting) => row.salary_min_inr === null || row.salary_max_inr === null ? null : row.salary_max_inr - row.salary_min_inr;

export function summarize(values: number[]) {
  const sorted = sortedNumbers([...values]);
  return { n: sorted.length, median: quantile(sorted, 0.5), mean: mean(sorted),
    p25: quantile(sorted, 0.25), p75: quantile(sorted, 0.75), p90: quantile(sorted, 0.9) };
}

export function calculateMetric(rows: Posting[], metric: Metric, total = rows.length): MetricResult {
  const n = rows.length;
  const available = (value: number, observations: number): MetricResult => ({ value, status: "available", observations });
  if (metric === "share" && !total) return { value: null, status: "undefined", observations: 0 };
  if (!n) return { value: null, status: "empty", observations: 0 };
  if (metric === "postings") return available(n, n);
  if (metric === "share") return available(n * 100 / total, n);
  if (metric === "companies") {
    const named = rows.flatMap((row) => row.company === null ? [] : [categoryKey(row.company)]);
    return named.length ? available(new Set(named).size, named.length) : { value: null, status: "missing", observations: 0 };
  }

  let values: number[];
  switch (metric) {
    case "minMedian": values = rows.map((row) => row.salary_min_inr).filter(present); break;
    case "maxMedian": values = rows.map((row) => row.salary_max_inr).filter(present); break;
    case "rangeMedian": values = rows.map(rangeWidth).filter(present); break;
    default: values = midpointValues(rows);
  }
  if (!values.length) return { value: null, status: "missing", observations: 0 };
  if (metric === "mean") return available(mean(values)!, values.length);
  const fraction = metric === "p25" ? 0.25 : metric === "p75" ? 0.75 : metric === "p90" ? 0.9 : 0.5;
  return available(quantile(sortedNumbers(values), fraction)!, values.length);
}

export function formatMetric(value: number, metric: Metric) {
  const { kind } = metrics[metric];
  return kind === "salary" ? lpa(value) : kind === "percent" ? percent(value) : count(value);
}

function monthRange(from: string, to: string) {
  if (from > to) return [];
  const [year, month] = from.split("-").map(Number);
  let y = year;
  let m = month;
  let key = from;
  const keys: string[] = [];
  while (key <= to) {
    keys.push(key);
    m++;
    if (m === 13) { m = 1; y++; }
    key = `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}`;
  }
  return keys;
}

export function groupPostings(
  rows: Posting[],
  dimension: Dimension,
  categories: CategoryIndex,
  coverage: Pick<PreparedDataset, "firstMonth" | "lastMonth">,
  filters: Filters,
): Group[] {
  const groups = new Map<string, Group>();
  const add = (key: string) => {
    const label = categories[dimension].get(key)?.label ?? dimensionLabel(dimension, key);
    const group = { key, label, count: 0, rows: [] };
    groups.set(key, group);
    return group as Group;
  };
  if (dimension === "posted_month") {
    const from = filters.from && filters.from > coverage.firstMonth ? filters.from : coverage.firstMonth;
    const to = filters.to && filters.to < coverage.lastMonth ? filters.to : coverage.lastMonth;
    monthRange(from, to).forEach(add);
  }
  if (dimension === "experience_band") {
    const selected = filters.categories.experience_band;
    experienceOrder.filter((key) => !selected?.length || selected.includes(key)).forEach(add);
  }

  for (const row of rows) {
    const key = categoryKey(row[dimension]);
    const group = groups.get(key) ?? add(key);
    group.rows.push(row);
    group.count++;
  }
  return [...groups.values()];
}

export type Sort = "desc" | "asc" | "name";
export function rankGroups<T extends Category & MetricResult>(groups: T[], dimension: Dimension, sort: Sort, topN: number) {
  const compare = (a: T, b: T) => categoryOrder(dimension, a, b);
  if (orderedDimension(dimension)) return [...groups].sort(compare);
  const eligible = groups.filter((group) => group.status === "available" || group.status === "missing");
  const ranked = eligible.sort((a, b) => {
    if (a.value === null || b.value === null) {
      return Number(a.value === null) - Number(b.value === null) || compare(a, b);
    }
    if (sort === "name") return compare(a, b);
    return (sort === "desc" ? b.value - a.value : a.value - b.value) || compare(a, b);
  });
  return ranked.slice(0, topN);
}

export function groupMetrics(groups: Group[], metric: Metric, total: number, minimum: number): GroupResult[] {
  return groups.map(({ rows, ...group }) => {
    const result = calculateMetric(rows, metric, total);
    const constrained = result.status === "available" && result.observations < minimum;
    return { ...group, ...result, postings: rows.length,
      value: constrained ? null : result.value,
      status: constrained ? "below-threshold" : result.status };
  });
}

export type Bin = { from: number; to: number; count: number; last: boolean };

export function sharedHistograms(series: number[][], binCount = 24): Bin[][] {
  let minimum = Infinity;
  let maximum = -Infinity;
  for (const values of series) {
    for (const value of values) {
      minimum = Math.min(minimum, value);
      maximum = Math.max(maximum, value);
    }
  }
  if (!Number.isFinite(minimum)) return series.map(() => []);
  const singleton = maximum === minimum;
  const size = singleton ? 1 : Math.min(binCount, Math.max(1, Math.ceil(maximum - minimum)));
  const width = singleton ? 1 : (maximum - minimum) / size;
  return series.map((values) => {
    const bins = Array.from({ length: size }, (_, i) => ({
      from: minimum + width * i,
      to: i === size - 1 && !singleton ? maximum : minimum + width * (i + 1),
      count: 0,
      last: i === size - 1,
    }));
    for (const value of values) bins[Math.min(size - 1, Math.floor((value - minimum) / width))].count++;
    return bins;
  });
}

export type Box = { low: number; q1: number; median: number; q3: number; high: number; outliers: number[]; n: number };
export function boxSummary(values: number[]): Box | null {
  if (!values.length) return null;
  const sorted = sortedNumbers([...values]);
  const q1 = quantile(sorted, 0.25)!;
  const median = quantile(sorted, 0.5)!;
  const q3 = quantile(sorted, 0.75)!;
  const span = (q3 - q1) * 1.5;
  const low = sorted.find((value) => value >= q1 - span)!;
  const high = sorted.findLast((value) => value <= q3 + span)!;
  return { low, q1, median, q3, high, outliers: sorted.filter((value) => value < low || value > high), n: sorted.length };
}

export function compensationDifference(a: number | null, b: number | null) {
  if (a === null || b === null) return { absolute: null, percentage: null };
  return { absolute: b - a, percentage: a === 0 ? null : (b - a) * 100 / a };
}
