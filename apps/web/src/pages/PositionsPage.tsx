import { useQuery } from '@tanstack/react-query';
import { tradesApi } from '@/services/api';
import { PageHeader } from '@/components/layout/AppLayout';
import { Card } from '@/components/ui/Card';
import { Skeleton } from '@/components/ui/Skeleton';
import { formatCurrency } from '@/lib/utils';

type Position = {
  id: string;
  ticker: string;
  tradeType: string;
  strike: number;
  expiry: string | null;
  dte: number | null;
  contracts: number;
  premium: number;
  mark: number;
  currentPrice: number;
  unrealizedPl: number;
};

export default function PositionsPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['open-positions'],
    queryFn: () => tradesApi.openPositions().then((r) => r.data),
  });

  const positions = (data?.data ?? []) as Position[];

  return (
    <div>
      <PageHeader title="Open Positions" description="Live option legs across your portfolio" />
      <Card>
        {isLoading ? (
          <Skeleton className="h-40" />
        ) : positions.length === 0 ? (
          <p className="text-sm text-muted">No open option positions.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-muted">
                  <th className="pb-2">Ticker</th>
                  <th className="pb-2">Type</th>
                  <th className="pb-2">Strike</th>
                  <th className="pb-2">DTE</th>
                  <th className="pb-2">Premium</th>
                  <th className="pb-2">Mark</th>
                  <th className="pb-2">Unrealized P/L</th>
                </tr>
              </thead>
              <tbody>
                {positions.map((p) => (
                  <tr key={p.id} className="border-b border-border/50">
                    <td className="py-2 font-mono">{p.ticker}</td>
                    <td className="py-2">{p.tradeType.replace(/_/g, ' ')}</td>
                    <td className="py-2 font-mono">${p.strike?.toFixed(2)}</td>
                    <td className="py-2">{p.dte ?? '—'}</td>
                    <td className="py-2 font-mono">{formatCurrency(p.premium)}</td>
                    <td className="py-2 font-mono">{formatCurrency(p.mark)}</td>
                    <td className={`py-2 font-mono ${p.unrealizedPl >= 0 ? 'text-profit' : 'text-loss'}`}>
                      {formatCurrency(p.unrealizedPl)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
