import { useEffect } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { authApi } from './services/api';
import { useAuthStore } from './store/authStore';
import { AppLayout } from './components/layout/AppLayout';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import DashboardPage from './pages/DashboardPage';
import WheelsPage from './pages/WheelsPage';
import WheelDetailPage from './pages/WheelDetailPage';
import TradeEntryPage from './pages/TradeEntryPage';
import TradesPage from './pages/TradesPage';
import TradeImportPage from './pages/TradeImportPage';
import AnalyticsPage from './pages/AnalyticsPage';
import ScreenerPage from './pages/ScreenerPage';
import RollAnalyzerPage from './pages/RollAnalyzerPage';
import AlertsPage from './pages/AlertsPage';
import PositionsPage from './pages/PositionsPage';
import EarningsCalendarPage from './pages/EarningsCalendarPage';
import RollWizardPage from './pages/RollWizardPage';
import AllocatorPage from './pages/AllocatorPage';
import PlaybooksPage from './pages/PlaybooksPage';
import SettingsPage from './pages/SettingsPage';

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const user = useAuthStore((s) => s.user);
  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

export default function App() {
  const { user, setUser } = useAuthStore();

  useEffect(() => {
    authApi
      .me()
      .then(({ data }) => setUser(data))
      .catch(() => setUser(null));
  }, [setUser]);

  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/dashboard" /> : <LoginPage />} />
      <Route path="/register" element={user ? <Navigate to="/dashboard" /> : <RegisterPage />} />
      <Route
        element={
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/wheels" element={<WheelsPage />} />
        <Route path="/wheels/:id" element={<WheelDetailPage />} />
        <Route path="/trades" element={<TradesPage />} />
        <Route path="/trades/new" element={<TradeEntryPage />} />
        <Route path="/trades/import" element={<TradeImportPage />} />
        <Route path="/analytics" element={<AnalyticsPage />} />
        <Route path="/screener" element={<ScreenerPage />} />
        <Route path="/tools/roll-analyzer" element={<RollAnalyzerPage />} />
        <Route path="/tools/roll-wizard" element={<RollWizardPage />} />
        <Route path="/allocator" element={<AllocatorPage />} />
        <Route path="/positions" element={<PositionsPage />} />
        <Route path="/earnings" element={<EarningsCalendarPage />} />
        <Route path="/alerts" element={<AlertsPage />} />
        <Route path="/playbooks" element={<PlaybooksPage />} />
        <Route path="/settings" element={<SettingsPage />} />
      </Route>
      <Route path="*" element={<Navigate to={user ? '/dashboard' : '/login'} replace />} />
    </Routes>
  );
}
