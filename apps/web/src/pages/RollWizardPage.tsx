import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { toolsApi, tradesApi } from '@/services/api';
import { PageHeader } from '@/components/layout/AppLayout';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, Label, Select } from '@/components/ui/Input';

export default function RollWizardPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [tradeId, setTradeId] = useState('');
  const [closeDate, setCloseDate] = useState(new Date().toISOString().slice(0, 10));
  const [closePremium, setClosePremium] = useState('');
  const [newStrike, setNewStrike] = useState('');
  const [newExpiry, setNewExpiry] = useState('');
  const [newPremium, setNewPremium] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const openTrades = useQuery({
    queryKey: ['open-trades-roll'],
    queryFn: () =>
      tradesApi
        .list({ pageSize: '100', status: 'open' })
        .then(
          (r) =>
            r.data.data as Array<{
              id: string;
              ticker: string;
              tradeType: string;
              strike: number;
              premium: number;
            }>
        ),
  });

  const selected = openTrades.data?.find((t) => t.id === tradeId);

  const netCredit =
    selected && newPremium && closePremium
      ? (Number(newPremium) - Number(closePremium)) * 100
      : null;

  const executeRoll = async () => {
    if (!tradeId || !newStrike || !newExpiry || !newPremium) {
      toast.error('Fill in all required fields');
      return;
    }
    setSubmitting(true);
    try {
      await toolsApi.roll({
        closeTradeId: tradeId,
        closeDate: new Date(closeDate),
        closePremium: closePremium ? Number(closePremium) : undefined,
        newStrike: Number(newStrike),
        newExpiry: new Date(newExpiry),
        newPremium: Number(newPremium),
        notes: notes || undefined,
      });
      toast.success('Roll executed');
      qc.invalidateQueries({ queryKey: ['trades'] });
      qc.invalidateQueries({ queryKey: ['wheels'] });
      qc.invalidateQueries({ queryKey: ['open-positions'] });
      navigate('/trades');
    } catch {
      toast.error('Roll failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Roll Wizard"
        description="Close the current leg and open a new one in a single step"
      />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <h3 className="font-medium">Current leg</h3>
          <div className="mt-4 space-y-3">
            <div>
              <Label>Open position</Label>
              <Select value={tradeId} onChange={(e) => setTradeId(e.target.value)} className="mt-1">
                <option value="">Select trade</option>
                {(openTrades.data ?? []).map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.ticker} {t.tradeType.replace(/_/g, ' ')} ${t.strike}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label>Close date</Label>
              <Input type="date" value={closeDate} onChange={(e) => setCloseDate(e.target.value)} />
            </div>
            <div>
              <Label>Close premium (per share, optional)</Label>
              <Input
                type="number"
                step="0.01"
                placeholder={selected ? String(selected.premium) : ''}
                value={closePremium}
                onChange={(e) => setClosePremium(e.target.value)}
              />
            </div>
          </div>
        </Card>

        <Card>
          <h3 className="font-medium">New leg</h3>
          <div className="mt-4 space-y-3">
            <div>
              <Label>New strike</Label>
              <Input type="number" step="0.5" value={newStrike} onChange={(e) => setNewStrike(e.target.value)} />
            </div>
            <div>
              <Label>New expiry</Label>
              <Input type="date" value={newExpiry} onChange={(e) => setNewExpiry(e.target.value)} />
            </div>
            <div>
              <Label>New premium (credit per share)</Label>
              <Input type="number" step="0.01" value={newPremium} onChange={(e) => setNewPremium(e.target.value)} />
            </div>
            <div>
              <Label>Notes</Label>
              <Input value={notes} onChange={(e) => setNotes(e.target.value)} />
            </div>
            {netCredit != null && (
              <p className="text-sm text-muted">
                Est. net credit (1 contract):{' '}
                <span className={`font-mono ${netCredit >= 0 ? 'text-profit' : 'text-loss'}`}>
                  ${netCredit.toFixed(2)}
                </span>
              </p>
            )}
          </div>
        </Card>
      </div>

      <Button className="mt-6" onClick={executeRoll} disabled={submitting || !tradeId}>
        {submitting ? 'Rolling…' : 'Execute roll'}
      </Button>
    </div>
  );
}
