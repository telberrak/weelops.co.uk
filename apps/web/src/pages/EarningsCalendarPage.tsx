import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { underlyingsApi } from '@/services/api';
import { PageHeader } from '@/components/layout/AppLayout';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { formatDate } from '@/lib/utils';

type EarningsRow = {
  ticker: string;
  companyName: string | null;
  earningsDate: string;
  sector: string | null;
  daysUntil: number | null;
};

export default function EarningsCalendarPage() {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ['earnings-calendar'],
    queryFn: () => underlyingsApi.calendar().then((r) => r.data as EarningsRow[]),
  });

  return (
    <div>
      <PageHeader
        title="Earnings Calendar"
        description="Upcoming earnings for tickers in your wheels"
        action={
          <Button
            variant="outline"
            onClick={async () => {
              try {
                const { data: result } = await underlyingsApi.refreshEarnings();
                toast.success(`Updated ${result.updated} ticker(s)`);
                qc.invalidateQueries({ queryKey: ['earnings-calendar'] });
              } catch (err: unknown) {
                const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
                toast.error(msg ?? 'Auto-fetch failed');
              }
            }}
          >
            Auto-fetch earnings
          </Button>
        }
      />
      <Card>
        {isLoading ? (
          <Skeleton className="h-40" />
        ) : !data?.length ? (
          <p className="text-sm text-muted">No earnings dates set. Add dates on wheel detail pages.</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-muted">
                <th className="pb-2">Ticker</th>
                <th className="pb-2">Company</th>
                <th className="pb-2">Earnings</th>
                <th className="pb-2">Days</th>
                <th className="pb-2">Sector</th>
              </tr>
            </thead>
            <tbody>
              {data.map((row) => (
                <tr key={row.ticker} className="border-b border-border/50">
                  <td className="py-2 font-mono">{row.ticker}</td>
                  <td className="py-2">{row.companyName ?? '—'}</td>
                  <td className="py-2">{formatDate(row.earningsDate)}</td>
                  <td className="py-2">{row.daysUntil ?? '—'}</td>
                  <td className="py-2 text-muted">{row.sector ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}
