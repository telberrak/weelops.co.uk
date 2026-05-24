import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { wheelsApi, accountsApi } from '@/services/api';
import { PageHeader } from '@/components/layout/AppLayout';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input, Select, Label } from '@/components/ui/Input';
import { Skeleton } from '@/components/ui/Skeleton';
import { formatCurrency, formatDate } from '@/lib/utils';
import { toast } from 'sonner';

export default function WheelsPage() {
  const [status, setStatus] = useState('');
  const [expanded, setExpanded] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [ticker, setTicker] = useState('');
  const [accountId, setAccountId] = useState('');

  const wheels = useQuery({
    queryKey: ['wheels', status],
    queryFn: () => wheelsApi.list(status ? { status } : undefined).then((r) => r.data),
  });
  const accounts = useQuery({
    queryKey: ['accounts'],
    queryFn: () => accountsApi.list().then((r) => r.data),
  });

  const createWheel = async () => {
    try {
      await wheelsApi.create({ accountId, ticker });
      toast.success('Wheel created');
      setShowCreate(false);
      wheels.refetch();
    } catch {
      toast.error('Failed to create wheel');
    }
  };

  return (
    <div>
      <PageHeader
        title="Wheels"
        description="All wheel cycles across accounts"
        action={<Button onClick={() => setShowCreate(true)}>Start New Wheel</Button>}
      />

      <div className="mb-4 flex flex-wrap gap-4">
        <Select value={status} onChange={(e) => setStatus(e.target.value)} className="w-40">
          <option value="">All statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="COMPLETED">Completed</option>
          <option value="PAUSED">Paused</option>
        </Select>
      </div>

      {showCreate && (
        <Card className="mb-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <Label>Ticker</Label>
              <Input value={ticker} onChange={(e) => setTicker(e.target.value.toUpperCase())} placeholder="AAPL" />
            </div>
            <div>
              <Label>Account</Label>
              <Select value={accountId} onChange={(e) => setAccountId(e.target.value)}>
                <option value="">Select account</option>
                {(accounts.data ?? []).map((a: { id: string; name: string }) => (
                  <option key={a.id} value={a.id}>{a.name}</option>
                ))}
              </Select>
            </div>
            <div className="flex items-end gap-2">
              <Button onClick={createWheel}>Create</Button>
              <Button variant="ghost" onClick={() => setShowCreate(false)}>Cancel</Button>
            </div>
          </div>
        </Card>
      )}

      <Card>
        {wheels.isLoading ? (
          <Skeleton className="h-40" />
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-muted">
                <th className="pb-2" />
                <th className="pb-2">Ticker</th>
                <th className="pb-2">Status</th>
                <th className="pb-2">Phase</th>
                <th className="pb-2">Premium</th>
                <th className="pb-2">Started</th>
                <th className="pb-2">Return</th>
              </tr>
            </thead>
            <tbody>
              {(wheels.data?.data ?? []).map((w: Record<string, unknown>) => (
                <React.Fragment key={w.id as string}>
                  <tr
                    key={w.id as string}
                    className="border-b border-border/50 cursor-pointer hover:bg-border/20"
                    onClick={() => setExpanded(expanded === w.id ? null : (w.id as string))}
                  >
                    <td className="py-2 text-muted">{expanded === w.id ? '▼' : '▶'}</td>
                    <td className="py-2">
                      <Link to={`/wheels/${w.id}`} className="font-medium hover:text-primary" onClick={(e) => e.stopPropagation()}>
                        {(w.underlying as { ticker: string })?.ticker}
                      </Link>
                    </td>
                    <td className="py-2"><Badge variant={w.status as string}>{w.status as string}</Badge></td>
                    <td className="py-2"><Badge variant={w.currentPhase as string}>{w.currentPhase as string}</Badge></td>
                    <td className="py-2 font-mono text-profit">{formatCurrency(w.totalPremiumCollected as number)}</td>
                    <td className="py-2">{formatDate(w.startDate as string)}</td>
                    <td className="py-2 font-mono">{(w.annualizedReturn as number)?.toFixed(1)}%</td>
                  </tr>
                  {expanded === w.id && (
                    <tr key={`${w.id}-trades`}>
                      <td colSpan={7} className="bg-background/50 p-4">
                        <table className="w-full text-xs">
                          <thead>
                            <tr className="text-muted">
                              <th className="text-left pb-1">Type</th>
                              <th className="text-left pb-1">Premium</th>
                              <th className="text-left pb-1">Strike</th>
                              <th className="text-left pb-1">Opened</th>
                            </tr>
                          </thead>
                          <tbody>
                            {((w.trades as Record<string, unknown>[]) ?? []).map((t) => (
                              <tr key={t.id as string}>
                                <td className="py-1">{t.tradeType as string}</td>
                                <td className="py-1 font-mono">${t.premium as number}</td>
                                <td className="py-1 font-mono">{t.strike ? `$${t.strike}` : '—'}</td>
                                <td className="py-1">{formatDate(t.openDate as string)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}
