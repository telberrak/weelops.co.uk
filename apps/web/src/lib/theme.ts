export type Theme = 'dark' | 'light';

export const THEME_STORAGE_KEY = 'wheeldesk-theme';

export function getStoredTheme(): Theme {
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === 'light' || stored === 'dark') return stored;
  } catch {
    /* ignore */
  }
  return 'dark';
}

export function applyTheme(theme: Theme) {
  document.documentElement.classList.toggle('dark', theme === 'dark');
  document.documentElement.classList.toggle('light', theme === 'light');
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    /* ignore */
  }
}

export function initTheme() {
  applyTheme(getStoredTheme());
}

function hslVar(name: string): string {
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return value ? `hsl(${value})` : '';
}

/** Recharts / SVG colors derived from CSS variables (call after theme is applied). */
export function getChartTheme() {
  return {
    tick: hslVar('--chart-muted'),
    foreground: hslVar('--foreground'),
    primary: hslVar('--primary'),
    profit: hslVar('--profit'),
    loss: hslVar('--loss'),
    csp: hslVar('--chart-csp'),
    cc: hslVar('--chart-cc'),
    pie: [
      hslVar('--primary'),
      hslVar('--chart-csp'),
      hslVar('--chart-muted-strong'),
    ],
    pieWinLoss: [hslVar('--profit'), hslVar('--loss'), hslVar('--primary')],
    nodeFill: hslVar('--chart-node-fill'),
    nodeStroke: hslVar('--chart-node-stroke'),
    tooltip: {
      background: hslVar('--chart-tooltip-bg'),
      border: `1px solid ${hslVar('--chart-tooltip-border')}`,
    },
  };
}
