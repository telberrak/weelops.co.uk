import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  ReferenceLine,
} from 'recharts';
import { useChartTheme } from '@/hooks/useChartTheme';

interface DashboardChartsProps {
  chartData: { month: string; total: number }[];
  monthlyIncomeTarget?: number;
  capital: { cspCash?: number; sharesHeld?: number; idleCash?: number } | undefined;
}

export default function DashboardCharts({ chartData, monthlyIncomeTarget, capital }: DashboardChartsProps) {
  const chart = useChartTheme();

  return (
    <div className="mt-6 grid gap-6 lg:grid-cols-2">
      <div className="rounded-lg border border-border bg-card p-4">
        <h3 className="text-sm font-medium text-muted">Monthly Income (12 mo)</h3>
        <div className="mt-4 h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <XAxis dataKey="month" tick={{ fill: chart.tick, fontSize: 11 }} />
              <YAxis tick={{ fill: chart.tick, fontSize: 11 }} />
              <Tooltip contentStyle={{ background: chart.tooltip.background, border: chart.tooltip.border }} />
              {monthlyIncomeTarget && (
                <ReferenceLine y={monthlyIncomeTarget} stroke={chart.primary} strokeDasharray="4 4" />
              )}
              <Bar dataKey="total" fill={chart.primary} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="rounded-lg border border-border bg-card p-4">
        <h3 className="text-sm font-medium text-muted">Capital Utilization</h3>
        <div className="mt-4 h-64">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={[
                  { name: 'CSP Cash', value: capital?.cspCash ?? 0 },
                  { name: 'Shares Held', value: capital?.sharesHeld ?? 0 },
                  { name: 'Idle', value: capital?.idleCash ?? 0 },
                ]}
                innerRadius={60}
                outerRadius={90}
                dataKey="value"
                label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
              >
                {chart.pie.map((c, i) => (
                  <Cell key={i} fill={c} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
