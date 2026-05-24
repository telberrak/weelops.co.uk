import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { toolsApi, tradesApi } from '@/services/api';
import { PageHeader } from '@/components/layout/AppLayout';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, Label, Select } from '@/components/ui/Input';

export default function RollAnalyzerPage() {
  const [tradeId, setTradeId] = useState('');
  const [scenarios, setScenarios] = useState([
    { label: 'A', newStrike: '', newExpiry: '', estimatedCredit: '' },
    { label: 'B', newStrike: '', newExpiry: '', estimatedCredit: '' },
    { label: 'C', newStrike: '', newExpiry: '', estimatedCredit: '' },
  ]);
  const [result, setResult] = useState<Record<string, unknown> | null>(null);

  const openTrades = useQuery({
    queryKey: ['open-trades'],
    queryFn: () => tradesApi.list({ pageSize: '100' }).then((r) =>
      r.data.data.filter((t: { closeDate: string | null }) => !t.closeDate)
    ),
  });

  const analyze = async () => {
    const { data } = await toolsApi.rollAnalyzer({
      tradeId,
      scenarios: scenarios
        .filter((s) => s.newStrike && s.newExpiry && s.estimatedCredit)
        .map((s) => ({
          label: s.label,
          newStrike: Number(s.newStrike),
          newExpiry: new Date(s.newExpiry),
          estimatedCredit: Number(s.estimatedCredit),
        })),
    });
    setResult(data);
  };

  return (
    <div>
      <PageHeader title="Roll Analyzer" description="Compare roll scenarios side-by-side" />
      <Card className="mb-6">
        <Label>Open position</Label>
        <Select value={tradeId} onChange={(e) => setTradeId(e.target.value)} className="mt-1">
          <option value="">Select trade</option>
          {(openTrades.data ?? []).map((t: { id: string; ticker: string; tradeType: string; strike: number }) => (
            <option key={t.id} value={t.id}>
              {t.ticker} {t.tradeType} ${t.strike}
            </option>
          ))}
        </Select>
      </Card>

      <div className="mb-6 grid gap-4 md:grid-cols-3">
        {scenarios.map((s, i) => (
          <Card key={s.label}>
            <h3 className="font-medium">Scenario {s.label}</h3>
            <div className="mt-2 space-y-2">
              <Input placeholder="Strike" type="number" value={s.newStrike} onChange={(e) => {
                const next = [...scenarios];
                next[i] = { ...s, newStrike: e.target.value };
                setScenarios(next);
              }} />
              <Input placeholder="Expiry" type="date" value={s.newExpiry} onChange={(e) => {
                const next = [...scenarios];
                next[i] = { ...s, newExpiry: e.target.value };
                setScenarios(next);
              }} />
              <Input placeholder="Credit / share" type="number" value={s.estimatedCredit} onChange={(e) => {
                const next = [...scenarios];
                next[i] = { ...s, estimatedCredit: e.target.value };
                setScenarios(next);
              }} />
            </div>
          </Card>
        ))}
      </div>

      <Button onClick={analyze} disabled={!tradeId}>Analyze rolls</Button>

      {result && (
        <Card className="mt-6">
          <table className="mt-4 w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-muted">
                <th className="pb-2">Scenario</th>
                <th className="pb-2">Add. credit</th>
                <th className="pb-2">New BE</th>
                <th className="pb-2">DTE</th>
                <th className="pb-2">Ann. yield</th>
                <th className="pb-2">Improvement</th>
              </tr>
            </thead>
            <tbody>
              {((result.scenarios as Record<string, unknown>[]) ?? []).map((s) => (
                <tr key={s.label as string} className="border-b border-border/50">
                  <td className="py-2">{s.label as string}</td>
                  <td className="py-2 font-mono text-profit">${(s.additionalCredit as number)?.toFixed(0)}</td>
                  <td className="py-2 font-mono">${(s.newBreakEven as number)?.toFixed(2)}</td>
                  <td className="py-2">{s.newDte as number}</td>
                  <td className="py-2 font-mono">{(s.newAnnualizedYield as number)?.toFixed(1)}%</td>
                  <td className="py-2 font-mono text-profit">+{(s.netImprovement as number)?.toFixed(1)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}
