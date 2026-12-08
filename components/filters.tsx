"use client";

import { ChevronDown, Search, X } from "lucide-react";
import { useId, useMemo, useState } from "react";
import { categoricalFilters, categoryDimensions, categoryOrder, dimensions, formatMonth,
  type CategoryFilter, type CategoryIndex } from "@/lib/dimensions";
import { count, lpa } from "@/lib/format";
import type { Filters } from "@/lib/filters";

function MultiFilter({ dimension, categories, selected, onChange }: {
  dimension: CategoryFilter;
  categories: CategoryIndex;
  selected: string[];
  onChange: (value: string[]) => void;
}) {
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(7);
  const options = useMemo(() => [...categories[dimension].values()].sort((a, b) => categoryOrder(dimension, a, b)), [categories, dimension]);
  const visible = options.filter(({ label }) => label.toLowerCase().includes(query.trim().toLowerCase()));
  const selection = new Set(selected);
  return <details className="filter-disclosure">
    <summary>{dimensions[dimension]} {selected.length > 0 && <span className="disclosure-count">{selected.length}</span>}<ChevronDown size={16} /></summary>
    <div className="filter-disclosure-body">
      <div className="input-with-icon"><Search size={15} /><input aria-label={`Search ${dimensions[dimension].toLowerCase()} options`}
        placeholder="Search options" value={query} onChange={(event) => { setQuery(event.target.value); setLimit(7); }} /></div>
      <div className="filter-options">
        {visible.slice(0, limit).map(({ key, label, count: optionCount }) => (
          <label className="check-option" key={key}><input type="checkbox" checked={selection.has(key)}
            onChange={() => onChange(selection.has(key) ? selected.filter((value) => value !== key) : [...selected, key])} />
          <span>{label}</span><small aria-hidden="true">{count(optionCount)}</small></label>
        ))}
        {!visible.length && <p className="field-help">No options found.</p>}
        {visible.length > limit && <button className="plain-button filter-more" type="button" onClick={() => setLimit(limit + 30)}>Show more options</button>}
      </div>
    </div>
  </details>;
}

function MinimumSample({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  const hint = useId();
  const [cleared, setCleared] = useState(false);
  return <label className="field filter-sample">Minimum sample size
    <input type="number" min={1} max={100000} step={1} value={cleared ? "" : value} aria-describedby={hint}
      onChange={(event) => {
        const next = event.target.valueAsNumber;
        if (!event.target.value) setCleared(true);
        if (Number.isInteger(next) && next >= 1 && next <= 100000) {
          setCleared(false);
          onChange(next);
        }
      }}
      onBlur={() => setCleared(false)} />
    <span id={hint} className="field-help">Observations required per category.</span>
  </label>;
}

export function RangeFields({ filters, onChange, kind }: { filters: Filters; onChange: (filters: Filters) => void; kind: "month" | "salary" }) {
  const isMonth = kind === "month";
  const minimum = isMonth ? filters.from : filters.minSalary === null ? null : String(filters.minSalary / 100_000);
  const maximum = isMonth ? filters.to : filters.maxSalary === null ? null : String(filters.maxSalary / 100_000);
  const [draft, setDraft] = useState<{ original: string; min: string; max: string }>();
  const baseline = JSON.stringify([minimum, maximum]);
  const min = draft?.original === baseline ? draft.min : minimum ?? "";
  const max = draft?.original === baseline ? draft.max : maximum ?? "";
  const id = useId();
  const parsedMin = min && !isMonth ? Math.round(Number(min) * 100_000) : null;
  const parsedMax = max && !isMonth ? Math.round(Number(max) * 100_000) : null;
  const inverted = Boolean(min && max && (isMonth ? min > max : parsedMin! > parsedMax!));
  function change(nextMin: string, nextMax: string) {
    setDraft({ original: baseline, min: nextMin, max: nextMax });
    if (isMonth) {
      if ((nextMin && !/^\d{4}-\d{2}$/.test(nextMin)) || (nextMax && !/^\d{4}-\d{2}$/.test(nextMax))) return;
      if (nextMin && nextMax && nextMin > nextMax) return;
      onChange({ ...filters, from: nextMin || null, to: nextMax || null });
    } else {
      const lower = nextMin ? Math.round(Number(nextMin) * 100_000) : null;
      const upper = nextMax ? Math.round(Number(nextMax) * 100_000) : null;
      if ((lower !== null && (!Number.isFinite(lower) || lower < 0)) ||
        (upper !== null && (!Number.isFinite(upper) || upper < 0)) ||
        (lower !== null && upper !== null && lower > upper)) return;
      onChange({ ...filters, minSalary: lower, maxSalary: upper });
    }
  }
  return <>
    <div className={`range-fields ${isMonth ? "range-month" : ""}`}>
      <label>{isMonth ? "From" : "Minimum (LPA)"}<input type={isMonth ? "month" : "number"} aria-invalid={inverted || undefined}
        aria-describedby={inverted ? id : undefined} min={!isMonth ? 0 : undefined} step={!isMonth ? "any" : undefined}
        placeholder={!isMonth ? "Any" : undefined} value={min} onChange={(event) => change(event.target.value, max)} /></label>
      <label>{isMonth ? "To" : "Maximum (LPA)"}<input type={isMonth ? "month" : "number"} aria-invalid={inverted || undefined}
        aria-describedby={inverted ? id : undefined} min={!isMonth ? 0 : undefined} step={!isMonth ? "any" : undefined}
        placeholder={!isMonth ? "Any" : undefined} value={max} onChange={(event) => change(min, event.target.value)} /></label>
    </div>
    {inverted && <p id={id} className="field-error" role="status">Enter the lower bound first.</p>}
  </>;
}

export function FilterFields({ filters, onChange, categories, sampleSize, onSampleSize }: {
  filters: Filters; onChange: (value: Filters) => void; categories: CategoryIndex; sampleSize?: number;
  onSampleSize?: (value: number) => void;
}) {
  const exactTitles = filters.categories.job_title;
  return <>
    <label className="field filter-title-search">Job title search
      <span className="input-with-icon"><Search size={15} /><input placeholder="e.g. Data engineer" value={filters.title}
        maxLength={200} onChange={(event) => onChange({ ...filters, title: event.target.value })} /></span>
    </label>
    {categoryDimensions.map((dimension) => <MultiFilter key={dimension} dimension={dimension} categories={categories}
      selected={filters.categories[dimension] ?? []} onChange={(keys) => onChange({ ...filters, categories: { ...filters.categories, [dimension]: keys } })} />)}
    {Boolean(exactTitles?.length) && <MultiFilter dimension="job_title" categories={categories} selected={exactTitles ?? []}
      onChange={(keys) => onChange({ ...filters, categories: { ...filters.categories, job_title: keys } })} />}
    <details className="filter-disclosure"><summary>Date range<ChevronDown size={16} /></summary>
      <div className="filter-disclosure-body"><RangeFields filters={filters} onChange={onChange} kind="month" /></div></details>
    <details className="filter-disclosure"><summary>Salary range<ChevronDown size={16} /></summary>
      <div className="filter-disclosure-body"><RangeFields filters={filters} onChange={onChange} kind="salary" />
        <p className="field-help">Filters the advertised salary midpoint.</p></div></details>
    {onSampleSize && sampleSize !== undefined && <MinimumSample value={sampleSize} onChange={onSampleSize} />}
  </>;
}

export function FilterChips({ filters, categories, onChange }: { filters: Filters; categories: CategoryIndex; onChange: (filters: Filters) => void }) {
  const chips = categoricalFilters.flatMap((dimension) => (filters.categories[dimension] ?? []).map((key) => ({
    id: `${dimension}:${key}`,
    label: `${dimensions[dimension]}: ${categories[dimension].get(key)?.label ?? key}`,
    remove: () => onChange({ ...filters, categories: { ...filters.categories, [dimension]: filters.categories[dimension]?.filter((value) => value !== key) } }),
  })));
  if (filters.title) chips.push({ id: "title", label: `Title: ${filters.title}`, remove: () => onChange({ ...filters, title: "" }) });
  if (filters.from) chips.push({ id: "from", label: `From ${formatMonth(filters.from)}`, remove: () => onChange({ ...filters, from: null }) });
  if (filters.to) chips.push({ id: "to", label: `Through ${formatMonth(filters.to)}`, remove: () => onChange({ ...filters, to: null }) });
  if (filters.minSalary !== null) chips.push({ id: "min", label: `Minimum ${lpa(filters.minSalary)}`, remove: () => onChange({ ...filters, minSalary: null }) });
  if (filters.maxSalary !== null) chips.push({ id: "max", label: `Maximum ${lpa(filters.maxSalary)}`, remove: () => onChange({ ...filters, maxSalary: null }) });
  if (!chips.length) return null;
  return <ul className="filter-chips" aria-label="Active filters">{chips.map((chip) => <li key={chip.id}>
    <button type="button" aria-label={`Remove ${chip.label}`} onClick={chip.remove}>{chip.label}<X size={14} /></button>
  </li>)}</ul>;
}

export function filterSummary(filters: Filters) {
  return Object.values(filters.categories).reduce((total, keys) => total + (keys?.length ?? 0), 0)
    + Number(Boolean(filters.title)) + Number(Boolean(filters.from)) + Number(Boolean(filters.to))
    + Number(filters.minSalary !== null) + Number(filters.maxSalary !== null);
}
