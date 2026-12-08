# PayAtlas

PayAtlas is a static research site for exploring advertised salaries and job postings in India. It uses the [Fliar BI India Salary Benchmarks 2026 public sample](https://fliarbi.com/datasets/india-salary-benchmarks-2026/) under [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/).

## Run locally

Use Node.js 22 and npm.

```sh
npm ci
npm run dev
```

Open [http://localhost:3000/](http://localhost:3000/).

To build and serve the production export locally:

```sh
npm run build
npm run serve
```

Open [http://127.0.0.1:4173/](http://127.0.0.1:4173/). Next.js writes the static application to `out/`. The local server resolves directory index files for all four routes and preserves query strings on trailing-slash redirects. The browser loads the data and calculates results locally.

## Completed features

- **Overview** publishes computed sample figures, three research findings, three interactive charts, and seven questions that open configured Explorer views.
- **Explorer** offers 11 metrics, eight grouping dimensions, 13 presets, searchable filters, sample thresholds, six plot types, and a table view. Category selection works from eligible chart marks and table rows.
- **Comparison Studio** supports independent segments, a shared histogram in counts or percentages, salary summaries and differences, and four starting examples.
- **Data and methodology** includes raw posting search, sorting, pagination, column visibility, filters, filtered CSV, the original sample, a data-quality report, and statistical definitions.
- **Shared figures** include Chart and Table views, keyboard-accessible fullscreen, SVG downloads, CSV downloads, attribution, and sample sizes. Versioned links restore validated Explorer and Comparison configurations ahead of local preferences.

## Data and limitations

The build verifies the original CSV’s SHA-256 checksum and validates all 12,958 records before generating a compact browser dataset. The bundled CSV remains byte-for-byte identical to the publisher’s download. PayAtlas standardises category whitespace and case for analysis, treats masked employers as unknown, and calculates its own aggregates. Filtered CSV exports contain the processed values.

Rows cover January 2024 through June 2026. Fliar sampled postings with stated pay for a fixed subset of employers. Coverage varies across dates, employers, and places. Counts describe the sample, and compensation describes the figures shown in the posting. Salary observations, empty categories, unavailable results, and actual zero values are handled separately.

## Deferred features

All planned v1 features are included.

## Verification

Verified locally with Node.js 22. TypeScript checking and the production build passed. All 10 Vitest checks and all 22 Playwright runs passed. Playwright verified direct navigation and refresh for all four exported routes, including shared URLs and directory redirects.

```sh
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

The Playwright suite serves `out/` and tests desktop Chromium and a mobile Chromium viewport. To run against an installed Google Chrome instead, set `PAYATLAS_TEST_BROWSER=chrome` when running the suite.
