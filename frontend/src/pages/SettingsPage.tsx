import { Blocks, KeyRound, RefreshCw, Server, ShieldCheck, UserCheck, Wallet } from 'lucide-react';
import { useState } from 'react';
import { Badge, ModalDialog } from '../components/common';
import { API_CONFIG, tokenStorage } from '../config/apiConfig';
import { useLending } from '../hooks';
import {
  BLOCKCHAIN_NETWORK_CONFIG,
  LENDING_CONTRACT_ADDRESS,
  getBrowserWalletConnection,
  isContractConfigured,
} from '../integrations/blockchain';
import { authService, type AuditVerificationResult } from '../services';

export function SettingsPage() {
  const { lenderProfile, updateLenderProfile, resetDemoSession, reloadData, pushToast } = useLending();

  const [name, setName] = useState(lenderProfile.name);
  const [title, setTitle] = useState(lenderProfile.title);
  const [institutionName, setInstitutionName] = useState(lenderProfile.institutionName);
  const [walletStatus, setWalletStatus] = useState<string>('Not connected (Placeholder Mode)');
  const [resetModalOpen, setResetModalOpen] = useState(false);

  const [authEmail, setAuthEmail] = useState('lender@verilend.local');
  const [authPassword, setAuthPassword] = useState('LenderPass123!');
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [hasToken, setHasToken] = useState(() => Boolean(tokenStorage.getAccessToken()));
  const [auditVerification, setAuditVerification] = useState<AuditVerificationResult | null>(null);
  const [isVerifyingAudit, setIsVerifyingAudit] = useState(false);

  const contractReady = isContractConfigured();

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      pushToast({
        title: 'Validation Error',
        description: 'Lender display name cannot be empty.',
        variant: 'ERROR',
      });
      return;
    }
    updateLenderProfile({
      name: name.trim(),
      title: title.trim() || lenderProfile.title,
      institutionName: institutionName.trim() || lenderProfile.institutionName,
    });
  };

  const handleCheckWallet = async () => {
    try {
      const conn = await getBrowserWalletConnection();
      setWalletStatus(`Connected: ${conn.address} (Chain ID ${conn.chainId})`);
      pushToast({
        title: 'Browser Wallet Detected',
        description: `Connected to ${conn.address.slice(0, 10)}...`,
        variant: 'SUCCESS',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Wallet connection unavailable.';
      setWalletStatus(msg);
      pushToast({
        title: 'Wallet Not Available',
        description: msg,
        variant: 'WARNING',
      });
    }
  };

  const handleBackendLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsAuthenticating(true);
    try {
      const profile = await authService.login(authEmail, authPassword);
      updateLenderProfile(profile);
      setHasToken(Boolean(tokenStorage.getAccessToken()));
      await reloadData();
      pushToast({
        title: 'Authenticated with Spring Boot',
        description: `Signed in as ${profile.name} (${profile.role}).`,
        variant: 'SUCCESS',
      });
    } catch (err) {
      pushToast({
        title: 'Authentication Failed',
        description: err instanceof Error ? err.message : 'Unable to reach backend /api/auth/login.',
        variant: 'ERROR',
      });
    } finally {
      setIsAuthenticating(false);
    }
  };

  const handleBackendLogout = async () => {
    await authService.logout();
    setHasToken(false);
    pushToast({
      title: 'Signed Out',
      description: 'JWT session tokens cleared from browser storage.',
      variant: 'INFO',
    });
  };

  const handleVerifyAuditLedger = async () => {
    setIsVerifyingAudit(true);
    try {
      const res = await authService.verifyAuditLedger();
      setAuditVerification(res);
      pushToast({
        title: res.valid ? 'Audit Hash Chain Verified' : 'Audit Integrity Violation',
        description: res.notice,
        variant: res.valid ? 'SUCCESS' : 'ERROR',
      });
    } catch (err) {
      pushToast({
        title: 'Audit Verification Error',
        description: err instanceof Error ? err.message : 'Could not verify audit ledger.',
        variant: 'ERROR',
      });
    } finally {
      setIsVerifyingAudit(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900">
          Workstation Settings &amp; Integrations
        </h1>
        <p className="mt-0.5 text-xs text-slate-500">
          Manage lender profile, inspect backend/AI endpoints, and review smart-contract readiness
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Lender Profile Form */}
        <form
          onSubmit={handleSaveProfile}
          className="rounded-lg border border-slate-200 bg-white p-5 shadow-2xs"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <UserCheck className="h-4 w-4 text-blue-700" />
              <h2 className="text-sm font-semibold text-slate-900">Lender Profile</h2>
            </div>
            <Badge variant="blue">ROLE: {lenderProfile.role}</Badge>
          </div>

          <div className="mt-4 space-y-3 text-xs">
            <div>
              <label htmlFor="lender-name" className="block font-semibold text-slate-700">
                Lender Name
              </label>
              <input
                id="lender-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="lender-title" className="block font-semibold text-slate-700">
                Desk Title
              </label>
              <input
                id="lender-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="lender-inst" className="block font-semibold text-slate-700">
                Institution Name
              </label>
              <input
                id="lender-inst"
                type="text"
                value={institutionName}
                onChange={(e) => setInstitutionName(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="mt-4 flex justify-end border-t border-slate-100 pt-3">
            <button
              type="submit"
              className="rounded-md bg-slate-900 px-4 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
            >
              Save Profile Changes
            </button>
          </div>
        </form>

        {/* Backend & AI Integration Status */}
        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Server className="h-4 w-4 text-blue-700" />
              <h2 className="text-sm font-semibold text-slate-900">
                API &amp; AI/ML Integration Status
              </h2>
            </div>
            <Badge variant={API_CONFIG.useMockData ? 'amber' : 'green'}>
              {API_CONFIG.useMockData ? 'Mock Service Mode' : 'Live API Mode'}
            </Badge>
          </div>

          <dl className="mt-4 space-y-3 text-xs">
            <div className="rounded-md border border-slate-100 bg-slate-50/70 p-3">
              <dt className="font-semibold text-slate-600">Backend API Base URL</dt>
              <dd className="mt-0.5 font-mono text-slate-900">{API_CONFIG.baseUrl}</dd>
            </div>
            <div className="rounded-md border border-slate-100 bg-slate-50/70 p-3">
              <dt className="font-semibold text-slate-600">AI / SHAP Service URL</dt>
              <dd className="mt-0.5 font-mono text-slate-900">{API_CONFIG.aiServiceUrl}</dd>
            </div>
          </dl>
        </div>

        {/* Blockchain & Wallet Integration Status */}
        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Blocks className="h-4 w-4 text-blue-700" />
              <h2 className="text-sm font-semibold text-slate-900">
                Smart Contract Integration Layer (ethers.js)
              </h2>
            </div>
            <Badge variant={contractReady ? 'green' : 'amber'}>
              {contractReady ? 'Contract Configured' : 'Placeholder Mode'}
            </Badge>
          </div>

          <dl className="mt-4 space-y-2.5 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <dt className="text-slate-500">Target Network</dt>
              <dd className="font-medium text-slate-900">
                {BLOCKCHAIN_NETWORK_CONFIG.chainName} (Chain ID: {BLOCKCHAIN_NETWORK_CONFIG.chainId})
              </dd>
            </div>
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <dt className="text-slate-500">Contract Address</dt>
              <dd className="font-mono text-slate-700">
                {LENDING_CONTRACT_ADDRESS || 'Not set (awaiting teammate)'}
              </dd>
            </div>
            <div className="flex items-center justify-between pb-1">
              <dt className="text-slate-500">Browser Wallet</dt>
              <dd className="font-mono text-[11px] text-slate-700">{walletStatus}</dd>
            </div>
          </dl>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
            <span className="text-[11px] text-slate-500">
              Configured in <code className="text-slate-700">src/integrations/blockchain/</code>
            </span>
            <button
              type="button"
              onClick={handleCheckWallet}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Wallet className="h-3.5 w-3.5" />
              Test Wallet Detection
            </button>
          </div>
        </div>

        {/* Demo Session Controls */}
        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <RefreshCw className="h-4 w-4 text-slate-700" />
            <h2 className="text-sm font-semibold text-slate-900">Demo Session Controls</h2>
          </div>

          <div className="mt-4">
            <button
              type="button"
              onClick={() => setResetModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-md border border-red-300 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-800 hover:bg-red-100"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Reset Demo Session Data
            </button>
          </div>
        </div>

        {/* Backend JWT Authentication */}
        <form
          onSubmit={handleBackendLogin}
          className="rounded-lg border border-slate-200 bg-white p-5 shadow-2xs"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-blue-700" />
              <h2 className="text-sm font-semibold text-slate-900">
                Spring Boot JWT Authentication
              </h2>
            </div>
            <Badge variant={hasToken ? 'green' : 'slate'}>
              {hasToken ? 'JWT Session Active' : 'Not Signed In'}
            </Badge>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
            <div>
              <label htmlFor="auth-email" className="block font-semibold text-slate-700">
                Lender Email
              </label>
              <input
                id="auth-email"
                type="email"
                value={authEmail}
                onChange={(e) => setAuthEmail(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="auth-password" className="block font-semibold text-slate-700">
                Password
              </label>
              <input
                id="auth-password"
                type="password"
                value={authPassword}
                onChange={(e) => setAuthPassword(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
            <span className="text-[11px] text-slate-500">
              Calls <code className="text-slate-700">POST /api/auth/login</code> when live mode is enabled
            </span>
            <div className="flex items-center gap-2">
              {hasToken && (
                <button
                  type="button"
                  onClick={handleBackendLogout}
                  className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Sign Out
                </button>
              )}
              <button
                type="submit"
                disabled={isAuthenticating}
                className="rounded-md bg-blue-700 px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
              >
                {isAuthenticating ? 'Signing In...' : 'Sign In to Backend'}
              </button>
            </div>
          </div>
        </form>

        {/* Audit Hash-Chain Integrity Verification */}
        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-blue-700" />
              <h2 className="text-sm font-semibold text-slate-900">
                Audit Ledger Integrity (SHA-256 Chain)
              </h2>
            </div>
            {auditVerification && (
              <Badge variant={auditVerification.valid ? 'green' : 'red'}>
                {auditVerification.valid ? 'Chain Valid' : 'Tamper Detected'}
              </Badge>
            )}
          </div>

          {auditVerification && (
            <div className="mt-3 rounded-md border border-slate-200 bg-slate-50 p-3 text-xs">
              <p className="font-medium text-slate-900">{auditVerification.notice}</p>
              <p className="mt-1 text-slate-500 tabular-nums">
                Events checked: {auditVerification.totalEventsChecked}
              </p>
            </div>
          )}

          <div className="mt-4">
            <button
              type="button"
              onClick={handleVerifyAuditLedger}
              disabled={isVerifyingAudit}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-blue-700" />
              {isVerifyingAudit ? 'Verifying...' : 'Verify Audit Hash Chain'}
            </button>
          </div>
        </div>
      </div>

      <ModalDialog
        open={resetModalOpen}
        onClose={() => setResetModalOpen(false)}
        title="Reset Demo Session Data?"
        subtitle="Restores all loan applications, decisions, disbursements, and repayments to defaults"
      >
        <div className="space-y-4 text-xs text-slate-600">
          <p>
            This will discard any simulated decisions, disbursements, or repayments recorded in
            this browser session.
          </p>
          <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
            <button
              type="button"
              onClick={() => setResetModalOpen(false)}
              className="rounded-md border border-slate-300 bg-white px-3.5 py-1.5 font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={async () => {
                await resetDemoSession();
                setResetModalOpen(false);
              }}
              className="rounded-md bg-red-700 px-4 py-1.5 font-semibold text-white hover:bg-red-800"
            >
              Confirm Reset
            </button>
          </div>
        </div>
      </ModalDialog>
    </div>
  );
}
