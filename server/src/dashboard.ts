import rawData from './service-usage.json';
import { QualityIssue, UsageRecord } from './types';

const rawRecords = rawData as UsageRecord[];

const stableKey = (record: UsageRecord): string => JSON.stringify([
  record.date, record.service, record.region, record.requests,
  record.errors, record.p95_ms, record.cost_usd
]);

function prepareData() {
  const issues: QualityIssue[] = [];
  const seen = new Set<string>();
  const unique: UsageRecord[] = [];
  let duplicateCount = 0;

  for (const record of rawRecords) {
    const key = stableKey(record);
    if (seen.has(key)) {
      duplicateCount += 1;
      continue;
    }
    seen.add(key);
    unique.push(record);
  }
  if (duplicateCount) {
    issues.push({ type: 'duplicate', severity: 'info', count: duplicateCount, message: `${duplicateCount} exact duplicate record${duplicateCount === 1 ? '' : 's'} removed from calculations.` });
  }

  // Identify casing variants. Keep the most frequently used spelling as canonical;
  // quarantine other spellings rather than silently merging/reassigning their data.
  const spellings = new Map<string, Map<string, number>>();
  for (const row of unique) {
    const normalized = row.service.trim().toLowerCase();
    const counts = spellings.get(normalized) ?? new Map<string, number>();
    counts.set(row.service, (counts.get(row.service) ?? 0) + 1);
    spellings.set(normalized, counts);
  }

  const canonicalNames = new Map<string, string>();
  const quarantined = new Set<UsageRecord>();
  for (const [normalized, counts] of spellings) {
    const variants = [...counts.entries()].sort((a, b) => b[1] - a[1]);
    canonicalNames.set(normalized, variants[0][0]);
    if (variants.length > 1) {
      const otherSpellings = variants.slice(1).map(([name]) => name);
      for (const row of unique) {
        if (row.service.trim().toLowerCase() === normalized && otherSpellings.includes(row.service)) quarantined.add(row);
      }
      issues.push({
        type: 'service_case_collision', severity: 'warning', count: quarantined.size,
        service: variants[0][0],
        message: `Service label has inconsistent casing (${variants.map(([name]) => name).join(', ')}). ${[...quarantined].filter(r => r.service.trim().toLowerCase() === normalized).length} non-canonical row(s) are excluded from service metrics until verified.`
      });
    }
  }

  const usable = unique.filter(row => !quarantined.has(row));
  const invalidCosts = usable.filter(row => row.cost_usd < 0);
  if (invalidCosts.length) {
    issues.push({ type: 'invalid_cost', severity: 'warning', count: invalidCosts.length, message: `${invalidCosts.length} record has a negative cost. It remains in request/error metrics but is excluded from cost totals.` });
  }
  const missingLatency = usable.filter(row => row.p95_ms === null || !Number.isFinite(row.p95_ms));
  if (missingLatency.length) {
    issues.push({ type: 'missing_latency', severity: 'info', count: missingLatency.length, message: `${missingLatency.length} record(s) have missing p95 latency. Missing values are ignored, not treated as zero.` });
  }

  const records = usable.map(row => ({ ...row, service: canonicalNames.get(row.service.trim().toLowerCase()) ?? row.service }));
  const dates = [...new Set(records.map(r => r.date))].sort();
  const services = [...new Set(records.map(r => r.service))].sort();
  const expected = dates.length * services.length;
  const combinations = new Set(records.map(r => `${r.date}|${r.service}`));
  const missingCount = expected - combinations.size;
  if (missingCount > 0) {
    issues.push({ type: 'missing_combination', severity: 'warning', count: missingCount, message: `${missingCount} date/service combination(s) are missing. No zero-usage records have been fabricated.` });
  }

  return { records, issues, dates, services, rawCount: rawRecords.length, uniqueCount: unique.length, excludedCollisionCount: quarantined.size };
}

const prepared = prepareData();

function summarize(rows: UsageRecord[]) {
  const requests = rows.reduce((sum, r) => sum + r.requests, 0);
  const errors = rows.reduce((sum, r) => sum + r.errors, 0);
  const cost = rows.reduce((sum, r) => sum + (r.cost_usd >= 0 ? r.cost_usd : 0), 0);
  const latencyValues = rows.map(r => r.p95_ms).filter((v): v is number => v !== null && Number.isFinite(v));
  return {
    requests,
    errors,
    errorRate: requests ? errors / requests * 100 : 0,
    cost: Number(cost.toFixed(2)),
    averageDailyP95Ms: latencyValues.length ? latencyValues.reduce((a, b) => a + b, 0) / latencyValues.length : null,
    records: rows.length
  };
}

export interface DashboardFilters { service?: string; from?: string; to?: string; }

export function getDashboard(filters: DashboardFilters = {}) {
  const filtered = prepared.records.filter(row =>
    (!filters.service || filters.service === 'all' || row.service === filters.service) &&
    (!filters.from || row.date >= filters.from) &&
    (!filters.to || row.date <= filters.to)
  );

  const totals = summarize(filtered);
  const dailyMap = new Map<string, UsageRecord[]>();
  for (const row of filtered) dailyMap.set(row.date, [...(dailyMap.get(row.date) ?? []), row]);
  const daily = [...dailyMap.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([date, rows]) => {
    const summary = summarize(rows);
    return { date, requests: summary.requests, errors: summary.errors, errorRate: Number(summary.errorRate.toFixed(3)), cost: summary.cost };
  });

  const serviceMap = new Map<string, UsageRecord[]>();
  for (const row of filtered) serviceMap.set(row.service, [...(serviceMap.get(row.service) ?? []), row]);
  const byService = [...serviceMap.entries()].map(([service, rows]) => ({ service, ...summarize(rows) }))
    .sort((a, b) => b.requests - a.requests);

  const fullRange = prepared.records.filter(r => (!filters.service || filters.service === 'all' || r.service === filters.service));
  const allDates = [...new Set(fullRange.map(r => r.date))].sort();
  const midpoint = Math.ceil(allDates.length / 2);
  const firstHalfDates = new Set(allDates.slice(0, midpoint));
  const secondHalfDates = new Set(allDates.slice(midpoint));
  const insights = byService.map(item => {
    const rows = fullRange.filter(r => r.service === item.service);
    const first = summarize(rows.filter(r => firstHalfDates.has(r.date)));
    const second = summarize(rows.filter(r => secondHalfDates.has(r.date)));
    const errorChange = first.errorRate > 0 ? second.errorRate / first.errorRate : null;
    const latencyChange = first.averageDailyP95Ms && second.averageDailyP95Ms ? second.averageDailyP95Ms / first.averageDailyP95Ms : null;
    return { service: item.service, firstErrorRate: first.errorRate, secondErrorRate: second.errorRate, errorRateChange: errorChange, firstP95Ms: first.averageDailyP95Ms, secondP95Ms: second.averageDailyP95Ms, latencyChange };
  }).filter(i => (i.errorRateChange !== null && i.errorRateChange >= 1.5) || (i.latencyChange !== null && i.latencyChange >= 1.5));

  const relevantIssues = prepared.issues;
  return {
    generatedAt: new Date().toISOString(),
    filters: { service: filters.service ?? 'all', from: filters.from ?? '', to: filters.to ?? '' },
    totals, daily, byService, insights, quality: {
      rawRecords: prepared.rawCount,
      uniqueRecords: prepared.uniqueCount,
      includedRecords: prepared.records.length,
      excludedCollisionRecords: prepared.excludedCollisionCount,
      issues: relevantIssues
    },
    available: { services: prepared.services, from: prepared.dates[0], to: prepared.dates[prepared.dates.length - 1] }
  };
}
