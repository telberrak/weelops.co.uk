import { Toaster } from 'sonner';
import { useAuthStore } from '@/store/authStore';

export function AppToaster() {
  const theme = useAuthStore((s) => s.theme);
  return <Toaster theme={theme} position="top-right" richColors />;
}
