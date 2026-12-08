"use client";

import {
  flexRender, getCoreRowModel, getPaginationRowModel, getSortedRowModel, useReactTable,
  type ColumnDef, type SortingState, type VisibilityState,
} from "@tanstack/react-table";
import { ArrowDown, ArrowUp, Columns3, Download, ListFilter, RotateCcw, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { useDataset, type Dataset } from "@/lib/client-state";
import { dimensionLabel, dimensions, type Dimension } from "@/lib/dimensions";
import { saveCsv } from "@/lib/downloads";
import { emptyFilters, filterPostings, type Filters } from "@/lib/filters";
import { count, inr } from "@/lib/format";
import { sitePath } from "@/lib/site-path";
import { columns, CSV_FILE, type Posting, type SourceColumn } from "@/lib/source";
import { DatasetState } from "./dataset-state";
import { FilterChips, FilterFields, filterSummary } from "./filters";
import { SelectField } from "./select-field";
import { DialogPanel } from "./ui/dialog";

const initialVisibility: VisibilityState = {
  posting_id: false, company_domain: false, industry_category: false,
  salary_min_inr: false, salary_max_inr: false, fliar_profile_url: false,
};
const displayOrder: SourceColumn[] = ["job_title", "company", "city", "role_family", "seniority", "experience_band",
  "industry_category", "posted_month", "salary_min_inr", "salary_max_inr", "salary_mid_inr",
  "posting_id", "company_domain", "fliar_profile_url"];
const tableColumns: ColumnDef<Posting, string | number | undefined>[] = columns.map(([key, label]) => ({
  id: key, header: label, accessorFn: (row) => row[key] ?? undefined, sortUndefined: "last",
  cell: ({ getValue }) => {
    const value = getValue();
    if (value === undefined) return <span className="raw-blank" aria-label="Missing value">—</span>;
    if (typeof value === "number" && key.startsWith("salary_")) return inr(value);
    if (typeof value === "string" && key in dimensions) return dimensionLabel(key as Dimension, value);
    return value;
  },
}));

function PostingTable({ rows, total, filters, setFilters, data, query, setQuery }: {
  rows: Posting[]; total: number; filters: Filters; setFilters: (filters: Filters) => void;
  data: Dataset; query: string; setQuery: (query: string) => void;
}) {
  const [sorting, setSorting] = useState<SortingState>([{ id: "posted_month", desc: true }]);
  const [columnVisibility, setColumnVisibility] = useState(initialVisibility);
  const table = useReactTable({
    data: rows, columns: tableColumns, getRowId: (row) => row.posting_id,
    state: { sorting, columnVisibility }, initialState: { columnOrder: displayOrder, pagination: { pageSize: 25 } },
    onSortingChange: setSorting, onColumnVisibilityChange: setColumnVisibility,
    getCoreRowModel: getCoreRowModel(), getSortedRowModel: getSortedRowModel(), getPaginationRowModel: getPaginationRowModel(),
    enableMultiSort: false,
  });
  const active = filterSummary(filters);
  const { pageIndex, pageSize } = table.getState().pagination;
  const first = rows.length ? Math.min(pageIndex * pageSize + 1, rows.length) : 0;
  const last = Math.min((pageIndex + 1) * pageSize, rows.length);
  function exportRows() {
    const sorted = table.getSortedRowModel().rows;
    saveCsv("payatlas-fliar-filtered-postings.csv", columns.map(([column]) => column),
      sorted.map(({ original }) => columns.map(([column]) => original[column])));
  }

  return <>
    <div className="raw-tools">
      <label className="field raw-search">Search postings
        <span className="input-with-icon"><Search size={16} /><input value={query} maxLength={200} placeholder="Search across all columns"
          onChange={(event) => setQuery(event.target.value)} /></span>
      </label>
      <div className="raw-actions">
        <DialogPanel title="Posting filters" className="segment-dialog"
          trigger={<button type="button" className="button secondary"><ListFilter size={17} /> Filters{active ? ` (${active})` : ""}</button>}>
          <div className="dialog-filter-scroll"><FilterFields filters={filters} onChange={setFilters} categories={data.categories} /></div>
          <div className="dialog-filter-footer"><button className="plain-button" disabled={!active} type="button"
            onClick={() => setFilters(emptyFilters)}><RotateCcw size={15} /> Reset filters</button></div>
        </DialogPanel>
        <DialogPanel title="Visible columns"
          trigger={<button type="button" className="button secondary"><Columns3 size={17} /> Columns</button>}>
          <div className="column-picker">
            {table.getAllLeafColumns().map((column) => <label key={column.id} className="check-option">
              <input type="checkbox" checked={column.getIsVisible()}
                disabled={column.getIsVisible() && table.getVisibleLeafColumns().length === 1} onChange={column.getToggleVisibilityHandler()} />
              <span>{String(column.columnDef.header)}</span>
            </label>)}
            <button type="button" className="plain-button" onClick={() => setColumnVisibility(initialVisibility)}>Restore default columns</button>
          </div>
        </DialogPanel>
        <button type="button" className="button secondary" onClick={exportRows} disabled={!rows.length}><Download size={17} /> Download filtered CSV</button>
      </div>
    </div>
    <FilterChips filters={filters} categories={data.categories} onChange={setFilters} />
    <p className="raw-results" aria-live="polite"><strong>{count(rows.length)}</strong> of {count(total)} postings</p>
    <div className="raw-table-wrap" role="region" aria-label="Scrollable job postings" tabIndex={0}>
      <table className="raw-table">
        <caption className="sr-only">Fliar BI job postings</caption>
        <thead>{table.getHeaderGroups().map((group) => <tr key={group.id}>
          {group.headers.map((header) => {
            const order = header.column.getIsSorted();
            return <th key={header.id} scope="col" aria-sort={order === "asc" ? "ascending" : order === "desc" ? "descending" : undefined}>
              <button type="button" onClick={header.column.getToggleSortingHandler()}>
                {flexRender(header.column.columnDef.header, header.getContext())}
                {order === "asc" ? <ArrowUp size={14} /> : order === "desc" ? <ArrowDown size={14} /> : <span className="sort-icon" aria-hidden="true">↕</span>}
              </button>
            </th>;
          })}
        </tr>)}</thead>
        <tbody>{table.getRowModel().rows.map((row) => <tr key={row.id}>
          {row.getVisibleCells().map((cell) => <td key={cell.id} className={`raw-column-${cell.column.id}`}>
            {flexRender(cell.column.columnDef.cell, cell.getContext())}
          </td>)}
        </tr>)}</tbody>
      </table>
      {!rows.length && <p className="raw-empty">No postings match this search and filter combination.</p>}
    </div>
    <div className="table-pagination">
      <p>{count(first)}–{count(last)} of {count(rows.length)} postings</p>
      <div>
        <SelectField label="Rows per page" value={pageSize} onChange={(value) => table.setPageSize(Number(value))}>
          <option value={10}>10</option><option value={25}>25</option><option value={50}>50</option><option value={100}>100</option>
        </SelectField>
        <button className="button secondary" type="button" onClick={() => table.previousPage()} disabled={!table.getCanPreviousPage()}>Previous</button>
        <button className="button secondary" type="button" onClick={() => table.nextPage()} disabled={!table.getCanNextPage()}>Next</button>
      </div>
    </div>
  </>;
}

function DataQuality({ data }: { data: Dataset }) {
  const { quality } = data;
  const affected = columns.filter(([key]) => quality.missing[key] || quality.invalid[key] || key === "company");
  return <section className="data-quality" aria-labelledby="data-quality-heading">
    <div>
      <h2 id="data-quality-heading">Data quality</h2>
      <p>The table shows fields with missing or invalid observations. The source includes {count(quality.maskedCompanies)} postings with masked employer names and {count(quality.invalidRanges)} inverted salary ranges.</p>
    </div>
    <div className="comparison-table-wrap">
      <table className="comparison-table">
        <thead><tr><th scope="col">Field</th><th scope="col">Blank in source</th><th scope="col">Invalid</th></tr></thead>
        <tbody>{affected.map(([key, label]) => <tr key={key}>
          <th scope="row">{label}</th><td>{count(quality.missing[key])}</td><td>{count(quality.invalid[key])}</td>
        </tr>)}</tbody>
      </table>
    </div>
  </section>;
}

export function DataBrowser() {
  const { data, failed, retry } = useDataset();
  const [filters, setFilters] = useState(emptyFilters);
  const [query, setQuery] = useState("");
  const rows = useMemo(() => {
    if (!data) return [];
    const filtered = filterPostings(data.rows, filters);
    const search = query.trim().normalize("NFKC").toLowerCase();
    if (!search) return filtered;
    return filtered.filter((row) => columns.some(([key]) => {
      const value = row[key];
      if (value === null) return false;
      const sourceValue = String(value).normalize("NFKC").toLowerCase();
      if (sourceValue.includes(search)) return true;
      return (typeof value === "number" ? inr(value) : key in dimensions ? dimensionLabel(key as Dimension, value) : value)
        .toLowerCase().includes(search);
    }));
  }, [data, filters, query]);

  return <>
    <section id="postings" className="data-postings" aria-labelledby="postings-heading">
      <div className="data-heading">
        <div><h2 id="postings-heading">Browse job postings</h2><p>Salary columns show annual Indian rupees.</p></div>
        <a href={sitePath(`/data/${CSV_FILE}`)} download className="button"><Download size={17} /> Download original CSV</a>
      </div>
      {data ? <PostingTable rows={rows} filters={filters} setFilters={setFilters} data={data} total={data.rows.length}
        query={query} setQuery={setQuery} /> : <DatasetState failed={failed} retry={retry} />}
    </section>
    {data && <DataQuality data={data} />}
  </>;
}
