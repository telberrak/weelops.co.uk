import { Moon, Sun } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/store/authStore';
import type { Theme } from '@/lib/theme';

export function ThemeToggle({ className }: { className?: string }) {
  const { theme, setTheme } = useAuthStore();

  return (
    <div
      role="group"
      aria-label="Theme"
      className={cn('inline-flex rounded-md border border-border p-0.5', className)}
    >
      {(['light', 'dark'] as Theme[]).map((value) => {
        const active = theme === value;
        const Icon = value === 'light' ? Sun : Moon;
        return (
          <button
            key={value}
            type="button"
            onClick={() => setTheme(value)}
            className={cn(
              'inline-flex items-center gap-1.5 rounded px-2.5 py-1.5 text-xs font-medium capitalize transition-colors',
              active ? 'bg-primary/15 text-primary' : 'text-muted hover:text-foreground'
            )}
            aria-pressed={active}
          >
            <Icon className="h-3.5 w-3.5" />
            {value}
          </button>
        );
      })}
    </div>
  );
}
