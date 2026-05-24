import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { analyticsApi } from '@/services/api';
import { PageHeader } from '@/components/layout/AppLayout';
import { Card, CardTitle } from '@/components/ui/Card';
import { Input, Label } from '@/components/ui/Input';
import { CalendarHeatmap } from '@/components/charts/CalendarHeatmap';
import { formatCurrency } from '@/lib/utils';
import { useChartTheme } from '@/hooks/useChartTheme';

const tabs = ['Portfolio', 'Monthly Income', 'P&L Heatmap', 'Risk', 'Scorecards', 'Per-Ticker'] as const;

export default function AnalyticsPage() {
  const [tab, setTab] = useState<(typeof tabs)[number]>('Portfolio');
  const [ticker, setTicker] = useState('AAPL');
  const chart = useChartTheme();

  const portfolio = useQuery({ queryKey: ['portfolio'], queryFn: () => analyticsApi.portfolio().then((r) => r.data) });
  const monthly = useQuery({ queryKey: ['monthly'], queryFn: () => analyticsApi.monthly().then((r) => r.data) });
  const heatmap = useQuery({ queryKey: ['heatmap'], queryFn: () => analyticsApi.heatmap().then((r) => r.data) });
  const tickerData = useQuery({
    queryKey: ['ticker-analytics', ticker],
    queryFn: () => analyticsApi.ticker(ticker).then((r) => r.data),
    enabled: tab === 'Per-Ticker',
  });
  const risk = useQuery({
    queryKey: ['portfolio-risk'],
    queryFn: () => analyticsApi.risk().then((r) => r.data),
    enabled: tab === 'Risk',
  });
  const scorecards = useQuery({
    queryKey: ['scorecards'],
    queryFn: () => analyticsApi.scorecards().then((r) => r.data),
    enabled: tab === 'Scorecards',
  });

  let cumulative = 0;
  const cumulativePnl = (monthly.data ?? []).map((m: { month: string; total: number }) => {
    cumulative += m.total;
    return { month: m.month, pnl: cumulative };
  });

  return (
    <div>
      <PageHeader title="Analytics" description="Portfolio performance and income trends" />
      <div className="mb-4 flex flex-wrap gap-2">
        {tabs.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`rounded-md px-3 py-1.5 text-sm ${tab === t ? 'bg-primary/20 text-primary' : 'text-muted hover:bg-card'}`}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === 'Portfolio' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardTitle>Cumulative P&L</CardTitle>
            <div className="mt-4 h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={cumulativePnl}>
                  <XAxis dataKey="month" tick={{ fill: chart.tick, fontSize: 10 }} />
                  <YAxis tick={{ fill: chart.tick }} />
                  <Tooltip contentStyle={{ background: chart.tooltip.background, border: chart.tooltip.border }} />
                  <Line type="monotone" dataKey="pnl" stroke={chart.primary} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </Card>
          <Card>
            <CardTitle>Summary</CardTitle>
            <dl className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between"><dt className="text-muted">Total P&L</dt><dd className="font-mono text-profit">{formatCurrency(portfolio.data?.totalRealizedPnl ?? 0)}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">Win rate</dt><dd className="font-mono">{(portfolio.data?.wheelWinRate ?? 0).toFixed(1)}%</dd></div>
              <div className="flex justify-between"><dt className="text-muted">Avg return</dt><dd className="font-mono">{(portfolio.data?.avgReturn ?? 0).toFixed(1)}%</dd></div>
              <div className="flex justify-between"><dt className="text-muted">Capital at risk</dt><dd className="font-mono">{formatCurrency(portfolio.data?.capitalAtRisk ?? 0)}</dd></div>
            </dl>
            <div className="mt-6 h-40">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={[
                      { name: 'Wins', value: portfolio.data?.wheelWinRate ?? 50 },
                      { name: 'Losses', value: 100 - (portfolio.data?.wheelWinRate ?? 50) },
                    ]}
                    dataKey="value"
                    innerRadius={30}
                    outerRadius={50}
                  >
                    {chart.pieWinLoss.map((c, i) => <Cell key={i} fill={c} />)}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>
      )}

      {tab === 'Monthly Income' && (
        <Card>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={(monthly.data ?? []).slice(-24)}>
                <XAxis dataKey="month" tick={{ fill: chart.tick, fontSize: 10 }} />
                <YAxis tick={{ fill: chart.tick }} />
                <Tooltip contentStyle={{ background: chart.tooltip.background, border: chart.tooltip.border }} />
                <Bar dataKey="cspPremium" stackId="a" fill={chart.csp} />
                <Bar dataKey="ccPremium" stackId="a" fill={chart.cc} />
                <Bar dataKey="dividends" stackId="a" fill={chart.profit} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <table className="mt-4 w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-muted">
                <th className="pb-2">Month</th><th className="pb-2">CSP</th><th className="pb-2">CC</th><th className="pb-2">Total</th>
              </tr>
            </thead>
            <tbody>
              {(monthly.data ?? []).slice(-12).reverse().map((m: { month: string; cspPremium: number; ccPremium: number; total: number }) => (
                <tr key={m.month} className="border-b border-border/50">
                  <td className="py-1">{m.month}</td>
                  <td className="py-1 font-mono">{formatCurrency(m.cspPremium)}</td>
                  <td className="py-1 font-mono">{formatCurrency(m.ccPremium)}</td>
                  <td className="py-1 font-mono text-profit">{formatCurrency(m.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {tab === 'P&L Heatmap' && (
        <Card>
          <CardTitle>Daily realized P&L (last 90 days)</CardTitle>
          <div className="mt-4">
            <CalendarHeatmap data={heatmap.data ?? []} />
          </div>
        </Card>
      )}

      {tab === 'Risk' && risk.data && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardTitle>Exposure summary</CardTitle>
            <dl className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted">Capital at risk</dt>
                <dd className="font-mono">{formatCurrency(risk.data.totalCapitalAtRisk ?? 0)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">Open option legs</dt>
                <dd>{risk.data.openOptionLegs}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">Expiring ≤7 DTE</dt>
                <dd className="text-loss">{risk.data.expirationsWithin7Days}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">Expiring ≤21 DTE</dt>
                <dd>{risk.data.expirationsWithin21Days}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">Largest ticker</dt>
                <dd>
                  {risk.data.largestTicker ?? '—'} ({(risk.data.largestTickerPct ?? 0).toFixed(1)}%)
                </dd>
              </div>
            </dl>
          </Card>
          <Card>
            <CardTitle>By sector</CardTitle>
            <table className="mt-4 w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-muted">
                  <th className="pb-2">Sector</th>
                  <th className="pb-2">Capital</th>
                  <th className="pb-2">%</th>
                </tr>
              </thead>
              <tbody>
                {(risk.data.bySector ?? []).map((s: { sector: string; capital: number; pct: number }) => (
                  <tr key={s.sector} className="border-b border-border/50">
                    <td className="py-1">{s.sector}</td>
                    <td className="py-1 font-mono">{formatCurrency(s.capital)}</td>
                    <td className="py-1 font-mono">{s.pct.toFixed(1)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
          <Card className="lg:col-span-2">
            <CardTitle>By ticker</CardTitle>
            <table className="mt-4 w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-muted">
                  <th className="pb-2">Ticker</th>
                  <th className="pb-2">Wheels</th>
                  <th className="pb-2">Capital</th>
                  <th className="pb-2">%</th>
                </tr>
              </thead>
              <tbody>
                {(risk.data.byTicker ?? []).map((t: { ticker: string; wheels: number; capital: number; pct: number }) => (
                  <tr key={t.ticker} className="border-b border-border/50">
                    <td className="py-1 font-mono">{t.ticker}</td>
                    <td className="py-1">{t.wheels}</td>
                    <td className="py-1 font-mono">{formatCurrency(t.capital)}</td>
                    <td className="py-1 font-mono">{t.pct.toFixed(1)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </div>
      )}

      {tab === 'Scorecards' && (
        <Card>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-muted">
                <th className="pb-2">Ticker</th>
                <th className="pb-2">Wheels</th>
                <th className="pb-2">Premium</th>
                <th className="pb-2">Avg return</th>
                <th className="pb-2">Assign %</th>
                <th className="pb-2">Avg cycle</th>
              </tr>
            </thead>
            <tbody>
              {(scorecards.data ?? []).map((s: {
                ticker: string;
                totalWheels: number;
                totalPremiumCollected: number;
                avgAnnualizedReturn: number;
                assignmentRate: number;
                avgCycleDays: number | null;
              }) => (
                <tr key={s.ticker} className="border-b border-border/50">
                  <td className="py-1 font-mono">{s.ticker}</td>
                  <td className="py-1">{s.totalWheels}</td>
                  <td className="py-1 font-mono text-profit">{formatCurrency(s.totalPremiumCollected)}</td>
                  <td className="py-1 font-mono">{s.avgAnnualizedReturn.toFixed(1)}%</td>
                  <td className="py-1 font-mono">{s.assignmentRate.toFixed(1)}%</td>
                  <td className="py-1">{s.avgCycleDays ? `${Math.round(s.avgCycleDays)}d` : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {tab === 'Per-Ticker' && (
        <Card>
          <div className="mb-4 max-w-xs">
            <Label>Ticker</Label>
            <Input value={ticker} onChange={(e) => setTicker(e.target.value.toUpperCase())} />
          </div>
          {tickerData.data && (
            <dl className="grid gap-2 text-sm sm:grid-cols-2">
              <div className="flex justify-between"><dt className="text-muted">Wheels run</dt><dd>{tickerData.data.totalWheels}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">Total premium</dt><dd className="font-mono text-profit">{formatCurrency(tickerData.data.totalPremiumCollected)}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">Avg ann. return</dt><dd className="font-mono">{tickerData.data.avgAnnualizedReturn?.toFixed(1)}%</dd></div>
              <div className="flex justify-between"><dt className="text-muted">Assignment rate</dt><dd className="font-mono">{tickerData.data.assignmentRate?.toFixed(1)}%</dd></div>
            </dl>
          )}
        </Card>
      )}
    </div>
  );
}
