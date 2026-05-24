import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { accountsApi, wheelsApi, tradesApi } from '@/services/api';
import { PageHeader } from '@/components/layout/AppLayout';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, Label, Select } from '@/components/ui/Input';
import { formatDate } from '@/lib/utils';

const tradeTypes = [
  'SELL_PUT', 'BUY_PUT', 'SELL_CALL', 'BUY_CALL', 'BUY_STOCK', 'SELL_STOCK', 'DIVIDEND',
];

export default function TradeEntryPage() {
  const [form, setForm] = useState({
    accountId: '',
    wheelId: '',
    tradeType: 'SELL_PUT',
    ticker: '',
    strike: '',
    expiry: '',
    premium: '',
    contracts: '1',
    openDate: new Date().toISOString().slice(0, 10),
    notes: '',
    rollFromTradeId: '',
  });

  const accounts = useQuery({ queryKey: ['accounts'], queryFn: () => accountsApi.list().then((r) => r.data) });
  const wheels = useQuery({
    queryKey: ['wheels-list', form.accountId],
    queryFn: () => wheelsApi.list({ status: 'ACTIVE', accountId: form.accountId }).then((r) => r.data),
    enabled: !!form.accountId,
  });

  const openTrades = useQuery({
    queryKey: ['open-trades-roll', form.wheelId],
    queryFn: () =>
      tradesApi
        .list({ wheelId: form.wheelId, pageSize: '100' })
        .then((r) =>
          r.data.data.filter(
            (t: { closeDate: string | null; tradeType: string }) =>
              !t.closeDate &&
              ['SELL_PUT', 'BUY_PUT', 'SELL_CALL', 'BUY_CALL'].includes(t.tradeType)
          )
        ),
    enabled: !!form.wheelId,
  });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await tradesApi.create({
        ...form,
        contracts: Number(form.contracts),
        premium: Number(form.premium),
        strike: form.strike ? Number(form.strike) : null,
        expiry: form.expiry || null,
        openDate: new Date(form.openDate),
        rollFromTradeId: form.rollFromTradeId || null,
      });
      toast.success(form.rollFromTradeId ? 'Roll recorded' : 'Trade recorded');
      setForm((f) => ({ ...f, rollFromTradeId: '', premium: '', notes: '' }));
    } catch {
      toast.error('Failed to save trade');
    }
  };

  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const onRollSelect = (tradeId: string) => {
    if (!tradeId) {
      setForm((f) => ({ ...f, rollFromTradeId: '' }));
      return;
    }
    const t = (openTrades.data ?? []).find((x: { id: string }) => x.id === tradeId) as
      | { tradeType: string; ticker: string; strike: number | null; expiry: string | null }
      | undefined;
    if (t) {
      setForm((f) => ({
        ...f,
        rollFromTradeId: tradeId,
        tradeType: t.tradeType.includes('PUT') ? 'SELL_PUT' : 'SELL_CALL',
        ticker: t.ticker,
        strike: t.strike != null ? String(t.strike) : f.strike,
        expiry: t.expiry ? new Date(t.expiry).toISOString().slice(0, 10) : f.expiry,
      }));
    }
  };

  return (
    <div>
      <PageHeader
        title="New Trade"
        description="Manual trade entry"
        action={<Link to="/trades/import"><Button variant="outline">Import CSV</Button></Link>}
      />
      <Card>
        <form onSubmit={submit} className="grid max-w-2xl gap-4 sm:grid-cols-2">
          <div>
            <Label>Account</Label>
            <Select value={form.accountId} onChange={(e) => set('accountId', e.target.value)} required>
              <option value="">Select</option>
              {(accounts.data ?? []).map((a: { id: string; name: string }) => (
                <option key={a.id} value={a.id}>{a.name}</option>
              ))}
            </Select>
          </div>
          <div>
            <Label>Wheel</Label>
            <Select value={form.wheelId} onChange={(e) => set('wheelId', e.target.value)} required>
              <option value="">Select</option>
              {(wheels.data?.data ?? []).map((w: { id: string; underlying: { ticker: string } }) => (
                <option key={w.id} value={w.id}>{w.underlying.ticker}</option>
              ))}
            </Select>
          </div>
          <div className="sm:col-span-2">
            <Label>Mark as roll of (optional)</Label>
            <Select
              value={form.rollFromTradeId}
              onChange={(e) => onRollSelect(e.target.value)}
            >
              <option value="">— Not a roll —</option>
              {(openTrades.data ?? []).map(
                (t: {
                  id: string;
                  tradeType: string;
                  ticker: string;
                  strike: number | null;
                  expiry: string | null;
                  openDate: string;
                }) => (
                  <option key={t.id} value={t.id}>
                    {t.tradeType} {t.ticker} ${t.strike ?? '—'} exp {formatDate(t.expiry)} (opened {formatDate(t.openDate)})
                  </option>
                )
              )}
            </Select>
            {form.rollFromTradeId && (
              <p className="mt-1 text-xs text-muted">
                Closing the prior leg as ROLLED when this trade is saved.
              </p>
            )}
          </div>
          <div>
            <Label>Trade type</Label>
            <Select value={form.tradeType} onChange={(e) => set('tradeType', e.target.value)}>
              {tradeTypes.map((t) => <option key={t} value={t}>{t.replace(/_/g, ' ')}</option>)}
            </Select>
          </div>
          <div>
            <Label>Ticker</Label>
            <Input value={form.ticker} onChange={(e) => set('ticker', e.target.value.toUpperCase())} required />
          </div>
          <div>
            <Label>Strike</Label>
            <Input type="number" step="0.01" value={form.strike} onChange={(e) => set('strike', e.target.value)} />
          </div>
          <div>
            <Label>Expiry</Label>
            <Input type="date" value={form.expiry} onChange={(e) => set('expiry', e.target.value)} />
          </div>
          <div>
            <Label>Premium / share</Label>
            <Input type="number" step="0.01" value={form.premium} onChange={(e) => set('premium', e.target.value)} required />
          </div>
          <div>
            <Label>Contracts</Label>
            <Input type="number" value={form.contracts} onChange={(e) => set('contracts', e.target.value)} required />
          </div>
          <div>
            <Label>Open date</Label>
            <Input type="date" value={form.openDate} onChange={(e) => set('openDate', e.target.value)} required />
          </div>
          <div className="sm:col-span-2">
            <Label>Notes</Label>
            <Input value={form.notes} onChange={(e) => set('notes', e.target.value)} />
          </div>
          <div className="sm:col-span-2">
            <Button type="submit">{form.rollFromTradeId ? 'Save roll' : 'Save trade'}</Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
