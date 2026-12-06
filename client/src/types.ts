export interface QualityIssue { type: string; severity: 'info' | 'warning'; message: string; count?: number; }
export interface ServiceMetric { service: string; requests: number; errors: number; errorRate: number; cost: number; averageDailyP95Ms: number | null; records: number; }
export interface DashboardData {
  generatedAt: string;
  totals: { requests: number; errors: number; errorRate: number; cost: number; averageDailyP95Ms: number | null; records: number };
  daily: { date: string; requests: number; errors: number; errorRate: number; cost: number }[];
  byService: ServiceMetric[];
  insights: { service: string; firstErrorRate: number; secondErrorRate: number; errorRateChange: number | null; firstP95Ms: number | null; secondP95Ms: number | null; latencyChange: number | null }[];
  quality: { rawRecords: number; uniqueRecords: number; includedRecords: number; excludedCollisionRecords: number; issues: QualityIssue[] };
  available: { services: string[]; from: string; to: string };
}
