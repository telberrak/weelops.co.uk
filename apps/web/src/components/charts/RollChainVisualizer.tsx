import { useChartTheme } from '@/hooks/useChartTheme';

type TradeNode = { id: string; tradeType: string; premium: number; rollToTradeId?: string | null; rolledTo?: { id: string; tradeType: string; premium: number } | null };

export function RollChainVisualizer({ trades }: { trades: TradeNode[] }) {
  const chart = useChartTheme();
  const roots = trades.filter((t) => !trades.some((x) => x.rollToTradeId === t.id && x.id !== t.id));
  const chains = roots.length ? roots : trades.slice(0, 1);

  return (
    <div className="overflow-x-auto rounded-lg border border-border bg-card p-4">
      <svg viewBox="0 0 800 120" className="w-full min-w-[600px]" role="img" aria-label="Roll chain visualization">
        {chains.map((root, ci) => {
          let x = 20 + ci * 200;
          const nodes: { x: number; label: string }[] = [];
          let current: TradeNode | null | undefined = root;
          while (current) {
            nodes.push({
              x,
              label: `${current.tradeType.replace('_', ' ')} $${current.premium}`,
            });
            const next: TradeNode | null | undefined =
              trades.find((t) => t.id === current!.rollToTradeId) ?? current.rolledTo ?? undefined;
            if (next) {
              x += 140;
              current = next;
            } else break;
          }
          return (
            <g key={root.id}>
              {nodes.map((n, i) => (
                <g key={i}>
                  {i > 0 && (
                    <line
                      x1={nodes[i - 1]!.x + 100}
                      y1={50}
                      x2={n.x}
                      y2={50}
                      stroke={chart.primary}
                      strokeWidth={2}
                      markerEnd="url(#arrow)"
                    />
                  )}
                  <rect
                    x={n.x}
                    y={25}
                    width={120}
                    height={50}
                    rx={6}
                    fill={chart.nodeFill}
                    stroke={chart.nodeStroke}
                  />
                  <text x={n.x + 60} y={55} textAnchor="middle" fill={chart.foreground} fontSize={11}>
                    {n.label}
                  </text>
                </g>
              ))}
            </g>
          );
        })}
        <defs>
          <marker id="arrow" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
            <path d="M0,0 L6,3 L0,6 Z" fill={chart.primary} />
          </marker>
        </defs>
      </svg>
    </div>
  );
}
