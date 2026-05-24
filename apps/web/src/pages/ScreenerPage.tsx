import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { marketApi } from '@/services/api';
import { PageHeader } from '@/components/layout/AppLayout';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, Label } from '@/components/ui/Input';

type ScreenerMode = 'csp' | 'cc';

export default function ScreenerPage() {
  const [mode, setMode] = useState<ScreenerMode>('csp');
  const [ticker, setTicker] = useState('AAPL');
  const [deltaMin, setDeltaMin] = useState(0.1);
  const [deltaMax, setDeltaMax] = useState(0.4);
  const [dteMin, setDteMin] = useState(7);
  const [dteMax, setDteMax] = useState(60);
  const [minYield, setMinYield] = useState(0);

  const cspQuery = useQuery({
    queryKey: ['screener', ticker, deltaMin, deltaMax, dteMin, dteMax, minYield],
    queryFn: () =>
      marketApi.screener({
        ticker,
        deltaMin,
        deltaMax,
        dteMin,
        dteMax,
        minAnnualizedYield: minYield,
      }).then((r) => r.data),
    enabled: false,
  });

  const ccQuery = useQuery({
    queryKey: ['cc-screener', deltaMin, deltaMax, dteMin, dteMax, minYield],
    queryFn: () =>
      marketApi.ccScreener({
        deltaMin,
        deltaMax,
        dteMin,
        dteMax,
        minYieldOnBasis: minYield,
        ...(ticker ? { ticker } : {}),
      }).then((r) => r.data),
    enabled: false,
  });

  const run = () => {
    if (mode === 'csp') cspQuery.refetch();
    else ccQuery.refetch();
  };

  const isFetching = mode === 'csp' ? cspQuery.isFetching : ccQuery.isFetching;

  return (
    <div>
      <PageHeader
        title="Options Screener"
        description={mode === 'csp' ? 'Cash-secured puts' : 'Covered calls vs cost basis'}
      />
      <div className="mb-4 flex gap-2">
        <Button variant={mode === 'csp' ? 'default' : 'outline'} onClick={() => setMode('csp')}>
          CSP
        </Button>
        <Button variant={mode === 'cc' ? 'default' : 'outline'} onClick={() => setMode('cc')}>
          Covered calls (Pro)
        </Button>
      </div>
      <Card className="mb-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <Label>Ticker{mode === 'cc' ? ' (optional)' : ''}</Label>
            <Input value={ticker} onChange={(e) => setTicker(e.target.value.toUpperCase())} />
          </div>
          <div>
            <Label>Delta range: {deltaMin.toFixed(2)} – {deltaMax.toFixed(2)}</Label>
            <input type="range" min={0.1} max={0.4} step={0.05} value={deltaMin} onChange={(e) => setDeltaMin(Number(e.target.value))} className="w-full" />
            <input type="range" min={0.1} max={0.4} step={0.05} value={deltaMax} onChange={(e) => setDeltaMax(Number(e.target.value))} className="w-full" />
          </div>
          <div>
            <Label>DTE range: {dteMin} – {dteMax}</Label>
            <input type="range" min={7} max={60} value={dteMin} onChange={(e) => setDteMin(Number(e.target.value))} className="w-full" />
            <input type="range" min={7} max={60} value={dteMax} onChange={(e) => setDteMax(Number(e.target.value))} className="w-full" />
          </div>
          <div>
            <Label>{mode === 'csp' ? 'Min annualized yield %' : 'Min yield on basis %'}</Label>
            <Input type="number" value={minYield} onChange={(e) => setMinYield(Number(e.target.value))} />
          </div>
        </div>
        <Button className="mt-4" onClick={run} disabled={isFetching}>
          {isFetching ? 'Scanning…' : 'Run screener'}
        </Button>
      </Card>

      {mode === 'csp' && cspQuery.data && (
        <Card>
          <p className="mb-4 text-sm text-muted">
            {cspQuery.data.ticker} @ <span className="font-mono">${cspQuery.data.currentPrice?.toFixed(2)}</span>
            {cspQuery.data.ivRank != null && (
              <span className="ml-3">
                · IV rank <span className="font-mono">{Number(cspQuery.data.ivRank).toFixed(0)}</span>
              </span>
            )}
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-muted">
                  <th className="pb-2">Strike</th><th className="pb-2">Mid</th><th className="pb-2">Delta</th>
                  <th className="pb-2">DTE</th><th className="pb-2">Ann. Yield</th><th className="pb-2">Dist %</th>
                </tr>
              </thead>
              <tbody>
                {(cspQuery.data.puts ?? []).map((p: Record<string, number>, i: number) => (
                  <tr key={i} className="border-b border-border/50">
                    <td className="py-1 font-mono">${p.strike}</td>
                    <td className="py-1 font-mono">{p.mid?.toFixed(2)}</td>
                    <td className="py-1 font-mono">{p.delta?.toFixed(2)}</td>
                    <td className="py-1">{p.dte}</td>
                    <td className="py-1 font-mono text-profit">{p.annualizedYield?.toFixed(1)}%</td>
                    <td className="py-1 font-mono">{p.distancePct?.toFixed(1)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {mode === 'cc' && ccQuery.data && (
        <div className="space-y-6">
          {(ccQuery.data.results ?? []).map((wheel: {
            wheelId: string;
            ticker: string;
            costBasis: number;
            currentPrice: number;
            calls: Array<Record<string, number>>;
          }) => (
            <Card key={wheel.wheelId}>
              <p className="mb-2 text-sm">
                <span className="font-mono font-medium">{wheel.ticker}</span>
                {' '}· basis ${wheel.costBasis.toFixed(2)} · spot ${wheel.currentPrice.toFixed(2)}
              </p>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border text-left text-muted">
                      <th className="pb-2">Strike</th><th className="pb-2">Mid</th><th className="pb-2">Delta</th>
                      <th className="pb-2">DTE</th><th className="pb-2">Yield on basis</th><th className="pb-2">OTM %</th>
                    </tr>
                  </thead>
                  <tbody>
                    {wheel.calls.map((c, i) => (
                      <tr key={i} className="border-b border-border/50">
                        <td className="py-1 font-mono">${c.strike}</td>
                        <td className="py-1 font-mono">{c.mid?.toFixed(2)}</td>
                        <td className="py-1 font-mono">{c.delta?.toFixed(2)}</td>
                        <td className="py-1">{c.dte}</td>
                        <td className="py-1 font-mono text-profit">{c.yieldOnBasis?.toFixed(1)}%</td>
                        <td className="py-1 font-mono">{c.otmPct?.toFixed(1)}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
