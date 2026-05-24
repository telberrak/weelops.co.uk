import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  CircleDot,
  LineChart,
  Search,
  Wrench,
  Bell,
  Calendar,
  BookOpen,
  TrendingUp,
  Layers,
  Settings,
  LogOut,
  Sun,
  Moon,
  PlusCircle,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/store/authStore';
import { authApi } from '@/services/api';
import { Card } from '../ui/Card';
import { ApiHealthBanner } from './ApiHealthBanner';
import { BrokerStatusBanner } from './BrokerStatusBanner';
import { ThemeToggle } from '../ThemeToggle';

const nav = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/wheels', label: 'Wheels', icon: CircleDot },
  { to: '/trades', label: 'Trades', icon: PlusCircle },
  { to: '/positions', label: 'Positions', icon: Layers },
  { to: '/analytics', label: 'Analytics', icon: LineChart },
  { to: '/screener', label: 'Screener', icon: Search },
  { to: '/playbooks', label: 'Playbooks', icon: BookOpen },
  { to: '/allocator', label: 'Allocator', icon: TrendingUp },
  { to: '/earnings', label: 'Earnings', icon: Calendar },
  { to: '/tools/roll-wizard', label: 'Roll Wizard', icon: Wrench },
  { to: '/tools/roll-analyzer', label: 'Roll Analyzer', icon: Wrench },
  { to: '/alerts', label: 'Alerts', icon: Bell },
  { to: '/settings', label: 'Settings', icon: Settings },
];

const mobileNav = [
  { to: '/dashboard', label: 'Home', icon: LayoutDashboard },
  { to: '/wheels', label: 'Wheels', icon: CircleDot },
  { to: '/trades', label: 'Trades', icon: PlusCircle },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export function AppLayout() {
  const navigate = useNavigate();
  const { user, toggleTheme, theme } = useAuthStore();

  const logout = async () => {
    await authApi.logout();
    navigate('/login');
  };

  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <header className="flex items-center justify-between border-b border-border bg-card px-4 py-3 md:hidden">
        <h1 className="font-mono text-lg font-bold text-primary">WheelDesk</h1>
        <ThemeToggle />
      </header>
      <aside className="hidden w-56 flex-shrink-0 flex-col border-r border-border bg-card md:flex">
        <div className="border-b border-border p-4">
          <h1 className="font-mono text-lg font-bold text-primary">WheelDesk</h1>
          <p className="text-xs text-muted">{user?.email}</p>
        </div>
        <nav className="flex-1 space-y-1 p-2">
          {nav.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-2 rounded-md px-3 py-2 text-sm transition-colors',
                  isActive ? 'bg-primary/10 text-primary' : 'text-muted hover:bg-border/50 hover:text-foreground'
                )
              }
            >
              <Icon className="h-4 w-4" />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="space-y-1 border-t border-border p-2">
          <button
            type="button"
            onClick={toggleTheme}
            className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm text-muted hover:bg-border/50"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            {theme === 'dark' ? 'Light mode' : 'Dark mode'}
          </button>
          <button
            type="button"
            onClick={logout}
            className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm text-muted hover:bg-border/50"
          >
            <LogOut className="h-4 w-4" />
            Log out
          </button>
        </div>
      </aside>
      <main className="flex-1 overflow-auto p-4 pb-24 md:p-6 md:pb-6">
        <ApiHealthBanner />
        <BrokerStatusBanner />
        <Outlet />
      </main>
      <nav className="fixed bottom-0 left-0 right-0 z-40 flex border-t border-border bg-card md:hidden">
        {mobileNav.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              cn(
                'flex flex-1 flex-col items-center gap-0.5 py-2 text-[10px]',
                isActive ? 'text-primary' : 'text-muted'
              )
            }
          >
            <Icon className="h-5 w-5" />
            {label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

export function PageHeader({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div>
        <h2 className="text-2xl font-semibold">{title}</h2>
        {description && <p className="mt-1 text-sm text-muted">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function EmptyState({ title, description, action }: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <Card className="flex flex-col items-center justify-center py-12 text-center">
      <h3 className="text-lg font-medium">{title}</h3>
      <p className="mt-2 max-w-sm text-sm text-muted">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </Card>
  );
}
