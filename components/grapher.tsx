"use client";

import dynamic from "next/dynamic";
import { ChartNoAxesColumnIncreasing, Download, Expand, ImageDown, Link2, Table2 } from "lucide-react";
import { useCallback, useId, useRef, useState, type ReactNode } from "react";
import type { EChartsType } from "echarts/core";
import { saveBlob, saveCsv } from "@/lib/downloads";
import type { Figure } from "@/lib/figures";
import { sitePath } from "@/lib/site-path";
import { LICENCE_URL, SOURCE_URL } from "@/lib/source";
import { DialogPanel } from "./ui/dialog";

const ChartCanvas = dynamic(() => import("./chart-canvas"), {
  ssr: false,
  loading: () => <div className="plot plot-loading" role="status">Loading chart…</div>,
});

function FigureTable({ figure, onSelect }: { figure: Figure; onSelect?: (key: string) => void }) {
  if (!figure.rows.length) return <div className="figure-empty">{figure.empty ?? "No data to display."}</div>;
  return <div className="figure-table-wrap" tabIndex={0} role="region" aria-label={`Table for ${figure.title}`}>
    <table className="figure-table">
      <caption className="sr-only">{figure.title}</caption>
      <thead><tr>{figure.columns.map((column) => <th scope="col" key={column.key}>{column.label}</th>)}</tr></thead>
      <tbody>{figure.rows.map((row) => (
        <tr key={row.key}>
          {figure.columns.map((column, index) => {
            const value = row.cells[column.key];
            const text = typeof value === "number" && column.format ? column.format(value) : value ?? "—";
            if (!index) {
              return <th key={column.key} scope="row">{row.filterKey && onSelect
                ? <button type="button" className="table-link" aria-label={`Filter by ${text}`} onClick={() => onSelect(row.filterKey!)}>{text}</button>
                : text}</th>;
            }
            return <td key={column.key}>{text}</td>;
          })}
        </tr>
      ))}</tbody>
    </table>
  </div>;
}

function saveFigureImage(chart: EChartsType, figure: Figure) {
  const namespace = "http://www.w3.org/2000/svg";
  const width = Math.max(chart.getWidth(), 580);
  const chartHeight = chart.getHeight();
  const image = document.createElementNS(namespace, "svg");
  image.setAttribute("width", String(width));
  image.setAttribute("height", String(chartHeight + 106));
  image.setAttribute("viewBox", `0 0 ${width} ${chartHeight + 106}`);
  const background = document.createElementNS(namespace, "rect");
  background.setAttribute("width", "100%");
  background.setAttribute("height", "100%");
  background.setAttribute("fill", "#ffffff");
  image.append(background);
  const description = document.createElementNS(namespace, "desc");
  description.textContent = figure.subtitle;
  image.append(description);
  const label = (value: string, y: number, font: string, size: number) => {
    const text = document.createElementNS(namespace, "text");
    text.setAttribute("x", "16");
    text.setAttribute("y", String(y));
    text.setAttribute("font-family", font);
    text.setAttribute("font-size", String(size));
    text.setAttribute("fill", "#002147");
    text.textContent = value;
    image.append(text);
  };
  label(figure.title, 27, "Georgia, serif", 18);
  label(figure.sample, 48, "Arial, sans-serif", 12);
  const rendered = new DOMParser().parseFromString(chart.renderToSVGString(), "image/svg+xml").documentElement;
  rendered.setAttribute("x", String((width - chart.getWidth()) / 2));
  rendered.setAttribute("y", "54");
  image.append(rendered);
  label("Source: Fliar BI · India Salary Benchmarks 2026 · CC BY-NC 4.0", chartHeight + 83, "Arial, sans-serif", 12);
  saveBlob(new Blob([new XMLSerializer().serializeToString(image)], { type: "image/svg+xml" }), `${figure.filename}.svg`);
}

type Legend = { key: string; label: string; color: string; visible: boolean; disabled?: boolean; onToggle: () => void };

export function Grapher({ figure, onSelect, view, onView, shareUrl, exploreLink, options, legend, compact }: {
  figure: Figure;
  onSelect?: (key: string) => void;
  view: "chart" | "table";
  onView: (view: "chart" | "table") => void;
  shareUrl: string;
  exploreLink?: ReactNode;
  options?: ReactNode;
  legend?: Legend[];
  compact?: boolean;
}) {
  const titleId = useId();
  const helpId = useId();
  const inline = useRef<EChartsType | null>(null);
  const fullscreen = useRef<EChartsType | null>(null);
  const [imageReady, setImageReady] = useState(false);
  const [fullImageReady, setFullImageReady] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [copyField, setCopyField] = useState("");
  const inlineReady = useCallback((chart: EChartsType | null) => {
    inline.current = chart;
    setImageReady(Boolean(chart));
  }, []);
  const fullReady = useCallback((chart: EChartsType | null) => {
    fullscreen.current = chart;
    setFullImageReady(Boolean(chart));
  }, []);

  async function share() {
    const value = new URL(sitePath(shareUrl), window.location.origin).href;
    try {
      await navigator.clipboard.writeText(value);
      setCopyField("");
      setFeedback("Link copied");
    } catch {
      setCopyField(value);
      setFeedback("Share link ready");
    }
  }

  function downloadCsv() {
    saveCsv(`${figure.filename}.csv`, figure.columns.map((column) => column.label),
      figure.rows.map((row) => figure.columns.map((column) => row.cells[column.key] ?? null)));
  }

  function body(isFull: boolean) {
    const target = isFull ? fullscreen : inline;
    return <>
      {legend && <div className="figure-legend" aria-label="Chart legend">
        {legend.map((item) => <button type="button" key={item.key} aria-pressed={item.visible} disabled={item.disabled}
          className="legend-button" onClick={item.onToggle}>
          <span style={{ background: item.color }} />{item.label}
        </button>)}
      </div>}
      {view === "table" ? <FigureTable figure={figure} onSelect={onSelect} />
        : figure.empty ? <div className="figure-empty" role="status">{figure.empty}</div>
        : <ChartCanvas figure={figure} compact={compact && !isFull}
          onSelect={onSelect} onReady={isFull ? fullReady : inlineReady} />}
      <div className="figure-meta">
        <span>Source <a href={SOURCE_URL}>Fliar BI</a> <span className="meta-separator">·</span> <a href={LICENCE_URL}>CC BY-NC 4.0</a></span>
        <span>{figure.sample}</span>
      </div>
      {figure.note && <p className="figure-note">{figure.note}</p>}
      <div className="figure-toolbar" aria-label="Figure controls">
        <div className="figure-tabs" role="group" aria-label="Figure view">
          <button type="button" aria-pressed={view === "chart"} onClick={() => onView("chart")}><ChartNoAxesColumnIncreasing size={16} />Chart</button>
          <button type="button" aria-pressed={view === "table"} onClick={() => onView("table")}><Table2 size={16} />Table</button>
        </div>
        <div className="figure-tools">
          {!isFull && <DialogPanel className="figure-dialog" title={figure.title} description={figure.subtitle}
            trigger={<button type="button" className="icon-button" title="Fullscreen" aria-label="Fullscreen"><Expand size={17} /></button>}>
            {body(true)}
          </DialogPanel>}
          <button type="button" className="icon-button" disabled={!figure.rows.length} onClick={downloadCsv} title="Download CSV" aria-label="Download CSV"><Download size={17} /></button>
          <button type="button" className="icon-button" disabled={view !== "chart" || !(isFull ? fullImageReady : imageReady)}
            onClick={() => { if (target.current) saveFigureImage(target.current, figure); }} title="Download chart image" aria-label="Download chart image"><ImageDown size={17} /></button>
          <button type="button" className="icon-button" onClick={share} title="Copy share link" aria-label="Copy share link"><Link2 size={18} /></button>
        </div>
      </div>
      {feedback && (!isFull || fullImageReady || view === "table") && <div className="figure-feedback" role="status">{feedback}
        {copyField && <input aria-label="Share URL" value={copyField} readOnly onFocus={(event) => event.target.select()} />}
      </div>}
    </>;
  }

  return <figure className={`grapher${compact ? " grapher-compact" : ""}`} aria-labelledby={titleId}>
    <figcaption className="figure-heading">
      <div>
        <h2 id={titleId}>{figure.title}</h2>
        <p id={helpId}>{figure.subtitle}</p>
      </div>
      {options}
    </figcaption>
    {body(false)}
    {exploreLink && <div className="figure-explore-link">{exploreLink}</div>}
  </figure>;
}
