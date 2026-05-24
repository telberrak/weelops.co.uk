import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { playbooksApi } from '@/services/api';
import { PageHeader } from '@/components/layout/AppLayout';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, Label } from '@/components/ui/Input';

type Playbook = {
  id: string;
  name: string;
  rules: {
    tickers?: string[];
    deltaMin?: number;
    deltaMax?: number;
    dteMin?: number;
    dteMax?: number;
    minAnnualizedYield?: number;
    mode?: 'CSP' | 'CC';
  };
};

const emptyForm = {
  name: '',
  tickers: '',
  deltaMin: 0.2,
  deltaMax: 0.35,
  dteMin: 30,
  dteMax: 45,
  minAnnualizedYield: 12,
  mode: 'CSP' as const,
};

export default function PlaybooksPage() {
  const qc = useQueryClient();
  const [form, setForm] = useState(emptyForm);

  const { data, isLoading } = useQuery({
    queryKey: ['playbooks'],
    queryFn: () => playbooksApi.list().then((r) => r.data as Playbook[]),
  });

  const create = useMutation({
    mutationFn: () =>
      playbooksApi.create({
        name: form.name,
        rules: {
          tickers: form.tickers
            ? form.tickers.split(',').map((t) => t.trim().toUpperCase()).filter(Boolean)
            : undefined,
          deltaMin: form.deltaMin,
          deltaMax: form.deltaMax,
          dteMin: form.dteMin,
          dteMax: form.dteMax,
          minAnnualizedYield: form.minAnnualizedYield,
          mode: form.mode,
        },
      }),
    onSuccess: () => {
      toast.success('Playbook saved');
      setForm(emptyForm);
      qc.invalidateQueries({ queryKey: ['playbooks'] });
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
      toast.error(msg ?? 'Failed to save playbook');
    },
  });

  const remove = useMutation({
    mutationFn: (id: string) => playbooksApi.delete(id),
    onSuccess: () => {
      toast.success('Playbook deleted');
      qc.invalidateQueries({ queryKey: ['playbooks'] });
    },
  });

  return (
    <div>
      <PageHeader
        title="Playbooks"
        description="Saved screener presets for CSP and CC workflows (Pro)"
      />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <h3 className="font-medium">New playbook</h3>
          <div className="mt-4 space-y-3">
            <div>
              <Label>Name</Label>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div>
              <Label>Watchlist tickers (comma-separated)</Label>
              <Input
                placeholder="AAPL, MSFT, SPY"
                value={form.tickers}
                onChange={(e) => setForm({ ...form, tickers: e.target.value.toUpperCase() })}
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label>Delta min</Label>
                <Input
                  type="number"
                  step="0.05"
                  value={form.deltaMin}
                  onChange={(e) => setForm({ ...form, deltaMin: Number(e.target.value) })}
                />
              </div>
              <div>
                <Label>Delta max</Label>
                <Input
                  type="number"
                  step="0.05"
                  value={form.deltaMax}
                  onChange={(e) => setForm({ ...form, deltaMax: Number(e.target.value) })}
                />
              </div>
              <div>
                <Label>DTE min</Label>
                <Input
                  type="number"
                  value={form.dteMin}
                  onChange={(e) => setForm({ ...form, dteMin: Number(e.target.value) })}
                />
              </div>
              <div>
                <Label>DTE max</Label>
                <Input
                  type="number"
                  value={form.dteMax}
                  onChange={(e) => setForm({ ...form, dteMax: Number(e.target.value) })}
                />
              </div>
            </div>
            <div>
              <Label>Min annualized yield %</Label>
              <Input
                type="number"
                value={form.minAnnualizedYield}
                onChange={(e) => setForm({ ...form, minAnnualizedYield: Number(e.target.value) })}
              />
            </div>
            <Button onClick={() => create.mutate()} disabled={!form.name || create.isPending}>
              Save playbook
            </Button>
          </div>
        </Card>

        <Card>
          <h3 className="font-medium">Your playbooks</h3>
          {isLoading ? (
            <p className="mt-4 text-sm text-muted">Loading…</p>
          ) : !data?.length ? (
            <p className="mt-4 text-sm text-muted">No playbooks yet.</p>
          ) : (
            <ul className="mt-4 space-y-3">
              {data.map((p) => (
                <li key={p.id} className="rounded-md border border-border p-3 text-sm">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-medium">{p.name}</p>
                      <p className="mt-1 text-xs text-muted">
                        {p.rules.mode ?? 'CSP'} · Δ {p.rules.deltaMin}–{p.rules.deltaMax} · DTE{' '}
                        {p.rules.dteMin}–{p.rules.dteMax}
                        {p.rules.tickers?.length ? ` · ${p.rules.tickers.join(', ')}` : ''}
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      onClick={() => remove.mutate(p.id)}
                      disabled={remove.isPending}
                    >
                      Delete
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
