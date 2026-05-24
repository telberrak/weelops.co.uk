import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? '/api/v1',
  withCredentials: true,
});

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const url = error.config?.url ?? '';
    const isAuthRoute =
      url.includes('/auth/login') ||
      url.includes('/auth/register') ||
      url.includes('/auth/refresh') ||
      url.includes('/auth/me');

    if (error.response?.status === 401 && !error.config._retry && !isAuthRoute) {
      error.config._retry = true;
      try {
        await api.post('/auth/refresh');
        return api(error.config);
      } catch {
        if (!window.location.pathname.startsWith('/login')) {
          window.location.href = '/login';
        }
      }
    }
    return Promise.reject(error);
  }
);

export default api;

export const authApi = {
  login: (email: string, password: string, totpToken?: string) =>
    api.post('/auth/login', { email, password, totpToken }),
  register: (email: string, password: string, name?: string) =>
    api.post('/auth/register', { email, password, name }),
  logout: () => api.post('/auth/logout'),
  me: () => api.get('/auth/me'),
  changePassword: (currentPassword: string, newPassword: string) =>
    api.post('/auth/change-password', { currentPassword, newPassword }),
  setupTotp: () => api.post('/auth/totp/setup'),
  enableTotp: (token: string) => api.post('/auth/totp/enable', { token }),
  disableTotp: (token: string, password: string) =>
    api.post('/auth/totp/disable', { token, password }),
};

export const billingApi = {
  subscription: () => api.get('/billing/subscription'),
  checkout: (plan: 'monthly' | 'yearly' = 'monthly') =>
    api.post('/billing/checkout', { plan }),
  portal: () => api.post('/billing/portal'),
  devUpgrade: () => api.post('/billing/dev-upgrade'),
};

export const wheelsApi = {
  list: (params?: Record<string, string>) => api.get('/wheels', { params }),
  get: (id: string) => api.get(`/wheels/${id}`),
  summary: (id: string) => api.get(`/wheels/${id}/summary`),
  create: (data: unknown) => api.post('/wheels', data),
  update: (id: string, data: unknown) => api.put(`/wheels/${id}`, data),
  delete: (id: string) => api.delete(`/wheels/${id}`),
  dashboard: () => api.get('/wheels/dashboard'),
};

export const tradesApi = {
  list: (params?: Record<string, string>) => api.get('/trades', { params }),
  get: (id: string) => api.get(`/trades/${id}`),
  create: (data: unknown) => api.post('/trades', data),
  update: (id: string, data: unknown) => api.put(`/trades/${id}`, data),
  delete: (id: string) => api.delete(`/trades/${id}`),
  import: (formData: FormData) =>
    api.post('/trades/import', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  previewImport: (formData: FormData) =>
    api.post('/trades/import/preview', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  openPositions: () => api.get('/trades/open-positions'),
  exportCsv: () => api.get('/exports/trades.csv', { responseType: 'blob' }),
};

export const analyticsApi = {
  portfolio: () => api.get('/analytics/portfolio'),
  monthly: () => api.get('/analytics/monthly'),
  heatmap: () => api.get('/analytics/heatmap'),
  ticker: (ticker: string) => api.get(`/analytics/ticker/${ticker}`),
  capital: () => api.get('/analytics/capital'),
  expirations: () => api.get('/analytics/expirations'),
  exportMonthlyCsv: () => api.get('/exports/monthly-income.csv', { responseType: 'blob' }),
  risk: () => api.get('/analytics/risk'),
  scorecards: () => api.get('/analytics/scorecards'),
  allocator: (params?: { tickers?: string; maxResults?: number }) =>
    api.get('/analytics/allocator', { params }),
};

export const marketApi = {
  quote: (ticker: string) => api.get(`/market/quote/${ticker}`),
  options: (ticker: string) => api.get(`/market/options/${ticker}`),
  screener: (params: Record<string, string | number>) =>
    api.get('/market/screener', { params }),
  ccScreener: (params?: Record<string, string | number>) =>
    api.get('/market/cc-screener', { params }),
  ivRank: (ticker: string) => api.get(`/market/iv-rank/${ticker}`),
  brokerStatus: (broker?: string) =>
    api.get('/market/broker', { params: broker ? { broker } : undefined }),
};

export const accountsApi = {
  list: () => api.get('/accounts'),
  create: (data: unknown) => api.post('/accounts', data),
};

export const alertsApi = {
  list: () => api.get('/alerts'),
  create: (data: unknown) => api.post('/alerts', data),
  update: (id: string, data: unknown) => api.put(`/alerts/${id}`, data),
  delete: (id: string) => api.delete(`/alerts/${id}`),
  evaluate: () => api.post('/alerts/evaluate'),
  reset: (id: string) => api.post(`/alerts/${id}/reset`),
};

export const underlyingsApi = {
  update: (ticker: string, data: { earningsDate?: string | null; companyName?: string; sector?: string }) =>
    api.patch(`/underlyings/${ticker}`, data),
  calendar: () => api.get('/underlyings/calendar'),
  refreshEarnings: () => api.post('/underlyings/refresh-earnings'),
};

export const playbooksApi = {
  list: () => api.get('/playbooks'),
  create: (data: unknown) => api.post('/playbooks', data),
  update: (id: string, data: unknown) => api.put(`/playbooks/${id}`, data),
  delete: (id: string) => api.delete(`/playbooks/${id}`),
};

export const syncApi = {
  ibkrPreview: () => api.get('/sync/ibkr/preview'),
  ibkrApply: (data: unknown) => api.post('/sync/ibkr/apply', data),
};

export const brokersApi = {
  connections: () => api.get('/brokers/connections'),
  connect: (broker: 'tastytrade' | 'schwab') => api.post(`/brokers/${broker}/connect`),
  connectDemo: (broker: 'tastytrade' | 'schwab') => api.post(`/brokers/${broker}/connect/demo`),
  disconnect: (broker: 'tastytrade' | 'schwab') => api.delete(`/brokers/${broker}`),
};

export const toolsApi = {
  rollAnalyzer: (data: unknown) => api.post('/tools/roll-analyzer', data),
  roll: (data: unknown) => api.post('/tools/roll', data),
};
