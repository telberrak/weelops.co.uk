import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { AlertTriangle, X } from 'lucide-react';
import { useState } from 'react';
import { marketApi } from '@/services/api';
import { useAuthStore } from '@/store/authStore';

export function BrokerStatusBanner() {
  const [dismissed, setDismissed] = useState(false);
  const user = useAuthStore((s) => s.user);
  const settings = user?.settings as { marketDataBroker?: string } | undefined;
  const broker = settings?.marketDataBroker ?? 'IBKR';

  const { data, isLoading, isError } = useQuery({
    queryKey: ['broker-status-banner', broker],
    queryFn: () => marketApi.brokerStatus(broker).then((r) => r.data),
    enabled: broker === 'IBKR' && !dismissed,
    refetchInterval: 60_000,
    retry: 1,
  });

  if (dismissed || broker !== 'IBKR' || isLoading) return null;
  if (data?.connected && data?.authenticated) return null;

  const message =
    data?.message ??
    (isError
      ? 'Cannot reach market data API. Ensure the API server is running on port 3001.'
      : 'IBKR Client Portal is not connected. Start IB Gateway, log in, then open Settings.');

  return (
    <div
      role="alert"
      className="mb-4 flex items-start gap-3 rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm"
    >
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" aria-hidden />
      <div className="flex-1">
        <p className="font-medium text-amber-200">Market data unavailable</p>
        <p className="mt-1 text-muted">{message}</p>
        <p className="mt-2 text-xs text-muted">
          Open the app at{' '}
          <strong className="text-foreground">http://localhost:5173</strong> (not port 3001).
          Dashboard quotes and the screener need IB Gateway on{' '}
          <code className="rounded bg-background px-1">https://localhost:5000</code>.
        </p>
        <Link to="/settings" className="mt-2 inline-block text-primary hover:underline">
          Check broker settings →
        </Link>
      </div>
      <button
        type="button"
        onClick={() => setDismissed(true)}
        className="rounded p-1 text-muted hover:bg-background hover:text-foreground"
        aria-label="Dismiss"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
