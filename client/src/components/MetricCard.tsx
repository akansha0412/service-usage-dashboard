import { ReactNode } from 'react';

interface Props { label: string; value: string; helper: string; icon: ReactNode; }
export default function MetricCard({ label, value, helper, icon }: Props) {
  return <section className="metric-card"><div className="metric-top"><span>{label}</span><span className="metric-icon">{icon}</span></div><strong>{value}</strong><small>{helper}</small></section>;
}
