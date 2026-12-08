"use client";

import { ListFilter, RotateCcw } from "lucide-react";
import { useCallback, useMemo } from "react";
import { useDataset, useExplorer } from "@/lib/client-state";
import { availableCharts, chartNames, configurationUrl, defaultExplorer, type Chart, type ExplorerConfig } from "@/lib/configuration";
import { categoryOrder, dimensionKeys, dimensions, orderedDimension, type Dimension } from "@/lib/dimensions";
import { buildExplorerFigure } from "@/lib/figures";
import { emptyFilters, filterPostings, type Filters } from "@/lib/filters";
import { count } from "@/lib/format";
import { presets } from "@/lib/presets";
import { metricKeys, metrics, type Metric, type Sort } from "@/lib/stats";
import { DatasetState } from "./dataset-state";
import { FilterChips, FilterFields, filterSummary } from "./filters";
import { Grapher } from "./grapher";
import { SelectField } from "./select-field";
import { DialogPanel } from "./ui/dialog";

export function Explorer() {
  const { data, failed, retry } = useDataset();
  const { config, ready, invalidUrl, update } = useExplorer();
  const { filters, dimension, metric, chart, sort, top, minimum } = config;
  const filtered = useMemo(() => data ? filterPostings(data.rows, filters) : [], [data, filters]);
  const figure = useMemo(() => data ? buildExplorerFigure(data, filtered, config) : null, [data, filtered, config]);
  const active = filterSummary(filters) + Number(minimum !== defaultExplorer.minimum);
  const charts = availableCharts(metric, dimension);

  const setFilters = useCallback((next: Filters) => update({ ...config, filters: next }), [config, update]);
  const filterFromChart = useCallback((key: string) => {
    if (dimension === "posted_month") return;
    setFilters({ ...filters, categories: { ...filters.categories, [dimension]: [key] } });
  }, [dimension, filters, setFilters]);

  if (!data || !ready || !figure) return <DatasetState failed={failed} retry={retry} />;

  function changeMetric(next: Metric) {
    const available = availableCharts(next, dimension);
    update({ ...config, metric: next, chart: available.includes(chart) ? chart : "bar" });
  }

  function changeDimension(next: Dimension) {
    const available = availableCharts(metric, next);
    update({ ...config, dimension: next, chart: available.includes(chart) ? chart : "bar", histogramCategory: null });
  }

  const setMinimum = (value: number) => update({ ...config, minimum: value });
  const reset = () => update({ ...config, filters: emptyFilters, minimum: defaultExplorer.minimum, histogramCategory: null });
  const options = chart === "histogram" ? [...data.categories[dimension].values()].sort((a, b) => categoryOrder(dimension, a, b)) : [];
  const selectedPreset = presets.find(({ config: state }) => JSON.stringify(state) === JSON.stringify(config))?.id ?? "";
  const filterFields = <FilterFields filters={filters} categories={data.categories} onChange={setFilters}
    sampleSize={minimum} onSampleSize={setMinimum} />;

  return <>
    {invalidUrl && <p className="notice" role="status">This shared configuration could not be opened. Explorer defaults are shown.</p>}
    <div className="explorer-layout">
      <aside className="filter-sidebar" aria-label="Explorer filters">
        <div className="filter-sidebar-heading"><h2><ListFilter size={19} /> Filters</h2>
          <button className="plain-button" type="button" onClick={reset} disabled={!active}><RotateCcw size={14} /> Reset</button>
        </div>
        <div className="filter-scroll">{filterFields}</div>
      </aside>
      <div className="explorer-main">
        <div className="explorer-context">
          <p aria-live="polite"><strong>{count(filtered.length)}</strong> of {count(data.rows.length)} postings</p>
          <SelectField label="Preset" value={selectedPreset} onChange={(id) => {
            const preset = presets.find((entry) => entry.id === id);
            if (preset) update(preset.config);
          }}>
            <option value="" disabled>Choose an exploration</option>
            {presets.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
          </SelectField>
          <div className="mobile-filters"><DialogPanel className="filter-dialog" title="Explorer filters"
            trigger={<button className="button secondary" type="button"><ListFilter size={17} /> Filters{active ? ` (${active})` : ""}</button>}>
            <div className="dialog-filter-scroll">{filterFields}</div>
            <div className="dialog-filter-footer"><button type="button" className="plain-button" disabled={!active} onClick={reset}><RotateCcw size={15} /> Reset filters</button></div>
          </DialogPanel></div>
        </div>
        <FilterChips filters={filters} categories={data.categories} onChange={setFilters} />
        <div className="explorer-controls">
          <SelectField label="Metric" value={metric} onChange={(value) => changeMetric(value as Metric)}>
            {metricKeys.map((key) => <option key={key} value={key}>{metrics[key].label}</option>)}
          </SelectField>
          <SelectField label="Group by" value={dimension} onChange={(value) => changeDimension(value as Dimension)}>
            {dimensionKeys.map((key) => <option key={key} value={key}>{dimensions[key]}</option>)}
          </SelectField>
          <SelectField label="Chart type" value={chart} onChange={(value) => update({ ...config, chart: value as Chart, view: "chart" })}>
            {charts.map((key) => <option key={key} value={key}>{chartNames[key]}</option>)}
          </SelectField>
        </div>
        <Grapher figure={figure} view={config.view} onView={(view) => update({ ...config, view })}
          shareUrl={configurationUrl("/explore/", config)}
          onSelect={dimension !== "posted_month" && chart !== "line" && chart !== "histogram" ? filterFromChart : undefined}
          options={chart === "histogram" ? <div className="plot-options">
            <SelectField label="Distribution" value={config.histogramCategory ?? ""} onChange={(value) => update({ ...config, histogramCategory: value || null })}>
              <option value="">All matching postings</option>
              {options.map(({ key, label }) => <option key={key} value={key}>{label}</option>)}
            </SelectField>
          </div> : !orderedDimension(dimension) ? <div className="plot-options">
            <SelectField label="Sort" value={sort} onChange={(value) => update({ ...config, sort: value as Sort })}>
              <option value="desc">Highest first</option><option value="asc">Lowest first</option><option value="name">Name</option>
            </SelectField>
            <SelectField label="Show" value={top} onChange={(value) => update({ ...config, top: Number(value) as ExplorerConfig["top"] })}>
              <option value={5}>Top 5</option><option value={10}>Top 10</option><option value={20}>Top 20</option>
            </SelectField>
          </div> : undefined}
        />
        <p className="explorer-note">{dimension !== "posted_month" && chart !== "line" && chart !== "histogram"
          ? "Select a category in the chart or table to filter the sample."
          : "Advertised salaries describe pay listed in postings from this research sample."}</p>
      </div>
    </div>
  </>;
}
