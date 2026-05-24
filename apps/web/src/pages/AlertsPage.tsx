import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { alertsApi } from '@/services/api';
import { PageHeader } from '@/components/layout/AppLayout';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, Label, Select } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { formatDate } from '@/lib/utils';

type AlertRow = {
  id: string;
  ticker: string;
  alertType: string;
  threshold: number;
  isActive: boolean;
  triggeredAt: string | null;
};

export default function AlertsPage() {
  const qc = useQueryClient();
  const [ticker, setTicker] = useState('');
  const [alertType, setAlertType] = useState('DTE_THRESHOLD');
  const [threshold, setThreshold] = useState('7');

  const { data: alerts } = useQuery({
    queryKey: ['alerts'],
    queryFn: () => alertsApi.list().then((r) => r.data as AlertRow[]),
  });

  const create = useMutation({
    mutationFn: () => alertsApi.create({ ticker, alertType, threshold: Number(threshold) }),
    onSuccess: () => {
      toast.success('Alert created');
      qc.invalidateQueries({ queryKey: ['alerts'] });
    },
  });

  const toggle = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      alertsApi.update(id, { isActive }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['alerts'] }),
  });

  const evaluate = useMutation({
    mutationFn: () => alertsApi.evaluate(),
    onSuccess: (res) => {
      const { evaluated, triggered } = res.data as {
        evaluated: number;
        triggered: { ticker: string; alertType: string; message: string }[];
      };
      qc.invalidateQueries({ queryKey: ['alerts'] });
      if (triggered.length) {
        toast.warning(`${triggered.length} alert(s) triggered`);
      } else {
        toast.success(`Evaluated ${evaluated} alert(s) — none triggered`);
      }
    },
    onError: () => toast.error('Evaluation failed'),
  });

  const reset = useMutation({
    mutationFn: (id: string) => alertsApi.reset(id),
    onSuccess: () => {
      toast.success('Alert reset');
      qc.invalidateQueries({ queryKey: ['alerts'] });
    },
    onError: () => toast.error('Reset failed'),
  });

  const active = (alerts ?? []).filter((a) => a.isActive && !a.triggeredAt);
  const triggered = (alerts ?? []).filter((a) => a.triggeredAt);

  return (
    <div>
      <PageHeader
        title="Alerts"
        description="Price, DTE, and earnings notifications"
        action={
          <Button variant="outline" onClick={() => evaluate.mutate()} disabled={evaluate.isPending}>
            {evaluate.isPending ? 'Evaluating…' : 'Evaluate now'}
          </Button>
        }
      />
      <Card className="mb-6">
        <h3 className="font-medium">Create alert</h3>
        <div className="mt-4 grid gap-4 sm:grid-cols-4">
          <div>
            <Label>Ticker</Label>
            <Input value={ticker} onChange={(e) => setTicker(e.target.value.toUpperCase())} />
          </div>
          <div>
            <Label>Type</Label>
            <Select value={alertType} onChange={(e) => setAlertType(e.target.value)}>
              <option value="PRICE_ABOVE">Price above</option>
              <option value="PRICE_BELOW">Price below</option>
              <option value="DTE_THRESHOLD">DTE threshold</option>
              <option value="EARNINGS_WARNING">Earnings warning</option>
            </Select>
          </div>
          <div>
            <Label>Threshold</Label>
            <Input type="number" value={threshold} onChange={(e) => setThreshold(e.target.value)} />
          </div>
          <div className="flex items-end">
            <Button onClick={() => create.mutate()} disabled={!ticker}>Add</Button>
          </div>
        </div>
      </Card>

      {triggered.length > 0 && (
        <Card className="mb-6 border-red-500/30">
          <h3 className="font-medium text-red-400">Triggered</h3>
          <table className="mt-4 w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-muted">
                <th className="pb-2">Ticker</th>
                <th className="pb-2">Type</th>
                <th className="pb-2">Threshold</th>
                <th className="pb-2">Triggered</th>
                <th className="pb-2" />
              </tr>
            </thead>
            <tbody>
              {triggered.map((a) => (
                <tr key={a.id} className="border-b border-border/50">
                  <td className="py-2 font-medium">{a.ticker}</td>
                  <td className="py-2">{a.alertType.replace(/_/g, ' ')}</td>
                  <td className="py-2 font-mono">{a.threshold}</td>
                  <td className="py-2 text-muted">{formatDate(a.triggeredAt)}</td>
                  <td className="py-2 text-right">
                    <Button variant="ghost" onClick={() => reset.mutate(a.id)} disabled={reset.isPending}>
                      Reset
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      <Card>
        <h3 className="mb-4 font-medium">Active ({active.length})</h3>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left text-muted">
              <th className="pb-2">Ticker</th>
              <th className="pb-2">Type</th>
              <th className="pb-2">Threshold</th>
              <th className="pb-2">Status</th>
              <th className="pb-2" />
            </tr>
          </thead>
          <tbody>
            {active.map((a) => (
              <tr key={a.id} className="border-b border-border/50">
                <td className="py-2 font-medium">{a.ticker}</td>
                <td className="py-2">{a.alertType.replace(/_/g, ' ')}</td>
                <td className="py-2 font-mono">{a.threshold}</td>
                <td className="py-2">
                  <Badge variant="green">Active</Badge>
                </td>
                <td className="py-2 text-right">
                  <Button variant="ghost" onClick={() => toggle.mutate({ id: a.id, isActive: false })}>
                    Disable
                  </Button>
                </td>
              </tr>
            ))}
            {!active.length && (
              <tr>
                <td colSpan={5} className="py-4 text-center text-muted">No active alerts</td>
              </tr>
            )}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
