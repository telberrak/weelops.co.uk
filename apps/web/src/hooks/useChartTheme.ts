import { useMemo } from 'react';
import { useAuthStore } from '@/store/authStore';
import { getChartTheme } from '@/lib/theme';

export function useChartTheme() {
  const theme = useAuthStore((s) => s.theme);
  return useMemo(() => getChartTheme(), [theme]);
}
