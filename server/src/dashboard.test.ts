import test from 'node:test';
import assert from 'node:assert/strict';
import { getDashboard } from './dashboard';

test('returns dashboard totals and available services', () => {
  const result = getDashboard();

  assert.ok(result.totals.requests > 0);
  assert.ok(result.byService.length > 0);
  assert.ok(result.daily.length > 0);
  assert.ok(result.available.services.length > 0);
});

test('service and date filters restrict the returned data', () => {
  const result = getDashboard({
    service: 'search',
    from: '2026-10-01',
    to: '2026-10-05'
  });

  assert.ok(result.byService.length > 0);
  assert.ok(result.byService.every(item => item.service === 'search'));
  assert.ok(
    result.daily.every(
      item => item.date >= '2026-10-01' && item.date <= '2026-10-05'
    )
  );
});