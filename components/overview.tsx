"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useDataset, type Dataset } from "@/lib/client-state";
import { configurationUrl, type ExplorerConfig } from "@/lib/configuration";
import { formatMonth, missingCategory } from "@/lib/dimensions";
import { buildExplorerFigure } from "@/lib/figures";
import { filterPostings } from "@/lib/filters";
import { count, lpa, percent } from "@/lib/format";
import { presets } from "@/lib/presets";
import { SOURCE_URL } from "@/lib/source";
import { calculateMetric } from "@/lib/stats";
import { DatasetState } from "./dataset-state";
import { Grapher } from "./grapher";

const experience = presets[0].config;
const roles = presets[1].config;
const monthly = presets[6].config;

function overviewFindings(data: Dataset) {
  const { rows, categories } = data;
  const first = categories.experience_band.get("0-1 yrs");
  const last = categories.experience_band.get("16+ yrs");
  const earlySalary = calculateMetric(rows.filter((row) => row.experience_band === first?.key), "median").value;
  const lateSalary = calculateMetric(rows.filter((row) => row.experience_band === last?.key), "median").value;
  const common = [...categories.role_family.values()].sort((a, b) => b.count - a.count)[0];
  const city = [...categories.city.values()].filter((entry) => entry.key !== missingCategory).sort((a, b) => b.count - a.count)[0];
  return {
    median: calculateMetric(rows, "median").value,
    companies: calculateMetric(rows, "companies").value,
    experience: first && last && earlySalary !== null && lateSalary !== null ? { first, last, earlySalary, lateSalary } : null,
    common,
    city,
  };
}

function OverviewFigure({ data, config, compact = false }: { data: Dataset; config: ExplorerConfig; compact?: boolean }) {
  const [view, setView] = useState(config.view);
  const chart = useMemo(() => {
    const computed = buildExplorerFigure(data, filterPostings(data.rows, config.filters), config);
    if (config === experience) return { ...computed, title: "Advertised salary rises with experience",
      subtitle: "Median annual salary midpoint by the minimum experience requested. Unstated experience is shown separately." };
    if (config === monthly) return { ...computed, subtitle: "Median advertised salary midpoint by posting month. Sample coverage varies over time." };
    return computed;
  }, [data, config]);
  const href = configurationUrl("/explore/", { ...config, view });
  return <Grapher figure={chart} compact={compact} view={view} onView={setView}
    shareUrl={href} exploreLink={<Link href={href} className="text-link">Explore this chart</Link>} />;
}

export function Overview() {
  const { data, failed, retry } = useDataset();
  const findings = useMemo(() => data ? overviewFindings(data) : null, [data]);
  const questions = presets.filter((preset) => preset.question);

  return <>
    <section className="overview-hero site-frame" aria-labelledby="overview-title">
      <div className="hero-copy">
        <p className="eyebrow">India’s salary & employment explorer</p>
        <h1 id="overview-title">What do jobs in India pay?</h1>
        <p className="hero-tagline">Explore the economics of work in India.</p>
        <p className="hero-description">Follow the data behind advertised pay, from early-career roles to senior positions, and compare postings across professions, employers and cities.</p>
        <div className="hero-actions">
          <Link href="/explore/" className="button">Open the Explorer</Link>
          <Link href="/data/" className="text-link">Read the methodology</Link>
        </div>
      </div>
      <div className="hero-figure">
        {data ? <OverviewFigure data={data} config={experience} compact /> : <DatasetState failed={failed} retry={retry} />}
      </div>
    </section>

    {data && findings && <section className="sample-band" aria-labelledby="sample-heading">
      <div className="site-frame sample-inner">
        <h2 id="sample-heading" className="sr-only">Fliar BI research sample</h2>
        <dl className="headline-stats">
          <div><dt>Job postings</dt><dd>{count(data.rows.length)}</dd></div>
          <div><dt>Median advertised salary</dt><dd>{findings.median === null ? "—" : lpa(findings.median)}<small> / year</small></dd></div>
          <div><dt>Named employers</dt><dd>{findings.companies === null ? "—" : count(findings.companies)}</dd></div>
          <div><dt>Coverage</dt><dd className="coverage-value">{formatMonth(data.firstMonth)} – {formatMonth(data.lastMonth)}</dd></div>
        </dl>
        <p className="sample-source">Source <a href={SOURCE_URL}>Fliar BI · India Salary Benchmarks 2026</a></p>
      </div>
    </section>}

    <section className="overview-questions site-frame" aria-labelledby="questions-heading">
      <div className="section-intro">
        <h2 id="questions-heading">Explore the data</h2>
        <p>Open a research question in the Explorer, then change the measure, groupings or filters to investigate further.</p>
      </div>
      <ul className="question-list">
        {questions.map(({ id, question, config }) => <li key={id}>
          <Link href={configurationUrl("/explore/", config)}>{question}</Link>
        </li>)}
      </ul>
    </section>

    {data && findings && <section className="overview-findings" aria-labelledby="findings-heading">
      <div className="site-frame findings-inner">
        <div className="section-intro">
          <h2 id="findings-heading">What the sample shows</h2>
          <p>Findings from the public Fliar BI release, calculated from the postings available in PayAtlas.</p>
        </div>
        <ul className="finding-list">
          {findings.experience && <li><h3>Experience and pay</h3>
            <p>The median advertised midpoint was <strong>{lpa(findings.experience.earlySalary)}</strong> among {count(findings.experience.first.count)} postings asking for {findings.experience.first.label}, and <strong>{lpa(findings.experience.lateSalary)}</strong> among {count(findings.experience.last.count)} postings asking for {findings.experience.last.label}.</p></li>}
          {findings.common && <li><h3>The largest role family</h3>
            <p><strong>{findings.common.label}</strong> accounted for {count(findings.common.count)} postings, or {percent(findings.common.count * 100 / data.rows.length)} of the sample.</p></li>}
          {findings.city && <li><h3>The most represented city</h3>
            <p><strong>{findings.city.label}</strong> appears on {count(findings.city.count)} postings, the highest count among named cities in this release.</p></li>}
        </ul>
        <div className="feature-figures">
          <OverviewFigure data={data} config={roles} compact />
          <OverviewFigure data={data} config={monthly} compact />
        </div>
      </div>
    </section>}

    <section className="site-frame overview-method" aria-labelledby="about-sample-heading">
      <h2 id="about-sample-heading">About the sample</h2>
      <p>Fliar BI’s public release covers Indian postings that include an advertised salary. It samples a fixed set of employers, and coverage varies by month, location and industry. The figures describe the advertised pay and postings in that sample.</p>
      <Link href="/data/" className="text-link">Browse postings and read the statistical methodology</Link>
    </section>
  </>;
}
