export interface UsageRecord {
  date: string;
  service: string;
  region: string;
  requests: number;
  errors: number;
  p95_ms: number | null;
  cost_usd: number;
}

export interface QualityIssue {
  type: 'duplicate' | 'service_case_collision' | 'invalid_cost' | 'missing_latency' | 'missing_combination';
  severity: 'info' | 'warning';
  message: string;
  date?: string;
  service?: string;
  count?: number;
}
