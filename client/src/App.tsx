import { useEffect, useMemo, useState } from 'react';
import { Activity, AlertTriangle, ArrowDownRight, ArrowUpRight, CalendarDays, CheckCircle2, CircleDollarSign, Clock3, Database, Download, Filter, RefreshCw, Search, Server, ShieldAlert, TrendingUp } from 'lucide-react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import MetricCard from './components/MetricCard';
import { DashboardData } from './types';

const money = (value: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 2 }).format(value);
const number = (value: number) => new Intl.NumberFormat('en-US').format(value);
const dateLabel = (value: string) => new Date(`${value}T00:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

export default function App() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [service, setService] = useState('all');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);

  const query = useMemo(() => {
    const params = new URLSearchParams();
    if (service !== 'all') params.set('service', service);
    if (from) params.set('from', from);
    if (to) params.set('to', to);
    return params.toString();
  }, [service, from, to]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    fetch(`/api/dashboard${query ? `?${query}` : ''}`, { signal: controller.signal })
      .then(response => { if (!response.ok) throw new Error('Unable to load dashboard data.'); return response.json(); })
      .then((result: DashboardData) => setData(result))
      .catch((err: Error) => { if (err.name !== 'AbortError') setError(err.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [query, retry]);

  const filteredServices = (data?.byService ?? []).filter(item => item.service.toLowerCase().includes(search.toLowerCase()));
  const exportCsv = () => {
    if (!data) return;
    const rows = [['Service', 'Requests', 'Errors', 'Error rate (%)', 'Cost (USD)', 'Average daily p95 (ms)'], ...data.byService.map(s => [s.service, String(s.requests), String(s.errors), s.errorRate.toFixed(4), s.cost.toFixed(2), s.averageDailyP95Ms?.toFixed(2) ?? ''])];
    const csv = rows.map(row => row.map(value => `"${value.replace(/"/g, '""')}"`).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
    const link = document.createElement('a'); link.href = url; link.download = 'service-usage-summary.csv'; link.click(); URL.revokeObjectURL(url);
  };

  return <main className="app-shell">
    <header className="topbar"><div className="brand"><div className="brand-mark"><Activity size={21} /></div><div><b>Pulse</b><span>OPERATIONS ANALYTICS</span></div></div><div className="topbar-right"><span className="live-dot" /> Data overview <span className="topbar-divider" /> <span className="date-stamp">October 2026</span></div></header>
    <div className="page-content">
      <section className="page-heading"><div><div className="eyebrow">SERVICE INTELLIGENCE</div><h1>Usage overview</h1><p>Monitor service traffic, reliability and infrastructure spend.</p></div><button className="button secondary" onClick={() => { setService('all'); setFrom(''); setTo(''); setSearch(''); }}><RefreshCw size={15} /> Reset filters</button></section>

      <section className="filter-bar"><div className="filter-title"><Filter size={16} /> <b>Filters</b></div><label><span>Service</span><select value={service} onChange={e => setService(e.target.value)}><option value="all">All services</option>{(data?.available.services ?? []).map(s => <option key={s} value={s}>{s}</option>)}</select></label><label><span>From</span><div className="date-input"><CalendarDays size={15} /><input type="date" value={from} min={data?.available.from} max={to || data?.available.to} onChange={e => setFrom(e.target.value)} /></div></label><label><span>To</span><div className="date-input"><CalendarDays size={15} /><input type="date" value={to} min={from || data?.available.from} max={data?.available.to} onChange={e => setTo(e.target.value)} /></div></label><div className="filter-spacer" /><button className="button export" onClick={exportCsv} disabled={!data}><Download size={15} /> Export CSV</button></section>

      {error && <div className="error-banner"><AlertTriangle size={18} /> {error} <button onClick={() => setRetry(v => v + 1)}>Retry</button></div>}
      {loading && <div className="loading-line">Refreshing dashboard…</div>}
      {data && <>
        <section className="metrics-grid">
          <MetricCard label="Total requests" value={number(data.totals.requests)} helper={`${number(data.totals.records)} records included`} icon={<Activity size={18} />} />
          <MetricCard label="Error rate" value={`${data.totals.errorRate.toFixed(2)}%`} helper={`${number(data.totals.errors)} errors / requests`} icon={<ShieldAlert size={18} />} />
          <MetricCard label="Infrastructure cost" value={money(data.totals.cost)} helper="Valid non-negative costs only" icon={<CircleDollarSign size={18} />} />
          <MetricCard label="Avg. daily p95" value={data.totals.averageDailyP95Ms === null ? '—' : `${Math.round(data.totals.averageDailyP95Ms)} ms`} helper="Mean of available daily p95 values" icon={<Clock3 size={18} />} />
        </section>

        <section className="content-grid"><div className="panel traffic-panel"><div className="panel-heading"><div><h2>Request volume</h2><p>Daily requests across selected services</p></div><span className="panel-tag"><span className="legend-dot" /> Requests</span></div><div className="chart-wrap">{data.daily.length ? <ResponsiveContainer width="100%" height="100%"><AreaChart data={data.daily} margin={{ top: 12, right: 8, left: 0, bottom: 0 }}><defs><linearGradient id="requestGradient" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#6558e8" stopOpacity={0.22} /><stop offset="95%" stopColor="#6558e8" stopOpacity={0.01} /></linearGradient></defs><CartesianGrid stroke="#edf0f6" vertical={false} /><XAxis dataKey="date" tickFormatter={dateLabel} tickLine={false} axisLine={false} tick={{ fill: '#9299aa', fontSize: 11 }} minTickGap={24} /><YAxis tickFormatter={v => `${Math.round(v / 1000)}k`} tickLine={false} axisLine={false} tick={{ fill: '#9299aa', fontSize: 11 }} width={42} /><Tooltip labelFormatter={label => dateLabel(String(label))} formatter={(value: number) => [number(value), 'Requests']} contentStyle={{ border: '1px solid #edf0f6', borderRadius: 10, boxShadow: '0 8px 24px #26324d12' }} /><Area type="monotone" dataKey="requests" stroke="#6558e8" strokeWidth={2.5} fill="url(#requestGradient)" activeDot={{ r: 5, strokeWidth: 0 }} /></AreaChart></ResponsiveContainer> : <div className="empty-state">No records match these filters.</div>}</div></div>
          <div className="panel insight-panel"><div className="panel-heading"><div><h2>Automated insights</h2><p>Signals from the supplied data</p></div><span className="insight-icon"><TrendingUp size={17} /></span></div>{data.insights.length ? <div className="insight-list">{data.insights.map(item => <article className="insight-item" key={item.service}><div className="insight-symbol"><ArrowUpRight size={17} /></div><div><b>{item.service} needs attention</b><p>{item.errorRateChange !== null && item.errorRateChange >= 1.5 ? `Error rate increased ${item.errorRateChange.toFixed(1)}× between the first and second half of the period.` : ''}{item.errorRateChange !== null && item.errorRateChange >= 1.5 && item.latencyChange !== null && item.latencyChange >= 1.5 ? ' ' : ''}{item.latencyChange !== null && item.latencyChange >= 1.5 ? `Average daily p95 increased ${item.latencyChange.toFixed(1)}×.` : ''}</p></div></article>)}</div> : <div className="success-state"><CheckCircle2 size={22} /><b>No major deterioration detected</b><span>No service crossed the 1.5× increase threshold.</span></div>}<div className="insight-footnote">Comparison uses the first 15 vs. last 15 available dates in the full selected service range.</div></div></section>

        <section className="panel table-panel"><div className="panel-heading table-heading"><div><h2>Service performance</h2><p>Reliability and cost breakdown by service</p></div><div className="table-search"><Search size={15} /><input placeholder="Search services…" value={search} onChange={e => setSearch(e.target.value)} /></div></div><div className="table-scroll"><table><thead><tr><th>SERVICE</th><th>REQUESTS</th><th>ERRORS</th><th>ERROR RATE</th><th>AVG. DAILY P95</th><th>COST</th></tr></thead><tbody>{filteredServices.map(item => <tr key={item.service}><td><div className="service-name"><span className="service-dot" />{item.service}</div></td><td>{number(item.requests)}</td><td>{number(item.errors)}</td><td><span className={`rate-pill ${item.errorRate > 1 ? 'high' : item.errorRate > 0.5 ? 'medium' : 'low'}`}>{item.errorRate.toFixed(2)}%</span></td><td>{item.averageDailyP95Ms === null ? '—' : `${Math.round(item.averageDailyP95Ms)} ms`}</td><td>{money(item.cost)}</td></tr>)}{!filteredServices.length && <tr><td colSpan={6} className="empty-cell">No services found.</td></tr>}</tbody></table></div><div className="table-footer">Showing {filteredServices.length} of {data.byService.length} services <span>Cost excludes invalid negative values</span></div></section>

        <section className="panel quality-panel"><div className="panel-heading"><div><h2>Data quality</h2><p>Validation performed before aggregation</p></div><span className="quality-count"><Database size={15} /> {data.quality.rawRecords} source rows</span></div><div className="quality-stats"><div><span>Source records</span><b>{data.quality.rawRecords}</b></div><div><span>After exact deduplication</span><b>{data.quality.uniqueRecords}</b></div><div><span>Included in metrics</span><b>{data.quality.includedRecords}</b></div><div><span>Ambiguous rows excluded</span><b>{data.quality.excludedCollisionRecords}</b></div></div><div className="quality-issues">{data.quality.issues.map((issue, index) => <div className={`quality-issue ${issue.severity}`} key={`${issue.type}-${index}`}><span>{issue.severity === 'warning' ? <AlertTriangle size={16} /> : <CheckCircle2 size={16} />}</span><p>{issue.message}</p></div>)}</div></section>
        <footer className="footer">Pulse Service Intelligence <span>•</span> Source period: {data.available.from} to {data.available.to} <span>•</span> Updated {new Date(data.generatedAt).toLocaleTimeString()}</footer>
      </>}
    </div>
  </main>;
}

