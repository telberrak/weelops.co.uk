import { create } from 'zustand';
import { applyTheme, getStoredTheme, type Theme } from '@/lib/theme';

interface User {
  id: string;
  email: string;
  name?: string | null;
  settings?: Record<string, unknown>;
  subscriptionTier?: string;
  subscriptionStatus?: string;
  totpEnabled?: boolean;
  subscription?: {
    tier: string;
    limits: { maxWheels: number; maxAccounts: number };
  };
}

interface AuthState {
  user: User | null;
  setUser: (user: User | null) => void;
  theme: Theme;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  setUser: (user) => set({ user }),
  theme: getStoredTheme(),
  setTheme: (theme) => {
    applyTheme(theme);
    set({ theme });
  },
  toggleTheme: () =>
    set((s) => {
      const next: Theme = s.theme === 'dark' ? 'light' : 'dark';
      applyTheme(next);
      return { theme: next };
    }),
}));
