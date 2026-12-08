import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { configurationUrl, defaultExplorer, explorerSchema, restoreConfiguration } from "../lib/configuration";
import { buildCategories } from "../lib/dimensions";
import { emptyFilters, filterPostings } from "../lib/filters";
import { prepareDataset } from "../lib/prepare";
import { CSV_FILE, CSV_SHA256, type Posting } from "../lib/source";
import { boxSummary, calculateMetric, compensationDifference, groupMetrics, groupPostings, quantile, rankGroups, sharedHistograms } from "../lib/stats";

const csv = readFileSync(new URL(`../public/data/${CSV_FILE}`, import.meta.url));
const sample = prepareDataset(csv.toString("utf-8"));
const first = sample.rows[0];

describe("Fliar release", () => {
  it("matches the pinned bytes, row count, and coverage", () => {
    expect(createHash("sha256").update(csv).digest("hex")).toBe(CSV_SHA256);
    expect(sample.rows).toHaveLength(12958);
    expect(new Set(sample.rows.map((row) => row.posting_id)).size).toBe(12958);
    expect([sample.firstMonth, sample.lastMonth]).toEqual(["2024-01", "2026-06"]);
    expect(sample.quality.maskedCompanies).toBe(496);
    expect(sample.quality.missing.salary_min_inr).toBe(245);
    expect(sample.quality.invalidRanges).toBe(0);
    expect(calculateMetric(sample.rows, "postings").value).toBe(sample.rows.length);
  });

  it("accounts for bad salary values, range inversion, single figures, masked employers, and zero", () => {
    const header = csv.toString("utf8").split(/\r?\n/)[0];
    const local = [
      "000000000001,2026-01,****,,Analyst,data,,0-1 yrs,,,0,0,0,",
      "000000000002,2026-01,Example,,Analyst,data,,0-1 yrs,,,25,20,22,",
      "000000000003,2026-01,Example,,Engineer,data,,0-1 yrs,,,,50,50,",
      "000000000004,2026-01,Example,,Analyst,data,,0-1 yrs,,,-4,80,oops,",
    ];
    const data = prepareDataset([header, ...local].join("\n"));
    expect(data.rows[0]).toMatchObject({ company: null, salary_mid_inr: 0 });
    expect(data.rows[1]).toMatchObject({ salary_min_inr: null, salary_max_inr: null, salary_mid_inr: 22 });
    expect(data.rows[2]).toMatchObject({ salary_min_inr: null, salary_mid_inr: 50 });
    expect(data.quality.invalid).toMatchObject({ salary_min_inr: 2, salary_max_inr: 1, salary_mid_inr: 1 });
    expect(() => prepareDataset([header, local[0], local[0]].join("\n"))).toThrow(/duplicate/i);
  });
});

describe("statistical calculations", () => {
  const row = (changes: Partial<Posting>) => ({ ...first, ...changes });
  const rows = [
    row({ city: "Bengaluru", company: "Example", salary_min_inr: 0, salary_max_inr: 0, salary_mid_inr: 0 }),
    row({ city: "Bengaluru", company: "example", salary_min_inr: null, salary_max_inr: 200, salary_mid_inr: 200 }),
    row({ city: "Pune", company: null, salary_min_inr: null, salary_max_inr: null, salary_mid_inr: null }),
  ];

  it("interpolates all percentiles consistently", () => {
    expect(quantile([10, 20, 30, 100], 0.25)).toBe(17.5);
    expect(quantile([10, 20, 30, 100], 0.5)).toBe(25);
    expect(quantile([10, 20, 30, 100], 0.75)).toBe(47.5);
    expect(quantile([10, 20, 30, 100], 0.9)).toBeCloseTo(79);
    expect(quantile([], 0.5)).toBeNull();
  });

  it("tracks contributing observations and distinguishes zero, missing, empty and undefined", () => {
    expect(calculateMetric(rows, "mean")).toEqual({ status: "available", observations: 2, value: 100 });
    expect(calculateMetric(rows, "rangeMedian")).toEqual({ status: "available", observations: 1, value: 0 });
    expect(calculateMetric(rows, "companies")).toEqual({ status: "available", observations: 2, value: 1 });
    expect(calculateMetric([rows[2]], "median")).toMatchObject({ status: "missing", value: null });
    expect(calculateMetric([], "median")).toMatchObject({ status: "empty", value: null });
    expect(calculateMetric([], "share")).toMatchObject({ status: "undefined", value: null });
  });

  it("uses the filtered denominator and contributing thresholds before ranking", () => {
    const groups = groupPostings(rows, "city", buildCategories(rows), sample, emptyFilters);
    const result = groupMetrics(groups, "share", rows.length, 2);
    expect(rankGroups(result, "city", "desc", 5)).toHaveLength(1);
    expect(result[0].value).toBeCloseTo(200 / 3);
    expect(result[1]).toMatchObject({ status: "below-threshold", observations: 1, value: null });
    expect(groupMetrics(groups, "minMedian", rows.length, 2)[0]).toMatchObject({ status: "below-threshold", observations: 1 });
  });

  it("sorts months chronologically and preserves months without matching postings", () => {
    const bounds = { firstMonth: "2026-01", lastMonth: "2026-05" };
    const filters = { ...emptyFilters, from: "2026-02", to: "2026-04" };
    const postings = [row({ posted_month: "2026-04" }), row({ posted_month: "2026-02" })];
    const groups = groupPostings(postings, "posted_month", buildCategories(postings), bounds, filters);
    const result = rankGroups(groupMetrics(groups, "median", 2, 1), "posted_month", "desc", 1);
    expect(result.map(({ key, status }) => [key, status])).toEqual([
      ["2026-02", "available"], ["2026-03", "empty"], ["2026-04", "available"],
    ]);
  });

  it("uses the same histogram boundaries and counts every value including last endpoints", () => {
    const histograms = sharedHistograms([[0, 1, 2, 4], [2, 3, 4]], 4);
    expect(histograms[0].map(({ from, to }) => [from, to])).toEqual(histograms[1].map(({ from, to }) => [from, to]));
    expect(histograms[0].map(({ count }) => count)).toEqual([1, 1, 1, 1]);
    expect(histograms[1].map(({ count }) => count)).toEqual([0, 0, 1, 2]);
    expect(sharedHistograms([[], []])).toEqual([[], []]);
    expect(sharedHistograms([[0, 0], []])[0][0].count).toBe(2);
  });

  it("preserves box-plot outliers and handles comparison baselines", () => {
    expect(boxSummary([10, 10, 11, 11, 12, 500])).toMatchObject({ low: 10, high: 12, outliers: [500], n: 6 });
    expect(compensationDifference(100, 120)).toEqual({ absolute: 20, percentage: 20 });
    expect(compensationDifference(0, 120)).toEqual({ absolute: 120, percentage: null });
    expect(compensationDifference(null, 120)).toEqual({ absolute: null, percentage: null });
  });

  it("combines categorical filters, date, salary and title search", () => {
    const filter = { ...emptyFilters, categories: { city: ["bengaluru", "pune"], role_family: ["software-eng"] },
      title: " DATA ENGINEER ", minSalary: 0, maxSalary: 500_000, from: "2026-01", to: "2026-03" };
    const match = row({ city: "Pune", role_family: "software-eng", job_title: "Senior Data Engineer", salary_mid_inr: 500_000, posted_month: "2026-03" });
    expect(filterPostings([match, { ...match, city: "Delhi" }, { ...match, salary_mid_inr: null }, { ...match, posted_month: "2026-04" }], filter)).toEqual([match]);
  });
});

describe("configuration restoration", () => {
  it("prefers a valid shared state, rejects malformed or incompatible state, and restores local values otherwise", () => {
    const local = JSON.stringify({ ...defaultExplorer, dimension: "city" });
    const remote = { ...defaultExplorer, dimension: "posted_month", chart: "line" } as const;
    const search = configurationUrl("/explore/", remote).split("?")[1];
    expect(restoreConfiguration(search, local, explorerSchema, defaultExplorer).state).toEqual(remote);
    expect(restoreConfiguration("", local, explorerSchema, defaultExplorer).state.dimension).toBe("city");
    expect(restoreConfiguration("v=2&state={}", local, explorerSchema, defaultExplorer)).toEqual({ state: defaultExplorer, invalidUrl: true });
    const invalid = configurationUrl("/explore/", { ...remote, dimension: "company" }).split("?")[1];
    expect(restoreConfiguration(invalid, local, explorerSchema, defaultExplorer).invalidUrl).toBe(true);
  });
});
