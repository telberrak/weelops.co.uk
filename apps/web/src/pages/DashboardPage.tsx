import { lazy, Suspense } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { analyticsApi, wheelsApi } from '@/services/api';
import { PageHeader } from '@/components/layout/AppLayout';
import { Card, CardTitle, CardValue } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Skeleton } from '@/components/ui/Skeleton';
import { VirtualTable } from '@/components/ui/VirtualTable';
import { formatCurrency, formatPercent, cn } from '@/lib/utils';
import { useAuthStore } from '@/store/authStore';

const DashboardCharts = lazy(() => import('./DashboardCharts'));

type DashboardWheel = {
  id: string;
  ticker: string;
  phase: string;
  strike: number;
  dte: number | null;
  premiumCollected: number;
  currentPrice: number;
  distanceToStrike: number;
};

export default function DashboardPage() {
  const settings = useAuthStore((s) => s.user?.settings) as { monthlyIncomeTarget?: number } | undefined;

  const portfolio = useQuery({ queryKey: ['portfolio'], queryFn: () => analyticsApi.portfolio().then((r) => r.data) });
  const monthly = useQuery({ queryKey: ['monthly'], queryFn: () => analyticsApi.monthly().then((r) => r.data) });
  const wheels = useQuery({ queryKey: ['dashboard-wheels'], queryFn: () => wheelsApi.dashboard().then((r) => r.data) });
  const expirations = useQuery({ queryKey: ['expirations'], queryFn: () => analyticsApi.expirations().then((r) => r.data) });
  const capital = useQuery({ queryKey: ['capital'], queryFn: () => analyticsApi.capital().then((r) => r.data) });

  const p = portfolio.data;
  const chartData = (monthly.data ?? []).slice(-12);
  const wheelRows = (wheels.data ?? []) as DashboardWheel[];

  return (
    <div>
      <PageHeader title="Dashboard" description="Wheel strategy overview" />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {portfolio.isLoading ? (
          Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24" />)
        ) : (
          <>
            <Card>
              <CardTitle>Total Realized P&L</CardTitle>
              <CardValue className={p?.totalRealizedPnl >= 0 ? 'text-profit' : 'text-loss'}>
                {formatCurrency(p?.totalRealizedPnl ?? 0)}
              </CardValue>
            </Card>
            <Card>
              <CardTitle>Monthly Premium</CardTitle>
              <CardValue className="text-profit">{formatCurrency(p?.monthlyPremiumIncome ?? 0)}</CardValue>
            </Card>
            <Card>
              <CardTitle>Active Wheels</CardTitle>
              <CardValue>{p?.activeWheelsCount ?? 0}</CardValue>
            </Card>
            <Card>
              <CardTitle>Win Rate</CardTitle>
              <CardValue>{(p?.wheelWinRate ?? 0).toFixed(1)}%</CardValue>
            </Card>
          </>
        )}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardTitle>Active Wheels</CardTitle>
          <div className="mt-4">
            {wheels.isLoading ? (
              <Skeleton className="h-32" />
            ) : wheelRows.length === 0 ? (
              <p className="py-4 text-sm text-muted">
                No active wheels. <Link to="/wheels" className="text-primary">Start one</Link>
              </p>
            ) : (
              <VirtualTable
                data={wheelRows}
                getRowKey={(w) => w.id}
                maxHeight={360}
                columns={[
                  {
                    key: 'ticker',
                    header: 'Ticker',
                    className: 'w-[14%]',
                    cell: (w) => (
                      <Link to={`/wheels/${w.id}`} className="font-medium hover:text-primary">
                        {w.ticker}
                      </Link>
                    ),
                  },
                  {
                    key: 'phase',
                    header: 'Phase',
                    className: 'w-[12%]',
                    cell: (w) => <Badge variant={w.phase}>{w.phase}</Badge>,
                  },
                  {
                    key: 'strike',
                    header: 'Strike',
                    className: 'w-[12%] font-mono',
                    cell: (w) => `$${w.strike || '—'}`,
                  },
                  {
                    key: 'dte',
                    header: 'DTE',
                    className: 'w-[10%]',
                    cell: (w) => (w.dte != null ? String(w.dte) : '—'),
                  },
                  {
                    key: 'premium',
                    header: 'Premium',
                    className: 'w-[14%] font-mono text-profit',
                    cell: (w) => formatCurrency(w.premiumCollected),
                  },
                  {
                    key: 'price',
                    header: 'Price',
                    className: 'w-[12%] font-mono',
                    cell: (w) => `$${w.currentPrice?.toFixed(2) ?? '—'}`,
                  },
                  {
                    key: 'dist',
                    header: 'Dist.',
                    className: 'w-[12%] font-mono',
                    cell: (w) => (
                      <span className={cn(w.distanceToStrike >= 0 ? 'text-profit' : 'text-loss')}>
                        {w.distanceToStrike != null ? formatPercent(w.distanceToStrike) : '—'}
                      </span>
                    ),
                  },
                ]}
              />
            )}
          </div>
        </Card>

        <Card>
          <CardTitle>Upcoming Expirations</CardTitle>
          <ul className="mt-4 space-y-2">
            {(expirations.data ?? []).slice(0, 8).map((e: { id: string; ticker: string; dte: number; urgency: string }) => (
              <li key={e.id} className="flex items-center justify-between text-sm">
                <span className="font-medium">{e.ticker}</span>
                <Badge variant={e.urgency}>{e.dte} DTE</Badge>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <Suspense fallback={<div className="mt-6 grid gap-6 lg:grid-cols-2"><Skeleton className="h-64" /><Skeleton className="h-64" /></div>}>
        <DashboardCharts
          chartData={chartData}
          monthlyIncomeTarget={settings?.monthlyIncomeTarget}
          capital={capital.data}
        />
      </Suspense>
    </div>
  );
}
