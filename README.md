# PayAtlas

![Node.js 22](https://img.shields.io/badge/Node.js-22-43853D?logo=nodedotjs&logoColor=white)
![Next.js 16](https://img.shields.io/badge/Next.js-16-111827?logo=nextdotjs&logoColor=white)
![React 19](https://img.shields.io/badge/React-19-087EA4?logo=react&logoColor=white)
![TypeScript 5](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
[![Next.js CI](https://github.com/BasuGM/Pay-Atlas/actions/workflows/nextjs.yml/badge.svg?branch=main&event=push)](https://github.com/BasuGM/Pay-Atlas/actions/workflows/nextjs.yml)

**Explore the economics of work in India.** PayAtlas turns 12,958 job postings with advertised pay into interactive charts. Explore salaries across roles, experience levels and cities, then share a view or download the data behind it. [Fliar BI public sample](https://fliarbi.com/datasets/india-salary-benchmarks-2026/)

![PayAtlas Overview showing advertised pay by experience and the headline sample statistics.](docs/images/overview.jpg)

## Quick start

Use Node.js 22 and npm.

```sh
npm ci
npm run dev
```

Open [PayAtlas locally](http://localhost:3000/) or go straight to the [Explorer](http://localhost:3000/explore/).

## Screens

### Explorer

![The Explorer with posting filters on the left, metric and grouping controls above the chart, and role-family salary bars on the right.](docs/images/explorer.jpg)

Choose from 11 metrics, eight grouping dimensions and 13 presets. Use the filters to narrow the sample, or select a category directly in an eligible chart or its keyboard-accessible table. Figures offer fullscreen, share links, SVG downloads and CSV exports.

### Comparison Studio

![Comparison Studio showing Bengaluru and Hyderabad, with segment summaries and both salary distributions on the same scale.](docs/images/compare.jpg)

Filter two segments independently. Compare posting counts, salary percentiles and median differences. The distributions use common salary bands and can show counts or the share of each segment.

## Routes

| Route | What you can do |
| --- | --- |
| [`/`](http://localhost:3000/) | Read sample findings, view three interactive charts, and open any of seven research questions in the Explorer. |
| [`/explore/`](http://localhost:3000/explore/) | Filter, group, sort and chart the postings. Set a minimum sample size and export the displayed results. |
| [`/compare/`](http://localhost:3000/compare/) | Compare two segments on shared salary bands, starting with Bengaluru and Hyderabad. |
| [`/data/`](http://localhost:3000/data/) | Search, sort and page through postings. Choose visible columns, download the original or filtered CSV, and read the methodology and data-quality report. |

## Shared links

An Explorer or Comparison link carries the view and its settings in the versioned `v` and `state` query parameters. Opening a valid link restores the configuration ahead of saved browser preferences. Invalid shared configurations open the defaults.

## Data and methodology

PayAtlas uses the [Fliar BI India Salary Benchmarks 2026 public sample](https://fliarbi.com/datasets/india-salary-benchmarks-2026/) under [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/). The bundled original CSV matches the publisher’s bytes. PayAtlas standardises category whitespace and case for analysis, treats masked employers as unknown, and calculates its aggregates from the sample. Filtered CSV exports contain the processed values.

```mermaid
flowchart LR
  csv["Fliar BI CSV"] --> check["Verify checksum and validate rows"]
  check --> dataset["Static browser dataset"]
  dataset --> stats["Filter postings and calculate results"]
  stats --> views["Charts, tables and CSV exports"]
```

The sample covers January 2024 through June 2026. Fliar sampled postings with stated pay for a fixed subset of employers, so coverage varies by time, place and employer. Counts describe the sample, and salary figures are advertised amounts. Results distinguish missing observations, empty categories, undefined metrics and genuine zeros.

## Developer notes

All planned v1 features are included. Next.js always builds a static export in `out/`. The build validates the pinned CSV and prepares the dataset that the browser loads.

### Build and verify

```sh
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

Playwright starts the static server automatically and exercises desktop and mobile Chromium. Run `npm run serve` to browse the export at [http://127.0.0.1:4173/](http://127.0.0.1:4173/). To use an installed Google Chrome for tests, set `PAYATLAS_TEST_BROWSER=chrome`.

Local verification passed TypeScript, 10 statistical tests, both production builds, and all 22 Playwright checks against each export at `/` and `/Pay-Atlas/`. Both workflows passed actionlint.

### GitHub Actions and Pages

- [Next.js CI](.github/workflows/nextjs.yml) runs type checking, statistical tests, the root export and both browser projects on pushes and pull requests targeting `main`.
- [Deploy PayAtlas to GitHub Pages](.github/workflows/pages.yml) is a manual workflow on `main`. It reads the repository base path from GitHub Pages, tests the prefixed build, and publishes the tested `out/` artifact.

For the first publication, set **Settings → Pages → Build and deployment → Source** to **GitHub Actions**. In **Actions**, run **Deploy PayAtlas to GitHub Pages** from `main`. The successful deployment reports the published URL.

To verify the project path locally:

```sh
NEXT_PUBLIC_BASE_PATH=/Pay-Atlas npm run build
NEXT_PUBLIC_BASE_PATH=/Pay-Atlas npm run test:e2e
```

For a manual preview of that export, run `NEXT_PUBLIC_BASE_PATH=/Pay-Atlas npm run serve` and open [http://127.0.0.1:4173/Pay-Atlas/](http://127.0.0.1:4173/Pay-Atlas/).
