import {
  Activity,
  Bell,
  Briefcase,
  CheckCheck,
  FileText,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  ArrowLeftRight,
  X,
} from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { ToastContainer } from '../components/common';
import { API_CONFIG, tokenStorage } from '../config/apiConfig';
import { useLending } from '../hooks';
import { authService } from '../services';
import { formatCurrency, formatDateTime } from '../utils/formatters';

interface NavItem {
  label: string;
  to: string;
  icon: typeof LayoutDashboard;
  end?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { label: 'Overview', to: '/', icon: LayoutDashboard, end: true },
  { label: 'Loan Applications', to: '/applications', icon: FileText },
  { label: 'Risk Analysis', to: '/risk-analysis', icon: Activity },
  { label: 'Loan Management', to: '/loans', icon: Briefcase },
  { label: 'Transaction History', to: '/transactions', icon: ArrowLeftRight },
  { label: 'Settings', to: '/settings', icon: Settings },
];

export function MainLayout({ children }: { children: ReactNode }) {
  const {
    applications,
    transactions,
    notifications,
    lenderProfile,
    metrics,
    markNotificationRead,
    markAllNotificationsRead,
    updateLenderProfile,
    reloadData,
    pushToast,
  } = useLending();
  const navigate = useNavigate();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [globalQuery, setGlobalQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [hasLiveToken, setHasLiveToken] = useState(() => Boolean(tokenStorage.getAccessToken()));
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [loginEmail, setLoginEmail] = useState('lender@verilend.local');
  const [loginPassword, setLoginPassword] = useState('LenderPass123!');
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regBankCode, setRegBankCode] = useState('');
  const [regInstitution, setRegInstitution] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regOtp, setRegOtp] = useState('');
  const [regOtpSent, setRegOtpSent] = useState(false);
  const [regOtpVerified, setRegOtpVerified] = useState(false);
  const [regOtpMessage, setRegOtpMessage] = useState<string | null>(null);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  const needsLiveSignIn = !API_CONFIG.useMockData && !hasLiveToken;

  const handleQuickSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setSigningIn(true);
    setLoginError(null);
    try {
      const profile = await authService.login(loginEmail.trim(), loginPassword);
      updateLenderProfile(profile);
      setHasLiveToken(Boolean(tokenStorage.getAccessToken()));
      await reloadData();
      pushToast({
        title: 'Connected to Live Backend',
        description: `Signed in as ${profile.name} (${profile.role}).`,
        variant: 'SUCCESS',
      });
    } catch (err) {
      setLoginError(
        err instanceof Error ? err.message : 'Unable to sign in to Spring Boot backend.'
      );
    } finally {
      setSigningIn(false);
    }
  };

  const handleSendLenderOtp = async () => {
    setLoginError(null);
    if (!regEmail.trim() || !regBankCode.trim()) {
      setLoginError('Official bank email and bank registration code are required.');
      return;
    }
    setSendingOtp(true);
    try {
      const res = await authService.sendLenderOtp(regEmail.trim(), regBankCode.trim());
      setRegOtpSent(true);
      setRegOtpVerified(false);
      setRegOtpMessage(res.message);
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Bank verification or OTP send failed.');
    } finally {
      setSendingOtp(false);
    }
  };

  const handleVerifyLenderOtp = async () => {
    setLoginError(null);
    if (!regOtp.trim()) {
      setLoginError('Enter the 6-digit OTP code.');
      return;
    }
    setVerifyingOtp(true);
    try {
      await authService.verifyOtp(regEmail.trim(), regOtp.trim());
      setRegOtpVerified(true);
    } catch (err) {
      setRegOtpVerified(false);
      setLoginError(err instanceof Error ? err.message : 'OTP verification failed.');
    } finally {
      setVerifyingOtp(false);
    }
  };

  const handleRegisterLender = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    if (!regOtpVerified) {
      setLoginError('Verify your bank email OTP first.');
      return;
    }
    setSigningIn(true);
    try {
      const profile = await authService.registerLender({
        fullName: regName.trim(),
        email: regEmail.trim(),
        password: regPassword,
        bankCode: regBankCode.trim(),
        institutionName: regInstitution.trim() || undefined,
        otpCode: regOtp.trim(),
      });
      updateLenderProfile(profile);
      setHasLiveToken(Boolean(tokenStorage.getAccessToken()));
      await reloadData();
      pushToast({
        title: 'Verified Bank Lender Registered',
        description: `${profile.institutionName} (${profile.email}) connected.`,
        variant: 'SUCCESS',
      });
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Lender registration failed.');
    } finally {
      setSigningIn(false);
    }
  };

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const searchResults = useMemo(() => {
    const q = globalQuery.trim().toLowerCase();
    if (!q) return { apps: [], txs: [] };

    const apps = applications
      .filter(
        (a) =>
          a.id.toLowerCase().includes(q) ||
          a.borrowerName.toLowerCase().includes(q) ||
          a.purpose.toLowerCase().includes(q)
      )
      .slice(0, 5);

    const txs = transactions
      .filter(
        (t) =>
          t.id.toLowerCase().includes(q) ||
          t.applicationId.toLowerCase().includes(q) ||
          t.borrowerName.toLowerCase().includes(q)
      )
      .slice(0, 3);

    return { apps, txs };
  }, [applications, transactions, globalQuery]);

  const hasResults = searchResults.apps.length > 0 || searchResults.txs.length > 0;

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white border-r border-slate-200">
      {/* Platform Brand */}
      <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5">
        <Link
          to="/"
          className="flex items-center gap-2.5"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-slate-900 text-white">
            <ShieldCheck className="h-4.5 w-4.5" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-bold tracking-tight text-slate-900">VeriLend</span>
              <span className="rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold tracking-wider text-blue-800 border border-blue-200">
                LENDER
              </span>
            </div>
            <p className="text-[11px] text-slate-500">Institutional Credit Desk</p>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 lg:hidden"
          aria-label="Close navigation menu"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 space-y-1 px-3 py-4" aria-label="Primary Navigation">
        <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          Underwriting &amp; Portfolio
        </p>
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const badgeCount =
            item.to === '/applications' && metrics.pendingApplications > 0
              ? metrics.pendingApplications
              : null;

          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setMobileMenuOpen(false)}
              className={({ isActive }) =>
                `group flex items-center justify-between rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-blue-50/90 text-blue-800 border-l-2 border-blue-700'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span className="flex items-center gap-2.5">
                    <Icon
                      className={`h-4 w-4 ${
                        isActive ? 'text-blue-700' : 'text-slate-400 group-hover:text-slate-600'
                      }`}
                    />
                    {item.label}
                  </span>
                  {badgeCount !== null && (
                    <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[11px] font-semibold text-amber-800 tabular-nums">
                      {badgeCount}
                    </span>
                  )}
                </>
              )}
            </NavLink>
          );
        })}
      </nav>

      {/* Lender Profile Footer */}
      <div className="border-t border-slate-200 p-4">
        <div className="rounded-md border border-slate-200 bg-slate-50/80 p-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-slate-800 text-xs font-semibold text-white">
              {lenderProfile.name
                .split(' ')
                .map((n) => n[0])
                .join('')
                .slice(0, 2)}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-1">
                <p className="truncate text-xs font-semibold text-slate-900">
                  {lenderProfile.name}
                </p>
                <span className="shrink-0 rounded border border-slate-300 bg-white px-1.5 py-0.2 text-[10px] font-semibold text-slate-700">
                  {lenderProfile.role}
                </span>
              </div>
              <p className="truncate text-[11px] text-slate-500">
                {lenderProfile.institutionName}
              </p>
            </div>
          </div>
          {!API_CONFIG.useMockData && hasLiveToken && (
            <button
              type="button"
              onClick={() => {
                void authService.logout();
                setHasLiveToken(false);
                setLoginError(null);
              }}
              className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out / Switch Lender
            </button>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block">{sidebarContent}</aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-64 max-w-[85vw]">{sidebarContent}</aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-6">
          <div className="flex flex-1 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-md border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="h-4 w-4" />
            </button>

            {/* Global Search */}
            <div className="relative w-full max-w-md">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={globalQuery}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
                onChange={(e) => setGlobalQuery(e.target.value)}
                placeholder="Search application ID, borrower, or transaction..."
                className="w-full rounded-md border border-slate-200 bg-slate-50 py-1.5 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
                aria-label="Global search"
              />

              {searchFocused && globalQuery.trim().length > 0 && (
                <div className="absolute top-full right-0 left-0 z-40 mt-1.5 rounded-md border border-slate-200 bg-white shadow-lg">
                  {!hasResults ? (
                    <div className="px-4 py-3 text-xs text-slate-500">
                      No matching applications or transactions for &ldquo;{globalQuery}&rdquo;.
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {searchResults.apps.length > 0 && (
                        <div className="p-2">
                          <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                            Loan Applications
                          </p>
                          {searchResults.apps.map((app) => (
                            <button
                              key={app.id}
                              type="button"
                              onMouseDown={() => {
                                navigate(`/applications/${app.id}`);
                                setGlobalQuery('');
                              }}
                              className="flex w-full items-center justify-between rounded px-2 py-1.5 text-left text-xs hover:bg-slate-50"
                            >
                              <div>
                                <span className="font-mono font-medium text-slate-900">
                                  {app.id}
                                </span>
                                <span className="mx-1.5 text-slate-300">·</span>
                                <span className="text-slate-700">{app.borrowerName}</span>
                              </div>
                              <span className="font-medium text-slate-600 tabular-nums">
                                {formatCurrency(app.requestedAmount)}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                      {searchResults.txs.length > 0 && (
                        <div className="p-2">
                          <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                            Transactions
                          </p>
                          {searchResults.txs.map((tx) => (
                            <button
                              key={tx.id}
                              type="button"
                              onMouseDown={() => {
                                navigate(`/transactions?q=${encodeURIComponent(tx.id)}`);
                                setGlobalQuery('');
                              }}
                              className="flex w-full items-center justify-between rounded px-2 py-1.5 text-left text-xs hover:bg-slate-50"
                            >
                              <div>
                                <span className="font-mono font-medium text-slate-900">
                                  {tx.id}
                                </span>
                                <span className="mx-1.5 text-slate-300">·</span>
                                <span className="text-slate-600">{tx.borrowerName}</span>
                              </div>
                              <span className="text-[11px] text-slate-500">{tx.type}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Right Header Controls */}
          <div className="flex items-center gap-3">
            <div className="hidden items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-600 md:flex">
              <span
                className={`h-2 w-2 rounded-full ${
                  API_CONFIG.useMockData ? 'bg-amber-500' : 'bg-emerald-500'
                }`}
              />
              <span>{API_CONFIG.useMockData ? 'Demo Sandbox Mode' : 'Live Spring Boot API'}</span>
            </div>

            {!API_CONFIG.useMockData && hasLiveToken && (
              <button
                type="button"
                onClick={() => void reloadData()}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                title="Refresh loans from backend"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Sync</span>
              </button>
            )}

            {/* Role Indicator Pill */}
            <span className="hidden rounded border border-blue-200 bg-blue-50 px-2 py-1 text-[11px] font-semibold tracking-wider text-blue-800 sm:inline-flex">
              ROLE: {lenderProfile.role}
            </span>

            {/* Notification Center */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotificationsOpen((prev) => !prev)}
                className="relative rounded-md border border-slate-200 bg-white p-2 text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
                aria-label="Toggle notifications"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-blue-700 px-1 text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notificationsOpen && (
                <>
                  <div
                    className="fixed inset-0 z-30"
                    onClick={() => setNotificationsOpen(false)}
                    aria-hidden="true"
                  />
                  <div className="absolute right-0 z-40 mt-2 w-80 rounded-lg border border-slate-200 bg-white shadow-lg sm:w-96">
                    <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2.5">
                      <span className="text-xs font-semibold uppercase tracking-wider text-slate-700">
                        Lender Alerts ({unreadCount} unread)
                      </span>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={markAllNotificationsRead}
                          className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800"
                        >
                          <CheckCheck className="h-3.5 w-3.5" />
                          Mark all read
                        </button>
                      )}
                    </div>
                    <div className="max-h-80 divide-y divide-slate-100 overflow-y-auto">
                      {notifications.length === 0 ? (
                        <p className="px-4 py-6 text-center text-xs text-slate-500">
                          No notifications available.
                        </p>
                      ) : (
                        notifications.map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => {
                              markNotificationRead(n.id);
                              setNotificationsOpen(false);
                              if (n.linkTo) navigate(n.linkTo);
                            }}
                            className={`flex w-full items-start gap-2.5 px-4 py-3 text-left transition-colors hover:bg-slate-50 ${
                              n.read ? 'bg-white' : 'bg-blue-50/40'
                            }`}
                          >
                            <span
                              className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                                n.read ? 'bg-slate-300' : 'bg-blue-600'
                              }`}
                            />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-semibold text-slate-900">{n.title}</p>
                              <p className="mt-0.5 text-xs text-slate-600">{n.message}</p>
                              <p className="mt-1 text-[11px] text-slate-400">
                                {formatDateTime(n.timestamp)}
                              </p>
                            </div>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 p-4 sm:p-6">
          <div className="mx-auto max-w-[1400px]">
            {needsLiveSignIn ? (
              <div className="mx-auto mt-8 max-w-md rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
                <div className="flex items-center justify-between gap-2.5 border-b border-slate-100 pb-4">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-md bg-slate-900 text-white">
                      <KeyRound className="h-4.5 w-4.5" />
                    </div>
                    <div>
                      <h1 className="text-base font-bold text-slate-900">
                        {authMode === 'login' ? 'Lender Sign In' : 'Register Bank Lender'}
                      </h1>
                      <p className="text-xs text-slate-500">
                        {authMode === 'login'
                          ? 'Institutional credit desk access'
                          : 'Verified bank domain + license + OTP'}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-1 rounded-md bg-slate-100 p-1 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('login');
                      setLoginError(null);
                    }}
                    className={`rounded py-1.5 ${
                      authMode === 'login'
                        ? 'bg-white text-slate-900 shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('register');
                      setLoginError(null);
                    }}
                    className={`rounded py-1.5 ${
                      authMode === 'register'
                        ? 'bg-white text-slate-900 shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Bank Sign Up
                  </button>
                </div>

                {authMode === 'login' ? (
                  <form onSubmit={handleQuickSignIn} className="mt-4 space-y-3 text-xs">
                    {loginError && (
                      <div className="rounded-md border border-red-200 bg-red-50 p-3 text-red-800">
                        {loginError}
                      </div>
                    )}
                    <div>
                      <label htmlFor="gate-email" className="block font-semibold text-slate-700">
                        Lender Email
                      </label>
                      <input
                        id="gate-email"
                        type="email"
                        required
                        value={loginEmail}
                        onChange={(e) => setLoginEmail(e.target.value)}
                        className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-slate-900 focus:border-blue-600 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="gate-pass" className="block font-semibold text-slate-700">
                        Password
                      </label>
                      <input
                        id="gate-pass"
                        type="password"
                        required
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                        className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-slate-900 focus:border-blue-600 focus:outline-none"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={signingIn}
                      className="w-full rounded-md bg-blue-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                    >
                      {signingIn ? 'Signing In...' : 'Sign In as Lender'}
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleRegisterLender} className="mt-4 space-y-3 text-xs">
                    {loginError && (
                      <div className="rounded-md border border-red-200 bg-red-50 p-3 text-red-800">
                        {loginError}
                      </div>
                    )}
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label htmlFor="reg-lender-name" className="block font-semibold text-slate-700">
                          Full Name
                        </label>
                        <input
                          id="reg-lender-name"
                          type="text"
                          required
                          value={regName}
                          onChange={(e) => setRegName(e.target.value)}
                          placeholder="Rohan Verma"
                          className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-2 text-slate-900 focus:border-blue-600 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label htmlFor="reg-lender-code" className="block font-semibold text-slate-700">
                          Bank License Code
                        </label>
                        <input
                          id="reg-lender-code"
                          type="text"
                          required
                          value={regBankCode}
                          onChange={(e) => {
                            setRegBankCode(e.target.value);
                            setRegOtpSent(false);
                            setRegOtpVerified(false);
                          }}
                          placeholder="RBI-HDFC-001"
                          className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-2 font-mono text-slate-900 focus:border-blue-600 focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor="reg-lender-inst" className="block font-semibold text-slate-700">
                        Bank / Institution Name
                      </label>
                      <input
                        id="reg-lender-inst"
                        type="text"
                        value={regInstitution}
                        onChange={(e) => setRegInstitution(e.target.value)}
                        placeholder="HDFC Bank Ltd."
                        className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-slate-900 focus:border-blue-600 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label htmlFor="reg-lender-email" className="block font-semibold text-slate-700">
                        Official Bank Email
                      </label>
                      <div className="mt-1 flex gap-2">
                        <input
                          id="reg-lender-email"
                          type="email"
                          required
                          value={regEmail}
                          onChange={(e) => {
                            setRegEmail(e.target.value);
                            setRegOtpSent(false);
                            setRegOtpVerified(false);
                            setRegOtpMessage(null);
                          }}
                          placeholder="officer@hdfcbank.com"
                          className="flex-1 rounded-md border border-slate-300 px-3 py-2 text-slate-900 focus:border-blue-600 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={handleSendLenderOtp}
                          disabled={sendingOtp}
                          className="shrink-0 rounded-md border border-blue-700 bg-blue-50 px-3 py-2 font-semibold text-blue-800 hover:bg-blue-100 disabled:opacity-50"
                        >
                          {sendingOtp ? 'Checking...' : regOtpSent ? 'Resend OTP' : 'Verify & Send OTP'}
                        </button>
                      </div>
                      <p className="mt-1 text-[11px] text-slate-500">
                        Valid: <code className="font-mono">@hdfcbank.com / RBI-HDFC-001</code>, <code className="font-mono">@sbi.co.in / RBI-SBI-003</code> (personal emails blocked).
                      </p>
                    </div>

                    {regOtpSent && (
                      <div className="space-y-2 rounded-md border border-slate-200 bg-slate-50 p-2.5">
                        {regOtpMessage && !regOtpVerified && (
                          <p className="text-[11px] font-medium text-blue-800">{regOtpMessage}</p>
                        )}
                        {regOtpVerified ? (
                          <p className="font-semibold text-emerald-700">Bank Email OTP Verified</p>
                        ) : (
                          <div className="flex gap-2">
                            <input
                              type="text"
                              maxLength={6}
                              value={regOtp}
                              onChange={(e) => setRegOtp(e.target.value)}
                              placeholder="6-digit OTP"
                              className="flex-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono tracking-widest text-slate-900 focus:border-blue-600 focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={handleVerifyLenderOtp}
                              disabled={verifyingOtp}
                              className="rounded-md bg-slate-900 px-3 py-1.5 font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                            >
                              {verifyingOtp ? 'Checking...' : 'Verify OTP'}
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    <div>
                      <label htmlFor="reg-lender-pass" className="block font-semibold text-slate-700">
                        Password (min 8 chars)
                      </label>
                      <input
                        id="reg-lender-pass"
                        type="password"
                        required
                        minLength={8}
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-slate-900 focus:border-blue-600 focus:outline-none"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={signingIn || !regOtpVerified}
                      className="w-full rounded-md bg-blue-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                    >
                      {signingIn ? 'Creating Bank Account...' : 'Register Verified Lender'}
                    </button>
                  </form>
                )}
              </div>
            ) : (
              children
            )}
          </div>
        </main>
      </div>

      <ToastContainer />
    </div>
  );
}
