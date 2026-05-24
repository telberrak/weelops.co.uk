import { useQuery } from '@tanstack/react-query';
import { AlertCircle } from 'lucide-react';
import axios from 'axios';

/** Shown when the WheelDesk API is unreachable */
export function ApiHealthBanner() {
  const { isError, isLoading } = useQuery({
    queryKey: ['api-health'],
    queryFn: async () => {
      const base = import.meta.env.VITE_API_URL ?? '/api/v1';
      const healthUrl = base.startsWith('http')
        ? `${base.replace(/\/api\/v1\/?$/, '')}/health`
        : '/health';
      const { data } = await axios.get(healthUrl, { withCredentials: true, timeout: 5000 });
      return data;
    },
    retry: 1,
    refetchInterval: 30_000,
  });

  if (isLoading || !isError) return null;

  return (
    <div
      role="alert"
      className="mb-4 flex items-center gap-3 rounded-lg border border-loss/40 bg-loss/10 px-4 py-3 text-sm"
    >
      <AlertCircle className="h-4 w-4 shrink-0 text-loss" aria-hidden />
      <div>
        <p className="font-medium text-loss">API server offline</p>
        <p className="mt-1 text-muted">
          Start the API with <code className="rounded bg-background px-1">cd apps/api && npm run dev</code>,
          then open <strong>http://localhost:5173</strong>.
        </p>
      </div>
    </div>
  );
}
