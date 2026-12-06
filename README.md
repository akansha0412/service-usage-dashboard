# Pulse — Service Usage Dashboard

## Overview

Pulse is a lightweight full-stack dashboard that helps an operations lead understand service usage and identify potential service-health issues across the supplied 30-day dataset.

The application provides a React dashboard backed by a small Express API. Data processing and aggregation happen on the server, and the frontend consumes the API rather than reading the JSON file directly.

## Tech stack

- React
- TypeScript
- Vite
- Node.js and Express
- Recharts
- CSS

## Getting started

**Requirements:** Node.js 20+ and npm.

Install dependencies:

```bash
npm install
```

Start the application:

```bash
npm run dev
```

Open http://localhost:5173.

The API runs at http://localhost:4000.

## Features

- Dashboard metrics for total requests, error rate and cost.
- Service filter.
- Date-range filtering.
- Daily usage visualisation.
- Service-level performance comparison.
- Automatic insights highlighting services whose error rate or average daily p95 latency has increased.
- Data-quality warnings for issues found in the supplied dataset.

## API

- `GET /api/health` — API health check.
- `GET /api/dashboard` — dashboard metrics and aggregated data.

Supported query parameters:

- `service` — filter by service.
- `from` — start date (`YYYY-MM-DD`).
- `to` — end date (`YYYY-MM-DD`).

Example:

```text
/api/dashboard?service=search&from=2026-10-01&to=2026-10-30
```

## Data handling decisions

I inspected the supplied dataset and handled the following issues:

1. **Duplicate records:** Exact duplicate rows are removed before aggregation to avoid double-counting.
2. **Inconsistent service casing:** Service labels are compared case-insensitively. The most frequently occurring spelling is treated as canonical. Rows with alternative spellings are flagged and excluded from service metrics rather than being silently assigned to another service.
3. **Missing latency:** Missing p95 values are ignored in latency calculations rather than treated as zero.
4. **Negative cost:** Negative cost values are excluded from cost totals. Their request and error values remain included in the corresponding metrics.
5. **Missing date/service combinations:** Missing combinations are reported instead of creating artificial zero-usage records.

The original dataset is kept unchanged.

## Metric definitions

- **Total requests:** Sum of requests across included records.
- **Error rate:** Total errors divided by total requests, expressed as a percentage. This is a weighted error rate.
- **Cost:** Sum of valid, non-negative cost values.
- **Average daily p95:** Arithmetic mean of the available daily p95 observations. This is not a recalculated overall p95 percentile.

## Automated insight

The dashboard compares the first and second halves of the available date range for each service.

A service is highlighted when its error rate or average daily p95 latency increases by at least 1.5 times.

This is intended as an early warning signal, not a diagnosis of the underlying cause.

## Tests and build

Run the automated tests:

```bash
npm test
```

Run the production build:

```bash
npm run build
```

## What I would improve next

Given more time, I would add stronger automated tests around data-quality edge cases, validate incoming data against an explicit schema, and allow the operations lead to configure alert thresholds instead of using a fixed threshold.
