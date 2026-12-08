import { z } from "zod";
import { dimensionKeys, orderedDimension, type Dimension } from "./dimensions";
import { emptyFilters, filtersSchema } from "./filters";
import { metricKeys, metrics, type Metric } from "./stats";

export const chartNames = {
  bar: "Horizontal bar",
  column: "Vertical bar",
  line: "Line",
  scatter: "Scatter",
  histogram: "Histogram",
  box: "Box plot",
} as const;
export type Chart = keyof typeof chartNames;
const chartKeys = Object.keys(chartNames) as [Chart, ...Chart[]];

export function availableCharts(metric: Metric, dimension: Dimension): Chart[] {
  const charts: Chart[] = ["bar", "column"];
  if (orderedDimension(dimension)) charts.push("line");
  if (metrics[metric].kind === "salary") charts.push("scatter");
  if (metric === "median") charts.push("histogram", "box");
  return charts;
}

export const explorerSchema = z.strictObject({
  metric: z.enum(metricKeys),
  dimension: z.enum(dimensionKeys),
  chart: z.enum(chartKeys),
  view: z.enum(["chart", "table"]),
  sort: z.enum(["desc", "asc", "name"]),
  top: z.literal([5, 10, 20]),
  minimum: z.number().int().min(1).max(100_000),
  filters: filtersSchema,
  histogramCategory: z.string().min(1).max(250).nullable(),
}).refine(({ metric, dimension, chart }) => availableCharts(metric, dimension).includes(chart));

export type ExplorerConfig = z.infer<typeof explorerSchema>;
export const defaultExplorer: ExplorerConfig = {
  metric: "median", dimension: "role_family", chart: "bar", view: "chart", sort: "desc",
  top: 10, minimum: 20, filters: emptyFilters, histogramCategory: null,
};

export const compareSchema = z.strictObject({
  a: filtersSchema,
  b: filtersSchema,
  view: z.enum(["chart", "table"]),
  visible: z.literal(["both", "a", "b"]),
  scale: z.literal(["share", "count"]),
});
export type CompareConfig = z.infer<typeof compareSchema>;
export const defaultCompare: CompareConfig = {
  a: { ...emptyFilters, categories: { city: ["bengaluru"] } },
  b: { ...emptyFilters, categories: { city: ["hyderabad"] } },
  view: "chart", visible: "both", scale: "share",
};

export function configurationUrl<T>(path: string, state: T) {
  const query = new URLSearchParams({ v: "1", state: JSON.stringify(state) });
  return `${path}?${query}`;
}

export function restoreConfiguration<T>(search: string, local: string | null, schema: z.ZodType<T>, fallback: T) {
  const query = new URLSearchParams(search);
  const explicit = query.has("state") || query.has("v");
  function parse(raw: string | null) {
    if (!raw || raw.length > 100_000) return null;
    try {
      const result = schema.safeParse(JSON.parse(raw));
      return result.success ? result.data : null;
    } catch {
      return null;
    }
  }
  if (explicit) {
    const state = query.get("v") === "1" && query.getAll("state").length === 1 && query.getAll("v").length === 1
      ? parse(query.get("state")) : null;
    return { state: state ?? fallback, invalidUrl: state === null };
  }
  return { state: parse(local) ?? fallback, invalidUrl: false };
}
