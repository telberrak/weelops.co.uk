import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { analyticsApi } from '@/services/api';
import { PageHeader } from '@/components/layout/AppLayout';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, Label } from '@/components/ui/Input';

type Candidate = {
  ticker: string;
  strike: number;
  mid: number;
  delta: number;
  dte: number;
  annualizedYield: number;
  distancePct: number;
  currentPrice: number;
};

export default function AllocatorPage() {
  const [tickers, setTickers] = useState('');

  const { data, refetch, isFetching } = useQuery({
    queryKey: ['allocator', tickers],
    queryFn: () =>
      analyticsApi
        .allocator(tickers ? { tickers } : undefined)
        .then((r) => r.data as { prefs: Record<string, number>; candidates: Candidate[] }),
    enabled: false,
  });

  return (
    <div>
      <PageHeader
        title="Capital Allocator"
        description="Rank CSP candidates using your wheel preferences"
      />
      <Card className="mb-6">
        <Label>Tickers (optional, comma-separated — defaults to your wheel tickers)</Label>
        <Input
          className="mt-1 max-w-md"
          placeholder="AAPL, MSFT, SPY"
          value={tickers}
          onChange={(e) => setTickers(e.target.value.toUpperCase())}
        />
        <Button className="mt-4" onClick={() => refetch()} disabled={isFetching}>
          {isFetching ? 'Ranking…' : 'Rank candidates'}
        </Button>
      </Card>

      {data && (
        <Card>
          <p className="mb-4 text-sm text-muted">
            Delta {data.prefs.deltaMin?.toFixed(2)}–{data.prefs.deltaMax?.toFixed(2)} · DTE{' '}
            {data.prefs.dteMin}–{data.prefs.dteMax}
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-muted">
                  <th className="pb-2">#</th>
                  <th className="pb-2">Ticker</th>
                  <th className="pb-2">Strike</th>
                  <th className="pb-2">Mid</th>
                  <th className="pb-2">Delta</th>
                  <th className="pb-2">DTE</th>
                  <th className="pb-2">Ann. yield</th>
                  <th className="pb-2">Dist %</th>
                </tr>
              </thead>
              <tbody>
                {data.candidates.map((c, i) => (
                  <tr key={`${c.ticker}-${c.strike}`} className="border-b border-border/50">
                    <td className="py-1">{i + 1}</td>
                    <td className="py-1 font-mono">{c.ticker}</td>
                    <td className="py-1 font-mono">${c.strike}</td>
                    <td className="py-1 font-mono">{c.mid.toFixed(2)}</td>
                    <td className="py-1 font-mono">{c.delta.toFixed(2)}</td>
                    <td className="py-1">{c.dte}</td>
                    <td className="py-1 font-mono text-profit">{c.annualizedYield.toFixed(1)}%</td>
                    <td className="py-1 font-mono">{c.distancePct.toFixed(1)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
