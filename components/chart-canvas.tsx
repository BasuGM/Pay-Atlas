"use client";

import { useEffect, useRef, useState } from "react";
import { init, use, type EChartsType } from "echarts/core";
import { BarChart, BoxplotChart, LineChart, ScatterChart } from "echarts/charts";
import { AriaComponent, GridComponent, TooltipComponent } from "echarts/components";
import { SVGRenderer } from "echarts/renderers";
import { missingCategory } from "@/lib/dimensions";
import { count, lpa, percent } from "@/lib/format";
import { binLabel, blue, type Figure } from "@/lib/figures";
import { formatMetric, metrics, sparseSampleSize, statusLabels } from "@/lib/stats";
import type { EChartsOption } from "echarts";

use([BarChart, BoxplotChart, LineChart, ScatterChart, AriaComponent, GridComponent, TooltipComponent, SVGRenderer]);

const axisColor = "#687584";
const lineColor = "#e0e6ec";
const textStyle = { fontFamily: "Lato, Arial, sans-serif", color: "#23364b" };
const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (character) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
}[character]!));

function tooltip(title: string, ...lines: string[]) {
  return `<strong>${escapeHtml(title)}</strong>${lines.map((line) => `<br>${escapeHtml(line)}`).join("")}`;
}

function axisLabel(mobile: boolean) {
  return { color: axisColor, fontSize: mobile ? 10 : 12, hideOverlap: true };
}

function options(figure: Figure, mobile: boolean, interactive: boolean): EChartsOption {
  const { plot } = figure;
  const shared: EChartsOption = {
    animation: false,
    backgroundColor: "#ffffff",
    textStyle,
    aria: { enabled: true, label: { description: `${figure.title}. ${figure.subtitle} Use the Table view for exact values.` } },
    tooltip: { trigger: "item", confine: true, padding: [10, 13], borderColor: "#d9dee4", textStyle: { ...textStyle, fontSize: 13 } },
  };
  const numeric = { type: "value" as const, axisLabel: axisLabel(mobile), splitLine: { lineStyle: { color: lineColor, type: "dashed" as const } }, min: 0 };
  const category = { type: "category" as const, axisLabel: axisLabel(mobile), axisTick: { show: false }, axisLine: { lineStyle: { color: lineColor } } };
  if (plot.kind === "histogram") {
    const bins = plot.series[0]?.bins ?? [];
    const active = plot.series.filter(({ visible }) => visible);
    const formatter = plot.scale === "share" ? percent : count;
    const maxHeight = Math.max(0, ...plot.series.flatMap((entry) => entry.bins.map((bin) =>
      plot.scale === "share" && entry.n ? bin.count * 100 / entry.n : bin.count)));
    return { ...shared, grid: { top: 24, right: 20, bottom: 59, left: mobile ? 43 : 56 },
      xAxis: { ...category, data: bins.map((bin) => lpa(bin.from)), axisLabel: { ...axisLabel(mobile), interval: mobile ? 5 : 3 },
        name: "Advertised salary midpoint (lakhs per year)", nameLocation: "middle", nameGap: 35, nameTextStyle: { color: axisColor } },
      yAxis: { ...numeric, axisLabel: { ...axisLabel(mobile), formatter }, minInterval: plot.scale === "count" ? 1 : undefined,
        max: plot.series.length > 1 && maxHeight ? Math.ceil(maxHeight * 1.08) : undefined },
      series: active.map((entry) => ({
        type: "bar", name: entry.label, itemStyle: { color: entry.color }, barCategoryGap: active.length === 1 ? "8%" : "13%",
        data: entry.bins.map((bin) => !entry.n ? null : plot.scale === "share" ? bin.count * 100 / entry.n : bin.count),
        tooltip: { formatter: (params) => {
          const index = Array.isArray(params) ? params[0].dataIndex : params.dataIndex;
          const bin = entry.bins[index];
          return tooltip(binLabel(bin), entry.label, `${count(bin.count)} postings`,
            ...(plot.scale === "share" && entry.n ? [`${percent(bin.count * 100 / entry.n)} of salary observations`] : []));
        } },
      })),
    };
  }
  if (plot.kind === "box") {
    const groups = plot.groups;
    const outliers = groups.flatMap((group, index) => (group.box?.outliers ?? []).map((value) => [index, value]));
    return { ...shared, grid: { top: 24, right: 20, bottom: mobile ? 86 : 110, left: 57 },
      xAxis: { ...category, data: groups.map(({ label }) => label), axisLabel: { ...axisLabel(mobile), width: 96, overflow: "truncate", rotate: groups.length > 5 ? 28 : 0 } },
      yAxis: { ...numeric, axisLabel: { ...axisLabel(mobile), formatter: lpa } },
      series: [
        { type: "boxplot", cursor: interactive ? "pointer" : "default",
          itemStyle: { color: "#dae9f9", borderColor: blue, borderWidth: 1.5 },
          data: groups.map(({ box }) => box ? [box.low, box.q1, box.median, box.q3, box.high] : []),
          tooltip: { formatter: (params) => {
            const group = groups[Array.isArray(params) ? params[0].dataIndex : params.dataIndex];
            const box = group.box;
            return box ? tooltip(group.label, `Median ${lpa(box.median)} · middle half ${lpa(box.q1)} to ${lpa(box.q3)}`,
              `Whiskers ${lpa(box.low)} to ${lpa(box.high)}`, `${count(box.n)} observations · ${count(box.outliers.length)} outliers`)
              : tooltip(group.label, statusLabels[group.status]);
          } },
        },
        { type: "scatter", cursor: interactive ? "pointer" : "default", symbolSize: 4, itemStyle: { color: blue, opacity: 0.55 },
          data: outliers, tooltip: { formatter: (params) => {
            const point = Array.isArray(params) ? params[0] : params;
            const [index, value] = point.value as number[];
            return tooltip(groups[index].label, `Outlier · ${lpa(value)}`);
          } } },
      ],
    };
  }

  const { groups, metric, kind } = plot;
  const formatter = (value: number) => formatMetric(value, metric);
  const amountAxis = { ...numeric, axisLabel: { ...axisLabel(mobile), formatter }, minInterval: metrics[metric].kind === "count" ? 1 : undefined };
  const pointTooltip = (index: number) => {
    const group = groups[index];
    if (!group) return "";
    return tooltip(group.label, group.value === null ? statusLabels[group.status] : `${metrics[metric].short}: ${formatter(group.value)}`,
      `${count(group.postings)} postings · ${count(group.observations)} observations`,
      ...(group.status === "available" && group.observations < sparseSampleSize ? ["Small sample"] : []));
  };
  if (kind === "scatter") {
    return { ...shared, grid: { top: 24, right: mobile ? 24 : 42, bottom: 62, left: mobile ? 47 : 61 },
      xAxis: { ...numeric, axisLabel: { ...axisLabel(mobile), formatter: count },
        name: "Matching postings", nameLocation: "middle", nameGap: 36, nameTextStyle: { color: axisColor } },
      yAxis: amountAxis,
      series: [{ type: "scatter", symbolSize: 12, cursor: interactive ? "pointer" : "default",
        itemStyle: { color: blue, opacity: 0.83 },
        data: groups.map((group) => [group.postings, group.value]),
        tooltip: { formatter: (params) => pointTooltip(Array.isArray(params) ? params[0].dataIndex : params.dataIndex) },
      }],
    };
  }

  const horizontal = kind === "bar";
  const x = { ...category, data: groups.map(({ label }) => label),
    axisLabel: { ...axisLabel(mobile), width: mobile ? 107 : 172, overflow: "truncate" as const,
      rotate: !horizontal && kind === "column" && groups.length > 5 ? 28 : 0 } };
  const showValues = horizontal && groups.length <= 10;
  const data = groups.map((group) => ({
    value: kind === "line" && group.key === missingCategory ? null : group.value,
    itemStyle: { color: blue, opacity: group.observations >= sparseSampleSize ? 1 : 0.58 },
  }));
  const unknownIndex = kind === "line" ? groups.findIndex((group) => group.key === missingCategory && group.value !== null) : -1;
  const speed = kind === "line" && groups.length > 10;
  return { ...shared,
    grid: horizontal
      ? { top: 11, bottom: 40, left: mobile ? 111 : 192, right: showValues ? (mobile ? 54 : 74) : 23 }
      : { top: 27, right: 22, bottom: kind === "column" && groups.length > 5 ? 99 : 64, left: mobile ? 48 : 62 },
    xAxis: horizontal ? amountAxis : { ...x, axisLabel: { ...x.axisLabel, interval: speed ? (mobile ? 7 : 4) : "auto" } },
    yAxis: horizontal ? { ...x, inverse: true } : amountAxis,
    series: [{
      type: kind === "line" ? "line" : "bar", data, cursor: interactive ? "pointer" : "default",
      barMaxWidth: horizontal ? 21 : 34, showSymbol: true, symbol: "circle", symbolSize: speed ? 5 : 8,
      connectNulls: false, lineStyle: { color: blue, width: 2.5 },
      label: { show: showValues, position: "right", color: "#203a59", fontSize: mobile ? 10 : 12,
        formatter: ({ dataIndex }: { dataIndex: number }) => groups[dataIndex].value === null ? "" : formatter(groups[dataIndex].value!) },
      tooltip: { formatter: (params) => pointTooltip(Array.isArray(params) ? params[0].dataIndex : params.dataIndex) },
    }, ...(unknownIndex < 0 ? [] : [{
      type: "scatter" as const, data: [[unknownIndex, groups[unknownIndex].value]], symbolSize: 8,
      itemStyle: { color: axisColor }, tooltip: { formatter: () => pointTooltip(unknownIndex) },
    }])],
  };
}

export default function ChartCanvas({ figure, onSelect, onReady, compact }: {
  figure: Figure;
  onSelect?: (key: string) => void;
  onReady: (chart: EChartsType | null) => void;
  compact?: boolean;
}) {
  const element = useRef<HTMLDivElement>(null);
  const instance = useRef<EChartsType | null>(null);
  const latest = useRef({ figure, onSelect });
  const [narrow, setNarrow] = useState(false);

  useEffect(() => {
    latest.current = { figure, onSelect };
    instance.current?.setOption(options(figure, narrow, Boolean(onSelect)), { notMerge: true });
  }, [figure, narrow, onSelect]);

  useEffect(() => {
    if (!element.current) return;
    const chart = init(element.current, undefined, { renderer: "svg" });
    instance.current = chart;
    onReady(chart);
    const resize = () => {
      chart.resize();
      setNarrow(chart.getWidth() < 515);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(element.current);
    chart.setOption(options(latest.current.figure, chart.getWidth() < 515, Boolean(latest.current.onSelect)));
    chart.on("click", (event) => {
      const { figure: active, onSelect: select } = latest.current;
      const plot = active.plot;
      if (!select || plot.kind === "histogram" || plot.kind === "line") return;
      const index = plot.kind === "box" && event.seriesType === "scatter"
        ? (event.value as number[])[0] : event.dataIndex;
      const group = plot.groups[index];
      if (group?.status === "available") select(group.key);
    });
    return () => {
      observer.disconnect();
      chart.dispose();
      instance.current = null;
      onReady(null);
    };
  }, [onReady]);

  const chartRows = "groups" in figure.plot ? figure.plot.groups.length : 0;
  const height = figure.plot.kind === "bar" && chartRows > 10 ? Math.min(780, 50 + chartRows * 32) : undefined;
  return <div ref={element} data-testid="plot" role="img" aria-label={figure.title}
    className={compact ? "plot plot-compact" : "plot"} style={height ? { height } : undefined} />;
}
