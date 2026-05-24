import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
} from 'recharts';
import { wheelsApi, underlyingsApi, marketApi } from '@/services/api';
import { PageHeader } from '@/components/layout/AppLayout';
import { Card, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Skeleton } from '@/components/ui/Skeleton';
import { Button } from '@/components/ui/Button';
import { Input, Label } from '@/components/ui/Input';
import { RollChainVisualizer } from '@/components/charts/RollChainVisualizer';
import { formatCurrency, formatDate } from '@/lib/utils';
import { useChartTheme } from '@/hooks/useChartTheme';

const tabs = ['Trade Log', 'P&L Breakdown', 'Roll Chain', 'Break-even'] as const;

export default function WheelDetailPage() {
  const { id } = useParams<{ id: string }>();
  const qc = useQueryClient();
  const [tab, setTab] = useState<(typeof tabs)[number]>('Trade Log');
  const [earningsDate, setEarningsDate] = useState('');
  const chart = useChartTheme();

  const { data: wheel, isLoading } = useQuery({
    queryKey: ['wheel', id],
    queryFn: () => wheelsApi.get(id!).then((r) => r.data),
    enabled: !!id,
  });

  const ticker = wheel?.underlying?.ticker as string | undefined;
  const ivRank = useQuery({
    queryKey: ['iv-rank', ticker],
    queryFn: () => marketApi.ivRank(ticker!).then((r) => r.data),
    enabled: !!ticker,
  });

  if (isLoading) return <Skeleton className="h-96" />;
  if (!wheel) return <p>Wheel not found</p>;

  const currentEarnings = wheel.underlying?.earningsDate
    ? new Date(wheel.underlying.earningsDate).toISOString().slice(0, 10)
    : '';
  const earningsInput = earningsDate || currentEarnings;

  const saveEarnings = async () => {
    if (!ticker) return;
    try {
      await underlyingsApi.update(ticker, {
        earningsDate: earningsInput || null,
      });
      toast.success('Earnings date saved');
      qc.invalidateQueries({ queryKey: ['wheel', id] });
    } catch {
      toast.error('Failed to save earnings date');
    }
  };

  const pnlBreakdown = [
    { name: 'Put Premium', value: (wheel.trades ?? []).filter((t: { tradeType: string }) => t.tradeType === 'SELL_PUT').reduce((s: number, t: { premium: number; contracts: number }) => s + t.premium * t.contracts * 100, 0) },
    { name: 'Call Premium', value: (wheel.trades ?? []).filter((t: { tradeType: string }) => t.tradeType === 'SELL_CALL').reduce((s: number, t: { premium: number; contracts: number }) => s + t.premium * t.contracts * 100, 0) },
    { name: 'Dividends', value: (wheel.trades ?? []).filter((t: { tradeType: string }) => t.tradeType === 'DIVIDEND').reduce((s: number, t: { premium: number }) => s + t.premium, 0) },
  ];

  let runningBasis = wheel.effectiveCostBasis ?? 0;
  const basisOverTime = [...(wheel.trades ?? [])]
    .sort((a: { openDate: string }, b: { openDate: string }) => new Date(a.openDate).getTime() - new Date(b.openDate).getTime())
    .map((t: { openDate: string; premium: number; tradeType: string }) => {
      if (t.tradeType.startsWith('SELL')) runningBasis -= t.premium;
      return { date: formatDate(t.openDate), basis: runningBasis };
    });

  return (
    <div className="flex flex-col gap-6 lg:flex-row">
      <aside className="w-full lg:w-64">
        <Card>
          <h2 className="text-xl font-bold">{wheel.underlying?.ticker}</h2>
          <p className="text-sm text-muted">{wheel.underlying?.companyName}</p>
          <div className="mt-3 flex gap-2">
            <Badge variant={wheel.status}>{wheel.status}</Badge>
            <Badge variant={wheel.currentPhase}>{wheel.currentPhase}</Badge>
          </div>
          <dl className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between"><dt className="text-muted">Started</dt><dd>{formatDate(wheel.startDate)}</dd></div>
            <div className="flex justify-between"><dt className="text-muted">Days active</dt><dd className="font-mono">{wheel.daysActive}</dd></div>
            <div className="flex justify-between"><dt className="text-muted">Cost basis</dt><dd className="font-mono">{formatCurrency(wheel.effectiveCostBasis)}</dd></div>
            <div className="flex justify-between"><dt className="text-muted">Premium</dt><dd className="font-mono text-profit">{formatCurrency(wheel.totalPremiumCollected)}</dd></div>
            <div className="flex justify-between"><dt className="text-muted">Ann. return</dt><dd className="font-mono">{wheel.annualizedReturn?.toFixed(1)}%</dd></div>
            {ivRank.data?.ivRank != null && (
              <div className="flex justify-between">
                <dt className="text-muted">IV rank</dt>
                <dd className="font-mono">{Number(ivRank.data.ivRank).toFixed(0)}</dd>
              </div>
            )}
          </dl>
          <div className="mt-4 border-t border-border pt-4">
            <Label htmlFor="earnings">Next earnings</Label>
            <Input
              id="earnings"
              type="date"
              value={earningsInput}
              onChange={(e) => setEarningsDate(e.target.value)}
              className="mt-1"
            />
            <Button variant="outline" className="mt-2" onClick={saveEarnings}>
              Save earnings
            </Button>
          </div>
        </Card>
      </aside>

      <div className="flex-1">
        <PageHeader title={`${wheel.underlying?.ticker} Wheel`} />
        <div className="mb-4 flex gap-2 border-b border-border">
          {tabs.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`px-3 py-2 text-sm ${tab === t ? 'border-b-2 border-primary text-primary' : 'text-muted'}`}
            >
              {t}
            </button>
          ))}
        </div>

        {tab === 'Trade Log' && (
          <Card>
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-muted">
                  <th className="pb-2">Type</th><th className="pb-2">Premium</th><th className="pb-2">Strike</th><th className="pb-2">Expiry</th><th className="pb-2">Opened</th><th className="pb-2">Status</th>
                </tr>
              </thead>
              <tbody>
                {(wheel.trades ?? []).map((t: Record<string, unknown>) => (
                  <tr key={t.id as string} className="border-b border-border/50">
                    <td className="py-2">{t.tradeType as string}</td>
                    <td className="py-2 font-mono">${t.premium as number}</td>
                    <td className="py-2 font-mono">{t.strike ? `$${t.strike}` : '—'}</td>
                    <td className="py-2">{formatDate(t.expiry as string)}</td>
                    <td className="py-2">{formatDate(t.openDate as string)}</td>
                    <td className="py-2">{t.closeReason as string ?? (t.closeDate ? 'Closed' : 'Open')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        )}

        {tab === 'P&L Breakdown' && (
          <Card>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={pnlBreakdown}>
                  <XAxis dataKey="name" tick={{ fill: chart.tick }} />
                  <YAxis tick={{ fill: chart.tick }} />
                  <Tooltip contentStyle={{ background: chart.tooltip.background, border: chart.tooltip.border }} />
                  <Bar dataKey="value" fill={chart.primary} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        )}

        {tab === 'Roll Chain' && <RollChainVisualizer trades={wheel.trades ?? []} />}

        {tab === 'Break-even' && (
          <Card>
            <CardTitle>Effective cost basis over time</CardTitle>
            <div className="mt-4 h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={basisOverTime}>
                  <XAxis dataKey="date" tick={{ fill: chart.tick, fontSize: 10 }} />
                  <YAxis tick={{ fill: chart.tick }} />
                  <Tooltip contentStyle={{ background: chart.tooltip.background, border: chart.tooltip.border }} />
                  <Line type="monotone" dataKey="basis" stroke={chart.primary} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}
