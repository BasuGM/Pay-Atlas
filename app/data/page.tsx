import type { Metadata } from "next";
import { DataBrowser } from "@/components/data-browser";
import { columns, LICENCE_URL, SOURCE_URL } from "@/lib/source";

export const metadata: Metadata = { title: "Data & methodology" };

export default function DataPage() {
  return <div className="site-frame page-frame">
    <header className="page-intro">
      <h1>Data and methodology</h1>
      <p>Inspect the original postings, download the data, and see how PayAtlas calculates its statistics.</p>
    </header>
    <nav className="page-anchors" aria-label="On this page">
      <a href="#postings">Browse postings</a>
      <a href="#methodology">Statistical methodology</a>
      <a href="#limitations">Coverage and limitations</a>
      <a href="#columns">Column definitions</a>
    </nav>
    <DataBrowser />
    <div className="method-sections">
      <section id="methodology" aria-labelledby="methodology-title">
        <h2 id="methodology-title">Statistical methodology</h2>
        <div className="method-content">
          <p>PayAtlas uses Fliar BI’s <a href={SOURCE_URL}>India Salary Benchmarks 2026 public sample</a> under <a href={LICENCE_URL}>CC BY-NC 4.0</a>. Fliar deduplicated source postings and converted advertised pay to annual INR. PayAtlas standardises whitespace, groups case variants of categorical labels, validates salary values, and recalculates all statistics from the bundled sample.</p>
          <dl className="method-list">
            <div><dt>Salary and percentiles</dt><dd>PayAtlas uses the published midpoint, including a single advertised figure when the posting gives one. Mean and percentiles use observed values. Percentiles interpolate between adjacent observations at the fractional position <code>(n − 1) × p</code> in the sorted values.</dd></div>
            <div><dt>Advertised range</dt><dd>Range width is the upper bound minus the lower bound for postings with two valid, ordered bounds. The median range width is calculated from those individual widths.</dd></div>
            <div><dt>Counts and denominators</dt><dd>Posting counts include all matching records. Posted salaries and unique-company counts use the records with the relevant observations. Unique companies count distinct named employers, with case variants grouped. Each category’s share uses all filtered postings as its denominator before sample-size and display limits.</dd></div>
            <div><dt>Distributions and comparisons</dt><dd>Histogram bins include their lower bound and exclude the upper bound, except for the last bin, which includes both endpoints. Box-plot whiskers end at the observed values within 1.5 interquartile ranges of the lower and upper quartiles. Values beyond the whiskers are shown individually. The comparison percentage uses Segment A’s median as the baseline.</dd></div>
            <div><dt>Missing and sparse observations</dt><dd>Blank and masked categories can appear as “Not stated.” Missing salary values stay blank in CSV exports. A blank month, an unavailable measure, and a genuine zero have distinct statuses. The Explorer applies the chosen minimum to usable observations and flags displayed groups with fewer than 20 observations.</dd></div>
          </dl>
        </div>
      </section>
      <section id="limitations" aria-labelledby="limitations-title">
        <h2 id="limitations-title">Coverage and limitations</h2>
        <div className="method-content">
          <p>The public release covers Indian job postings with stated pay from January 2024 through June 2026. Fliar retained postings for a fixed subset of employers. Employers that advertise pay and periods with heavier collection can be over-represented.</p>
          <ul>
            <li>Posting counts describe the public sample. Shifts over time can reflect changes in collection coverage as well as hiring activity.</li>
            <li>Advertised pay describes posted figures. Actual compensation can differ and can include bonuses, benefits or variable pay.</li>
            <li>Job titles, industry categories and source locations can be inconsistent. Role family and seniority sometimes come from Fliar’s classification rules.</li>
            <li>Differences between cities, employers or roles can reflect the mix of postings and employers represented in the sample.</li>
          </ul>
        </div>
      </section>
      <section id="columns" aria-labelledby="columns-title">
        <h2 id="columns-title">Column definitions</h2>
        <div className="method-content"><dl className="method-list">
          {columns.map(([key, label, description]) => <div key={key}><dt>{label} <code>{key}</code></dt><dd>{description}</dd></div>)}
        </dl></div>
      </section>
    </div>
  </div>;
}
