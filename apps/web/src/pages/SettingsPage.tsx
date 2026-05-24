import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import api, { accountsApi, authApi, billingApi, brokersApi, marketApi, syncApi } from '@/services/api';
import { useAuthStore } from '@/store/authStore';
import { PageHeader } from '@/components/layout/AppLayout';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, Label, Select } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { ThemeToggle } from '@/components/ThemeToggle';

export default function SettingsPage() {
  const { user, setUser } = useAuthStore();
  const qc = useQueryClient();
  const userSettings = user?.settings as {
    targetDelta?: number;
    preferredDteMin?: number;
    preferredDteMax?: number;
    marketDataBroker?: string;
    alertSchedulerEnabled?: boolean;
    alertEmailEnabled?: boolean;
    notifyInApp?: boolean;
  } | undefined;

  const [name, setName] = useState(user?.name ?? '');
  const [targetDelta, setTargetDelta] = useState(userSettings?.targetDelta ?? 0.3);
  const [dteMin, setDteMin] = useState(userSettings?.preferredDteMin ?? 30);
  const [dteMax, setDteMax] = useState(userSettings?.preferredDteMax ?? 45);
  const [marketDataBroker, setMarketDataBroker] = useState(userSettings?.marketDataBroker ?? 'IBKR');
  const [alertSchedulerEnabled, setAlertSchedulerEnabled] = useState(userSettings?.alertSchedulerEnabled ?? true);
  const [alertEmailEnabled, setAlertEmailEnabled] = useState(userSettings?.alertEmailEnabled ?? false);
  const [notifyInApp, setNotifyInApp] = useState(userSettings?.notifyInApp ?? true);
  const [newAccount, setNewAccount] = useState({ name: '', brokerName: '', accountType: 'INDIVIDUAL' });
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [totpSetup, setTotpSetup] = useState<{ secret: string; uri: string } | null>(null);
  const [totpEnableCode, setTotpEnableCode] = useState('');
  const [totpDisableCode, setTotpDisableCode] = useState('');
  const [totpDisablePassword, setTotpDisablePassword] = useState('');
  const [ibkrPreview, setIbkrPreview] = useState<Array<{ brokerRef: string; ticker: string; action: string; side: string; quantity: number }> | null>(null);
  const [syncAccountId, setSyncAccountId] = useState('');

  const subscriptionQuery = useQuery({
    queryKey: ['billing-subscription'],
    queryFn: () => billingApi.subscription().then((r) => r.data as {
      tier: string;
      limits: { maxWheels: number; maxAccounts: number };
      stripeConfigured: boolean;
    }),
  });

  const subscription = subscriptionQuery.data ?? (user as {
    subscription?: { tier: string; limits: { maxWheels: number; maxAccounts: number }; stripeConfigured?: boolean };
  })?.subscription;

  const stripeConfigured = subscription?.stripeConfigured ?? false;
  const isPro = subscription?.tier === 'PRO' || subscription?.tier === 'PRO_PLUS' || subscription?.tier === 'ADVISOR';

  const activateDevPro = async () => {
    await billingApi.devUpgrade();
    const { data: profile } = await authApi.me();
    setUser(profile);
    qc.invalidateQueries({ queryKey: ['billing-subscription'] });
    toast.success('Upgraded to Pro (local dev)');
  };
  useEffect(() => {
    setName(user?.name ?? '');
    setTargetDelta(userSettings?.targetDelta ?? 0.3);
    setDteMin(userSettings?.preferredDteMin ?? 30);
    setDteMax(userSettings?.preferredDteMax ?? 45);
    setMarketDataBroker(userSettings?.marketDataBroker ?? 'IBKR');
    setAlertSchedulerEnabled(userSettings?.alertSchedulerEnabled ?? true);
    setAlertEmailEnabled(userSettings?.alertEmailEnabled ?? false);
    setNotifyInApp(userSettings?.notifyInApp ?? true);
  }, [user, userSettings?.targetDelta, userSettings?.preferredDteMin, userSettings?.preferredDteMax, userSettings?.marketDataBroker, userSettings?.alertSchedulerEnabled, userSettings?.alertEmailEnabled, userSettings?.notifyInApp]);

  const accounts = useQuery({ queryKey: ['accounts'], queryFn: () => accountsApi.list().then((r) => r.data) });
  const brokerStatus = useQuery({
    queryKey: ['broker-status', marketDataBroker],
    queryFn: () => marketApi.brokerStatus(marketDataBroker).then((r) => r.data),
  });

  const brokerConnections = useQuery({
    queryKey: ['broker-connections'],
    queryFn: () => brokersApi.connections().then((r) => r.data as {
      connections: Array<{
        broker: 'TASTYTRADE' | 'SCHWAB';
        status: string;
        lastSyncAt: string | null;
        metadata: Record<string, unknown>;
        oauthConfigured: boolean;
      }>;
      brokers: Array<{ broker: 'TASTYTRADE' | 'SCHWAB'; label: string; oauthConfigured: boolean }>;
    }),
  });

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('brokerConnected') === '1') {
      toast.success('Broker connected');
      qc.invalidateQueries({ queryKey: ['broker-connections'] });
      window.history.replaceState({}, '', '/settings');
    }
    const brokerError = params.get('brokerError');
    if (brokerError) {
      toast.error(decodeURIComponent(brokerError));
      window.history.replaceState({}, '', '/settings');
    }
  }, [qc]);

  const saveProfile = async () => {
    const { data } = await api.patch('/auth/profile', {
      name,
      settings: {
        targetDelta,
        preferredDteMin: dteMin,
        preferredDteMax: dteMax,
        marketDataBroker,
        alertSchedulerEnabled,
        alertEmailEnabled,
        notifyInApp,
      },
    });
    setUser(data);
    qc.invalidateQueries({ queryKey: ['broker-status'] });
    toast.success('Settings saved');
  };

  const addAccount = async () => {
    await accountsApi.create(newAccount);
    toast.success('Account added');
    qc.invalidateQueries({ queryKey: ['accounts'] });
    setNewAccount({ name: '', brokerName: '', accountType: 'INDIVIDUAL' });
  };

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      toast.error('New passwords do not match');
      return;
    }
    if (newPassword.length < 8) {
      toast.error('Password must be at least 8 characters');
      return;
    }
    try {
      await authApi.changePassword(currentPassword, newPassword);
      toast.success('Password updated');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch {
      toast.error('Failed to change password');
    }
  };

  return (
    <div>
      <PageHeader title="Settings" description="Profile, preferences, and accounts" />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <h3 className="font-medium">Appearance</h3>
          <p className="mt-1 text-sm text-muted">Choose light or dark mode for the interface.</p>
          <div className="mt-4">
            <ThemeToggle />
          </div>
        </Card>

        <Card>
          <h3 className="font-medium">Profile</h3>
          <div className="mt-4 space-y-3">
            <div>
              <Label>Email</Label>
              <Input value={user?.email ?? ''} disabled />
            </div>
            <div>
              <Label>Name</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <Button onClick={saveProfile}>Save profile</Button>
          </div>
        </Card>

        <Card>
          <h3 className="font-medium">Wheel preferences</h3>
          <div className="mt-4 space-y-3">
            <div>
              <Label>Target delta</Label>
              <Input type="number" step="0.05" value={targetDelta} onChange={(e) => setTargetDelta(Number(e.target.value))} />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label>Min DTE</Label>
                <Input type="number" value={dteMin} onChange={(e) => setDteMin(Number(e.target.value))} />
              </div>
              <div>
                <Label>Max DTE</Label>
                <Input type="number" value={dteMax} onChange={(e) => setDteMax(Number(e.target.value))} />
              </div>
            </div>
            <Button variant="outline" onClick={saveProfile}>
              Save preferences
            </Button>
          </div>
        </Card>

        <Card>
          <h3 className="font-medium">Change password</h3>
          <form onSubmit={changePassword} className="mt-4 space-y-3">
            <div>
              <Label htmlFor="current-password">Current password</Label>
              <Input
                id="current-password"
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
              />
            </div>
            <div>
              <Label htmlFor="new-password">New password</Label>
              <Input
                id="new-password"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
                minLength={8}
              />
            </div>
            <div>
              <Label htmlFor="confirm-password">Confirm new password</Label>
              <Input
                id="confirm-password"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                minLength={8}
              />
            </div>
            <Button type="submit">Update password</Button>
          </form>
        </Card>

        <Card>
          <h3 className="font-medium">Notifications</h3>
          <p className="mt-1 text-sm text-muted">Control how alerts are evaluated and delivered.</p>
          <div className="mt-4 space-y-3 text-sm">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={alertSchedulerEnabled}
                onChange={(e) => setAlertSchedulerEnabled(e.target.checked)}
                className="rounded border-border"
              />
              Background alert evaluation (every 5 min)
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={alertEmailEnabled}
                onChange={(e) => setAlertEmailEnabled(e.target.checked)}
                className="rounded border-border"
              />
              Email alerts (requires Pro + RESEND_API_KEY on server)
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={notifyInApp}
                onChange={(e) => setNotifyInApp(e.target.checked)}
                className="rounded border-border"
              />
              In-app toast notifications
            </label>
            <Button variant="outline" onClick={saveProfile}>Save notifications</Button>
          </div>
        </Card>

        <Card className="lg:col-span-2">
          <h3 className="font-medium">Market data broker</h3>
          <p className="mt-1 text-sm text-muted">
            Quotes, options chains, and IV data are fetched via your configured broker API.
          </p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <Label>Broker provider</Label>
              <Select value={marketDataBroker} onChange={(e) => setMarketDataBroker(e.target.value)}>
                <option value="IBKR">Interactive Brokers (Client Portal)</option>
                <option value="TASTYTRADE">Tastytrade (stub)</option>
                <option value="SCHWAB">Schwab (stub)</option>
                <option value="STUB">Stub (disabled)</option>
              </Select>
            </div>
            <div>
              <Label>Connection status</Label>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {brokerStatus.isLoading ? (
                  <span className="text-sm text-muted">Checking…</span>
                ) : (
                  <>
                    <Badge variant={brokerStatus.data?.connected ? 'green' : 'red'}>
                      {brokerStatus.data?.connected ? 'Connected' : 'Offline'}
                    </Badge>
                    {brokerStatus.data?.authenticated && (
                      <Badge variant="green">Authenticated</Badge>
                    )}
                    <span className="text-xs text-muted">{brokerStatus.data?.message}</span>
                  </>
                )}
              </div>
            </div>
          </div>
          {brokerStatus.data?.planned?.length > 0 && (
            <p className="mt-3 text-xs text-muted">
              Planned brokers: {brokerStatus.data.planned.join(', ')}
            </p>
          )}
        </Card>

        <Card className="lg:col-span-2">
          <h3 className="font-medium">Broker connections (Pro)</h3>
          <p className="mt-1 text-sm text-muted">
            OAuth links for Tastytrade and Schwab. Use demo connect when OAuth credentials are not configured.
          </p>
          {!isPro ? (
            <p className="mt-3 text-sm text-muted">Upgrade to Pro to connect brokers.</p>
          ) : (
            <div className="mt-4 space-y-3">
              {(brokerConnections.data?.brokers ?? [
                { broker: 'TASTYTRADE' as const, label: 'Tastytrade', oauthConfigured: false },
                { broker: 'SCHWAB' as const, label: 'Schwab', oauthConfigured: false },
              ]).map((b) => {
                const slug = b.broker === 'TASTYTRADE' ? 'tastytrade' : 'schwab';
                const conn = brokerConnections.data?.connections.find((c) => c.broker === b.broker);
                const connected = conn?.status === 'CONNECTED';
                const isDemo = conn?.metadata?.mode === 'demo';
                return (
                  <div
                    key={b.broker}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border p-3"
                  >
                    <div>
                      <p className="font-medium">{b.label}</p>
                      <p className="text-xs text-muted">
                        {b.oauthConfigured ? 'OAuth configured' : 'OAuth not configured — demo mode available'}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {connected ? (
                        <>
                          <Badge variant="green">{isDemo ? 'Demo connected' : 'Connected'}</Badge>
                          <Button
                            variant="outline"
                            onClick={async () => {
                              try {
                                await brokersApi.disconnect(slug);
                                toast.success(`${b.label} disconnected`);
                                qc.invalidateQueries({ queryKey: ['broker-connections'] });
                              } catch {
                                toast.error('Disconnect failed');
                              }
                            }}
                          >
                            Disconnect
                          </Button>
                        </>
                      ) : (
                        <>
                          <Button
                            variant="outline"
                            onClick={async () => {
                              try {
                                const { data } = await brokersApi.connect(slug);
                                if (data.url) {
                                  window.location.href = data.url;
                                  return;
                                }
                                if (data.demoAvailable) {
                                  await brokersApi.connectDemo(slug);
                                  toast.success(`${b.label} demo connection created`);
                                  qc.invalidateQueries({ queryKey: ['broker-connections'] });
                                  return;
                                }
                                toast.error(data.message ?? 'Connect failed');
                              } catch (err: unknown) {
                                const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
                                toast.error(msg ?? 'Connect failed');
                              }
                            }}
                          >
                            {b.oauthConfigured ? 'Connect' : 'Connect (demo)'}
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        <Card className="lg:col-span-2">
          <h3 className="font-medium">IBKR trade sync (Pro)</h3>
          <p className="mt-1 text-sm text-muted">
            Preview recent fills from IBKR Client Portal and import new trades.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button
              variant="outline"
              onClick={async () => {
                try {
                  const { data } = await syncApi.ibkrPreview();
                  setIbkrPreview(data.items ?? []);
                  toast.success(`Found ${data.count ?? 0} fill(s)`);
                } catch (err: unknown) {
                  const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
                  toast.error(msg ?? 'Sync preview failed — Pro tier required');
                }
              }}
            >
              Preview IBKR fills
            </Button>
            {ibkrPreview && ibkrPreview.length > 0 && (
              <>
                <Select value={syncAccountId} onChange={(e) => setSyncAccountId(e.target.value)} className="max-w-xs">
                  <option value="">Target account</option>
                  {(accounts.data ?? []).map((a: { id: string; name: string }) => (
                    <option key={a.id} value={a.id}>{a.name}</option>
                  ))}
                </Select>
                <Button
                  onClick={async () => {
                    if (!syncAccountId) {
                      toast.error('Select an account');
                      return;
                    }
                    const items = ibkrPreview
                      .filter((i) => i.action === 'create')
                      .map((i) => ({ brokerRef: i.brokerRef, ticker: i.ticker, action: 'create' as const }));
                    const { data } = await syncApi.ibkrApply({ accountId: syncAccountId, items });
                    toast.success(`Created ${data.created}, skipped ${data.skipped}`);
                    setIbkrPreview(null);
                  }}
                >
                  Import creates
                </Button>
              </>
            )}
          </div>
          {ibkrPreview && (
            <ul className="mt-4 max-h-40 overflow-y-auto text-xs text-muted">
              {ibkrPreview.slice(0, 20).map((i) => (
                <li key={i.brokerRef}>
                  {i.ticker} {i.side} ×{i.quantity} — {i.action}
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="lg:col-span-2">
          <h3 className="font-medium">Brokerage accounts</h3>
          <ul className="mt-2 space-y-1 text-sm">
            {(accounts.data ?? []).map((a: { id: string; name: string; brokerName: string; accountType: string }) => (
              <li key={a.id}>{a.name} — {a.brokerName} ({a.accountType})</li>
            ))}
          </ul>
          <div className="mt-4 grid gap-2 sm:grid-cols-4">
            <Input placeholder="Account name" value={newAccount.name} onChange={(e) => setNewAccount({ ...newAccount, name: e.target.value })} />
            <Input placeholder="Broker" value={newAccount.brokerName} onChange={(e) => setNewAccount({ ...newAccount, brokerName: e.target.value })} />
            <Select value={newAccount.accountType} onChange={(e) => setNewAccount({ ...newAccount, accountType: e.target.value })}>
              <option value="INDIVIDUAL">Individual</option>
              <option value="IRA">IRA</option>
              <option value="JOINT">Joint</option>
              <option value="PAPER">Paper</option>
            </Select>
            <Button onClick={addAccount}>Add account</Button>
          </div>
        </Card>

        <Card className="lg:col-span-2">
          <h3 className="font-medium">Subscription</h3>
          <p className="mt-1 text-sm text-muted">
            Plan: <Badge variant="green">{subscription?.tier ?? 'FREE'}</Badge>
            {' '}· {subscription?.limits?.maxWheels ?? 3} wheels · {subscription?.limits?.maxAccounts ?? 1} accounts
          </p>
          {!stripeConfigured && import.meta.env.DEV && (
            <p className="mt-2 text-sm text-muted">
              Stripe is not configured locally. Use the button below to simulate a Pro subscription.
            </p>
          )}
          {!stripeConfigured && !import.meta.env.DEV && (
            <p className="mt-2 text-sm text-muted">Online billing is temporarily unavailable.</p>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            {!isPro && stripeConfigured && (
              <Button
                onClick={async () => {
                  try {
                    const { data } = await billingApi.checkout('monthly');
                    if (data.url) window.location.href = data.url;
                    else toast.error(data.error ?? 'Checkout unavailable');
                  } catch (err: unknown) {
                    const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
                    toast.error(msg ?? 'Checkout unavailable');
                  }
                }}
              >
                Upgrade to Pro
              </Button>
            )}
            {stripeConfigured && (
              <Button
                variant="outline"
                onClick={async () => {
                  try {
                    const { data } = await billingApi.portal();
                    if (data.url) window.location.href = data.url;
                    else toast.error(data.error ?? 'No billing portal');
                  } catch (err: unknown) {
                    const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
                    toast.error(msg ?? 'Billing portal unavailable');
                  }
                }}
              >
                Manage billing
              </Button>
            )}
            {!isPro && !stripeConfigured && import.meta.env.DEV && (
              <Button onClick={() => activateDevPro().catch(() => toast.error('Dev upgrade failed'))}>
                Activate Pro (local dev)
              </Button>
            )}
          </div>
        </Card>

        <Card className="lg:col-span-2">
          <h3 className="font-medium">Two-factor authentication</h3>
          <p className="mt-1 text-sm text-muted">
            {user?.totpEnabled ? '2FA is enabled on your account.' : 'Add an authenticator app for extra security.'}
          </p>
          {!user?.totpEnabled && !totpSetup && (
            <Button
              className="mt-4"
              variant="outline"
              onClick={async () => {
                const { data } = await authApi.setupTotp();
                setTotpSetup(data);
                toast.message('Scan the URI in your authenticator app');
              }}
            >
              Set up 2FA
            </Button>
          )}
          {totpSetup && !user?.totpEnabled && (
            <div className="mt-4 space-y-2 text-sm">
              <p className="font-mono break-all text-xs text-muted">{totpSetup.uri}</p>
              <Input
                placeholder="6-digit code"
                value={totpEnableCode}
                onChange={(e) => setTotpEnableCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              />
              <Button
                onClick={async () => {
                  await authApi.enableTotp(totpEnableCode);
                  const { data } = await authApi.me();
                  setUser(data);
                  setTotpSetup(null);
                  toast.success('2FA enabled');
                }}
              >
                Confirm 2FA
              </Button>
            </div>
          )}
          {user?.totpEnabled && (
            <div className="mt-4 space-y-2">
              <Input
                placeholder="Authenticator code"
                value={totpDisableCode}
                onChange={(e) => setTotpDisableCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              />
              <Input
                type="password"
                placeholder="Password"
                value={totpDisablePassword}
                onChange={(e) => setTotpDisablePassword(e.target.value)}
              />
              <Button
                variant="outline"
                onClick={async () => {
                  await authApi.disableTotp(totpDisableCode, totpDisablePassword);
                  const { data } = await authApi.me();
                  setUser(data);
                  toast.success('2FA disabled');
                }}
              >
                Disable 2FA
              </Button>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
