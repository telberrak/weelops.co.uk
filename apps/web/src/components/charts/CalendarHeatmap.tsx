import { cn } from '@/lib/utils';

export function CalendarHeatmap({ data }: { data: { date: string; pnl: number }[] }) {
  const max = Math.max(...data.map((d) => Math.abs(d.pnl)), 1);

  return (
    <div className="flex flex-wrap gap-1" role="img" aria-label="Daily P&L heatmap">
      {data.slice(-90).map((d) => {
        const intensity = Math.abs(d.pnl) / max;
        return (
          <div
            key={d.date}
            title={`${d.date}: $${d.pnl.toFixed(0)}`}
            className={cn(
              'h-3 w-3 rounded-sm',
              d.pnl >= 0 ? 'bg-profit' : 'bg-loss'
            )}
            style={{ opacity: 0.2 + intensity * 0.8 }}
          />
        );
      })}
    </div>
  );
}
