import { AlertCircle, CheckCircle2, MailCheck, ShieldCheck, UserPlus } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { authService } from '../services/authService';
import type { EmploymentType, UserRole } from '../types/borrower';

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('BORROWER');
  const [monthlyIncome, setMonthlyIncome] = useState('45000');
  const [employmentType, setEmploymentType] = useState<EmploymentType>('FULL_TIME');
  const [employerName, setEmployerName] = useState('Northstar Demo Corp');
  const [bankCode, setBankCode] = useState('');
  const [institutionName, setInstitutionName] = useState('');

  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpVerified, setOtpVerified] = useState(false);
  const [otpStatusMsg, setOtpStatusMsg] = useState<string | null>(null);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleEmailOrRoleChange = (nextEmail: string, nextRole: UserRole) => {
    setEmail(nextEmail);
    setRole(nextRole);
    setOtpSent(false);
    setOtpVerified(false);
    setOtpCode('');
    setOtpStatusMsg(null);
  };

  const handleSendOtp = async () => {
    setError(null);
    if (!email.trim()) {
      setError('Enter your email address first.');
      return;
    }
    setSendingOtp(true);
    try {
      const res = await authService.sendOtp(
        email.trim(),
        role,
        role === 'LENDER' ? bankCode.trim() : undefined
      );
      setOtpSent(true);
      setOtpVerified(false);
      setOtpStatusMsg(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send verification OTP.');
    } finally {
      setSendingOtp(false);
    }
  };

  const handleVerifyOtp = async () => {
    setError(null);
    if (!otpCode.trim()) {
      setError('Enter the 6-digit OTP code.');
      return;
    }
    setVerifyingOtp(true);
    try {
      await authService.verifyOtp(email.trim(), otpCode.trim());
      setOtpVerified(true);
    } catch (err) {
      setOtpVerified(false);
      setError(err instanceof Error ? err.message : 'OTP verification failed.');
    } finally {
      setVerifyingOtp(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!fullName.trim() || !email.trim() || password.length < 8) {
      setError('Name, valid email, and an 8+ character password are required.');
      return;
    }
    if (!otpVerified) {
      setError('Verify your email with a 6-digit OTP before creating an account.');
      return;
    }

    setSubmitting(true);
    try {
      await register({
        fullName: fullName.trim(),
        email: email.trim(),
        password,
        role,
        employmentType: role === 'BORROWER' ? employmentType : undefined,
        employerName: role === 'BORROWER' ? employerName.trim() || 'Synthetic Demo Corp' : undefined,
        monthlyIncome: role === 'BORROWER' ? Number(monthlyIncome) || 45000 : undefined,
        employmentLength: role === 'BORROWER' ? 24 : undefined,
        existingDebt: role === 'BORROWER' ? 5000 : undefined,
        institutionName: role === 'LENDER' ? institutionName.trim() || undefined : undefined,
        bankCode: role === 'LENDER' ? bankCode.trim() : undefined,
        otpCode: otpCode.trim(),
      });
      navigate('/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10">
      <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-md bg-slate-900 text-white">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900">Create Verified Account</h1>
            <p className="text-xs text-slate-500">VeriLend Smart Lending Platform</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-3.5 text-xs">
          {error && (
            <div className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 p-3 text-red-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="reg-name" className="block font-semibold text-slate-700">
                Full Name
              </label>
              <input
                id="reg-name"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Alex Morgan"
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="reg-role" className="block font-semibold text-slate-700">
                Role
              </label>
              <select
                id="reg-role"
                value={role}
                onChange={(e) => handleEmailOrRoleChange(email, e.target.value as UserRole)}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-2 text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                <option value="BORROWER">BORROWER</option>
                <option value="LENDER">LENDER</option>
              </select>
            </div>
          </div>

          {role === 'LENDER' && (
            <div className="grid grid-cols-2 gap-3 rounded-md border border-blue-200 bg-blue-50/60 p-3">
              <div>
                <label htmlFor="reg-bank-code" className="block font-semibold text-slate-700">
                  Bank License Code <span className="text-red-600">*</span>
                </label>
                <input
                  id="reg-bank-code"
                  type="text"
                  required
                  value={bankCode}
                  onChange={(e) => {
                    setBankCode(e.target.value);
                    setOtpSent(false);
                    setOtpVerified(false);
                  }}
                  placeholder="RBI-HDFC-001"
                  className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="reg-inst" className="block font-semibold text-slate-700">
                  Bank / Institution
                </label>
                <input
                  id="reg-inst"
                  type="text"
                  value={institutionName}
                  onChange={(e) => setInstitutionName(e.target.value)}
                  placeholder="HDFC Bank Ltd."
                  className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>
              <p className="col-span-2 text-[11px] text-slate-600">
                Requires official bank email + matching code (e.g. <code className="font-mono">@hdfcbank.com</code> / <code className="font-mono">RBI-HDFC-001</code>). Personal emails blocked.
              </p>
            </div>
          )}

          <div>
            <label htmlFor="reg-email" className="block font-semibold text-slate-700">
              {role === 'LENDER' ? 'Official Bank Email' : 'Email Address'}
            </label>
            <div className="mt-1 flex gap-2">
              <input
                id="reg-email"
                type="email"
                required
                value={email}
                onChange={(e) => handleEmailOrRoleChange(e.target.value, role)}
                placeholder={role === 'LENDER' ? 'officer@hdfcbank.com' : 'borrower@example.org'}
                className="flex-1 rounded-md border border-slate-300 px-3 py-2 text-slate-900 focus:border-blue-600 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleSendOtp}
                disabled={sendingOtp}
                className="shrink-0 rounded-md border border-blue-700 bg-blue-50 px-3 py-2 font-semibold text-blue-800 hover:bg-blue-100 disabled:opacity-50"
              >
                {sendingOtp ? 'Sending...' : otpSent ? 'Resend OTP' : 'Send OTP'}
              </button>
            </div>
          </div>

          {otpSent && (
            <div className="space-y-2 rounded-md border border-slate-200 bg-slate-50 p-3">
              {otpStatusMsg && !otpVerified && (
                <p className="text-[11px] font-medium text-blue-800">{otpStatusMsg}</p>
              )}

              {otpVerified ? (
                <div className="flex items-center gap-2 text-emerald-700 font-semibold">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Email OTP Verified</span>
                </div>
              ) : (
                <div className="flex gap-2">
                  <input
                    id="reg-otp"
                    type="text"
                    maxLength={6}
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value)}
                    placeholder="Enter 6-digit OTP"
                    className="flex-1 rounded-md border border-slate-300 bg-white px-3 py-1.5 font-mono text-slate-900 tracking-widest focus:border-blue-600 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleVerifyOtp}
                    disabled={verifyingOtp}
                    className="inline-flex items-center gap-1 rounded-md bg-slate-900 px-3 py-1.5 font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                  >
                    <MailCheck className="h-3.5 w-3.5" />
                    {verifyingOtp ? 'Checking...' : 'Verify OTP'}
                  </button>
                </div>
              )}
            </div>
          )}

          <div>
            <label htmlFor="reg-password" className="block font-semibold text-slate-700">
              Password (min 8 chars)
            </label>
            <input
              id="reg-password"
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>

          {role === 'BORROWER' && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="reg-income" className="block font-semibold text-slate-700">
                  Monthly Income (INR)
                </label>
                <input
                  id="reg-income"
                  type="number"
                  min="0"
                  value={monthlyIncome}
                  onChange={(e) => setMonthlyIncome(e.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="reg-emp-type" className="block font-semibold text-slate-700">
                  Employment Type
                </label>
                <select
                  id="reg-emp-type"
                  value={employmentType}
                  onChange={(e) => setEmploymentType(e.target.value as EmploymentType)}
                  className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-2 text-slate-900 focus:border-blue-600 focus:outline-none"
                >
                  <option value="FULL_TIME">Full Time</option>
                  <option value="SELF_EMPLOYED">Self Employed</option>
                  <option value="CONTRACT">Contract</option>
                  <option value="BUSINESS_OWNER">Business Owner</option>
                </select>
              </div>
              <div className="col-span-2">
                <label htmlFor="reg-employer" className="block font-semibold text-slate-700">
                  Employer (Synthetic)
                </label>
                <input
                  id="reg-employer"
                  type="text"
                  value={employerName}
                  onChange={(e) => setEmployerName(e.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || !otpVerified}
            className="mt-2 flex w-full items-center justify-center gap-2 rounded-md bg-blue-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
          >
            <UserPlus className="h-4 w-4" />
            {submitting ? 'Creating Account...' : 'Create Verified Account'}
          </button>
        </form>

        <p className="mt-4 text-center text-xs text-slate-500">
          Already registered?{' '}
          <Link to="/login" className="font-semibold text-blue-700 hover:underline">
            Sign in here
          </Link>
        </p>
      </div>
    </div>
  );
}
