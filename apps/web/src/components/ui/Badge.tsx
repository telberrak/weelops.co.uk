import { cn } from '@/lib/utils';

const variants: Record<string, string> = {
  ACTIVE: 'bg-profit/20 text-profit',
  COMPLETED: 'bg-primary/20 text-primary',
  PAUSED: 'bg-muted/20 text-muted',
  CSP: 'bg-blue-500/20 text-blue-400',
  HOLDING: 'bg-amber-500/20 text-amber-400',
  CC: 'bg-purple-500/20 text-purple-400',
  green: 'bg-profit/20 text-profit',
  yellow: 'bg-amber-500/20 text-amber-400',
  red: 'bg-loss/20 text-loss',
};

export function Badge({
  children,
  variant = 'ACTIVE',
  className,
}: {
  children: React.ReactNode;
  variant?: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex rounded-full px-2 py-0.5 text-xs font-medium',
        variants[variant] ?? variants.ACTIVE,
        className
      )}
    >
      {children}
    </span>
  );
}
