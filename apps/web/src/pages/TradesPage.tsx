import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { tradesApi, accountsApi, wheelsApi } from '@/services/api';
import { PageHeader } from '@/components/layout/AppLayout';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, Label, Select } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { Skeleton } from '@/components/ui/Skeleton';
import { VirtualTable } from '@/components/ui/VirtualTable';
import { formatCurrency, formatDate } from '@/lib/utils';

type TradeRow = {
  id: string;
  ticker: string;
  tradeType: string;
  premium: number;
  strike: number | null;
  contracts: number;
  openDate: string;
  closeDate: string | null;
  closeReason: string | null;
  notes: string | null;
  wheel?: { id: string; underlying?: { ticker: string } };
};

export default function TradesPage() {
  const qc = useQueryClient();
  const [ticker, setTicker] = useState('');
  const [status, setStatus] = useState('');
  const [accountId, setAccountId] = useState('');
  const [wheelId, setWheelId] = useState('');
  const [editing, setEditing] = useState<TradeRow | null>(null);
  const [editForm, setEditForm] = useState({
    premium: '',
    contracts: '',
    notes: '',
    closeDate: '',
    closeReason: '',
  });

  const params: Record<string, string> = { pageSize: '100' };
  if (ticker) params.ticker = ticker;
  if (status) params.status = status;
  if (accountId) params.accountId = accountId;
  if (wheelId) params.wheelId = wheelId;

  const trades = useQuery({
    queryKey: ['trades', params],
    queryFn: () => tradesApi.list(params).then((r) => r.data),
  });

  const accounts = useQuery({
    queryKey: ['accounts'],
    queryFn: () => accountsApi.list().then((r) => r.data),
  });

  const wheels = useQuery({
    queryKey: ['wheels-list-trades'],
    queryFn: () => wheelsApi.list({ pageSize: '100' }).then((r) => r.data),
  });

  const remove = useMutation({
    mutationFn: (id: string) => tradesApi.delete(id),
    onSuccess: () => {
      toast.success('Trade deleted');
      qc.invalidateQueries({ queryKey: ['trades'] });
      qc.invalidateQueries({ queryKey: ['wheels'] });
      qc.invalidateQueries({ queryKey: ['dashboard-wheels'] });
    },
    onError: () => toast.error('Delete failed'),
  });

  const saveEdit = async () => {
    if (!editing) return;
    try {
      await tradesApi.update(editing.id, {
        premium: Number(editForm.premium),
        contracts: Number(editForm.contracts),
        notes: editForm.notes || undefined,
        closeDate: editForm.closeDate || null,
        closeReason: editForm.closeReason || null,
      });
      toast.success('Trade updated');
      setEditing(null);
      qc.invalidateQueries({ queryKey: ['trades'] });
      qc.invalidateQueries({ queryKey: ['wheels'] });
    } catch {
      toast.error('Update failed');
    }
  };

  const openEdit = (row: TradeRow) => {
    setEditing(row);
    setEditForm({
      premium: String(row.premium),
      contracts: String(row.contracts),
      notes: row.notes ?? '',
      closeDate: row.closeDate ? row.closeDate.slice(0, 10) : '',
      closeReason: row.closeReason ?? '',
    });
  };

  const rows = (trades.data?.data ?? []) as TradeRow[];

  return (
    <div>
      <PageHeader
        title="Trade ledger"
        description="All trades across wheels and accounts"
        action={
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={async () => {
                try {
                  const { data } = await tradesApi.exportCsv();
                  const url = URL.createObjectURL(data);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = 'wheeldesk-trades.csv';
                  a.click();
                  URL.revokeObjectURL(url);
                } catch {
                  toast.error('Export requires Pro subscription');
                }
              }}
            >
              Export CSV
            </Button>
            <Link to="/trades/new">
              <Button>New trade</Button>
            </Link>
          </div>
        }
      />

      <Card className="mb-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <Label>Ticker</Label>
            <Input value={ticker} onChange={(e) => setTicker(e.target.value.toUpperCase())} placeholder="AAPL" />
          </div>
          <div>
            <Label>Status</Label>
            <Select value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">All</option>
              <option value="open">Open</option>
              <option value="closed">Closed</option>
            </Select>
          </div>
          <div>
            <Label>Account</Label>
            <Select value={accountId} onChange={(e) => setAccountId(e.target.value)}>
              <option value="">All accounts</option>
              {(accounts.data ?? []).map((a: { id: string; name: string }) => (
                <option key={a.id} value={a.id}>{a.name}</option>
              ))}
            </Select>
          </div>
          <div>
            <Label>Wheel</Label>
            <Select value={wheelId} onChange={(e) => setWheelId(e.target.value)}>
              <option value="">All wheels</option>
              {(wheels.data?.data ?? []).map((w: { id: string; underlying: { ticker: string } }) => (
                <option key={w.id} value={w.id}>{w.underlying.ticker}</option>
              ))}
            </Select>
          </div>
          <div className="flex items-end">
            <Button variant="outline" onClick={() => trades.refetch()} disabled={trades.isFetching}>
              Refresh
            </Button>
          </div>
        </div>
      </Card>

      <Card>
        {trades.isLoading ? (
          <Skeleton className="h-48" />
        ) : (
          <VirtualTable
            data={rows}
            getRowKey={(r) => r.id}
            maxHeight={520}
            emptyMessage="No trades match your filters."
            columns={[
              { key: 'date', header: 'Opened', className: 'w-[11%]', cell: (r) => formatDate(r.openDate) },
              { key: 'ticker', header: 'Ticker', className: 'w-[9%] font-medium', cell: (r) => r.ticker },
              {
                key: 'wheel',
                header: 'Wheel',
                className: 'w-[9%]',
                cell: (r) =>
                  r.wheel?.id ? (
                    <Link to={`/wheels/${r.wheel.id}`} className="text-primary hover:underline">
                      {r.wheel.underlying?.ticker ?? r.ticker}
                    </Link>
                  ) : (
                    '—'
                  ),
              },
              { key: 'type', header: 'Type', className: 'w-[12%]', cell: (r) => r.tradeType.replace(/_/g, ' ') },
              {
                key: 'strike',
                header: 'Strike',
                className: 'w-[8%] font-mono',
                cell: (r) => (r.strike != null ? `$${r.strike}` : '—'),
              },
              {
                key: 'premium',
                header: 'Premium',
                className: 'w-[9%] font-mono',
                cell: (r) => formatCurrency(r.premium),
              },
              { key: 'qty', header: 'Qty', className: 'w-[6%]', cell: (r) => r.contracts },
              {
                key: 'status',
                header: 'Leg',
                className: 'w-[10%]',
                cell: (r) =>
                  r.closeDate ? (
                    <Badge variant="PAUSED">{r.closeReason ?? 'Closed'}</Badge>
                  ) : (
                    <Badge variant="green">Open</Badge>
                  ),
              },
              {
                key: 'actions',
                header: '',
                className: 'w-[16%] text-right',
                cell: (r) => (
                  <div className="flex justify-end gap-1">
                    <Button variant="ghost" onClick={() => openEdit(r)}>Edit</Button>
                    <Button
                      variant="ghost"
                      className="text-loss"
                      onClick={() => {
                        if (window.confirm('Delete this trade?')) remove.mutate(r.id);
                      }}
                    >
                      Delete
                    </Button>
                  </div>
                ),
              },
            ]}
          />
        )}
        {trades.data?.meta && (
          <p className="mt-3 text-xs text-muted">
            Showing {rows.length} of {trades.data.meta.total} trades
          </p>
        )}
      </Card>

      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <Card className="w-full max-w-md">
            <h3 className="font-medium">
              Edit trade — {editing.ticker} {editing.tradeType.replace(/_/g, ' ')}
            </h3>
            <div className="mt-4 space-y-3">
              <div>
                <Label>Premium / share</Label>
                <Input value={editForm.premium} onChange={(e) => setEditForm({ ...editForm, premium: e.target.value })} />
              </div>
              <div>
                <Label>Contracts</Label>
                <Input value={editForm.contracts} onChange={(e) => setEditForm({ ...editForm, contracts: e.target.value })} />
              </div>
              <div>
                <Label>Close date (optional)</Label>
                <Input type="date" value={editForm.closeDate} onChange={(e) => setEditForm({ ...editForm, closeDate: e.target.value })} />
              </div>
              <div>
                <Label>Close reason</Label>
                <Select value={editForm.closeReason} onChange={(e) => setEditForm({ ...editForm, closeReason: e.target.value })}>
                  <option value="">— Open —</option>
                  <option value="EXPIRED">Expired</option>
                  <option value="ASSIGNED">Assigned</option>
                  <option value="CALLED_AWAY">Called away</option>
                  <option value="BOUGHT_TO_CLOSE">Bought to close</option>
                  <option value="ROLLED">Rolled</option>
                </Select>
              </div>
              <div>
                <Label>Notes</Label>
                <Input value={editForm.notes} onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })} />
              </div>
              <div className="flex gap-2 pt-2">
                <Button onClick={saveEdit}>Save</Button>
                <Button variant="ghost" onClick={() => setEditing(null)}>Cancel</Button>
              </div>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
