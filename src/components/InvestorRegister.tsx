import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Eye, EyeOff, LogOut, ShieldCheck } from 'lucide-react';
import { DEFAULT_PLATFORM_REFERRAL_CODE, usePlatform } from '../context/PlatformContext';
import { AppView } from '../types/investment';
import { formatCurrency } from '../utils/finance';

const PENDING_REF_STORAGE_KEY = 'bfg_pending_ref_code';

function resolveAutoReferralCode(): string {
  if (typeof window !== 'undefined') {
    try {
      const params = new URLSearchParams(window.location.search);
      const urlRef = (params.get('ref') || params.get('referral') || '').trim().toUpperCase();
      if (/^[A-Z0-9_-]{3,24}$/.test(urlRef)) {
        window.sessionStorage.setItem(PENDING_REF_STORAGE_KEY, urlRef);
        return urlRef;
      }
      const savedRef = (window.sessionStorage.getItem(PENDING_REF_STORAGE_KEY) || '')
        .trim()
        .toUpperCase();
      if (/^[A-Z0-9_-]{3,24}$/.test(savedRef)) {
        return savedRef;
      }
    } catch {
      // Ignore storage access failures
    }
  }
  return DEFAULT_PLATFORM_REFERRAL_CODE;
}

interface InvestorRegisterProps {
  initialMode?: 'login' | 'register';
  onNavigate: (view: AppView) => void;
}

type AuthMode = 'login' | 'register' | 'reset';

export function InvestorRegister({
  initialMode = 'register',
  onNavigate,
}: InvestorRegisterProps) {
  const {
    authReady,
    firebaseUser,
    isFirebaseSignedIn,
    signInWithGoogle,
    signOutFirebase,
    registerInvestor,
    signInInvestor,
    findInvestorByPhone,
    findInvestorByReferralCode,
    resetPasswordByPhone,
  } = usePlatform();

  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [googleError, setGoogleError] = useState<string | null>(null);

  useEffect(() => {
    setMode(initialMode);
    setError(null);
    setResetSuccess(null);
  }, [initialMode]);

  // Log In form fields
  const [loginPhone, setLoginPhone] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);

  // Automatic Phone Password Reset fields
  const [resetPhone, setResetPhone] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [verifyNewPassword, setVerifyNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showVerifyNewPassword, setShowVerifyNewPassword] = useState(false);
  const [resetSuccess, setResetSuccess] = useState<string | null>(null);

  // Registration form fields
  const [username, setUsername] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [email, setEmail] = useState('');
  const [referralCode, setReferralCode] = useState<string>(resolveAutoReferralCode);
  const [password, setPassword] = useState('');
  const [verifyPassword, setVerifyPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showVerifyPassword, setShowVerifyPassword] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [registeredName, setRegisteredName] = useState<string | null>(null);
  const [registeredBalance, setRegisteredBalance] = useState<number | null>(null);

  const matchedSponsor = useMemo(
    () => findInvestorByReferralCode(referralCode),
    [findInvestorByReferralCode, referralCode]
  );

  const matchedResetAccount = useMemo(
    () => findInvestorByPhone(resetPhone),
    [findInvestorByPhone, resetPhone]
  );

  const passwordsMatch =
    verifyPassword.length > 0 && password.length > 0 && password === verifyPassword;
  const passwordsMismatch = verifyPassword.length > 0 && password !== verifyPassword;

  const resetPasswordsMatch =
    verifyNewPassword.length > 0 && newPassword.length > 0 && newPassword === verifyNewPassword;
  const resetPasswordsMismatch =
    verifyNewPassword.length > 0 && newPassword !== verifyNewPassword;

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const res = signInInvestor(loginPhone, loginPassword);
    if (!res.ok) {
      setError(res.error ?? 'Could not log in.');
      return;
    }

    onNavigate('my-page');
  };

  const handleResetSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setResetSuccess(null);

    const res = resetPasswordByPhone(resetPhone, newPassword, verifyNewPassword);
    if (!res.ok || !res.data) {
      setError(res.error ?? 'Could not reset password.');
      return;
    }

    setResetSuccess(
      `Password reset automatically for @${res.data.username} (${res.data.phoneNumber}). You are now signed in.`
    );
    setLoginPhone(res.data.phoneNumber);
    setNewPassword('');
    setVerifyNewPassword('');
  };

  const handleRegisterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const res = registerInvestor({
      username,
      phoneNumber,
      email,
      referralCode,
      password,
      verifyPassword,
    });

    if (!res.ok || !res.data) {
      setError(res.error ?? 'Registration could not be completed.');
      return;
    }

    setRegisteredName(res.data.username);
    setRegisteredBalance(res.data.cashBalance);
    setUsername('');
    setPhoneNumber('');
    setEmail('');
    setReferralCode(resolveAutoReferralCode());
    setPassword('');
    setVerifyPassword('');
  };

  const handleGoogleConnect = async () => {
    setGoogleError(null);
    setError(null);
    setGoogleLoading(true);
    const res = await signInWithGoogle();
    setGoogleLoading(false);
    if (!res.ok) {
      setGoogleError(res.error ?? 'Could not sign in with Google.');
    } else if (res.data?.email && !email) {
      setEmail(res.data.email);
    }
  };

  return (
    <div className="max-w-xl mx-auto px-4 sm:px-6 py-6 sm:py-10 pb-24 lg:pb-20">
      <div className="bg-white border border-[#93C5FD] rounded-2xl p-6 sm:p-8 shadow-sm">
        <div className="mb-5">
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#1E3A8A] leading-tight">
            {mode === 'login'
              ? 'Log In'
              : mode === 'reset'
              ? 'Reset Password'
              : 'Create Account'}
          </h1>
          <p className="mt-1 text-xs text-[#475569]">
            Bell Festival Gifter — Seasonal VIP yield plans, digital gift vaults, and daily rewards.
          </p>
        </div>

        {/* Firebase Auth Session Verification */}
        <div className="mb-6 rounded-xl border border-[#93C5FD] bg-[#EFF6FF] p-4 space-y-3">
          {!authReady ? (
            <p className="text-xs font-medium text-[#1E3A8A]">Checking Firebase session…</p>
          ) : isFirebaseSignedIn && firebaseUser ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <CheckCircle2 className="w-5 h-5 text-[#2563EB] shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#1E3A8A]">
                    Verified Firebase Auth Session
                  </p>
                  <p className="text-xs text-[#475569] truncate">
                    {firebaseUser.email ?? firebaseUser.uid}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void signOutFirebase()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#93C5FD] bg-white text-xs font-semibold text-[#1D4ED8] hover:bg-[#DBEAFE] transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                Switch Google
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="w-5 h-5 text-[#2563EB] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="text-xs font-semibold text-[#1E3A8A]">
                    Step 1: Verify with Google (Firebase Auth)
                  </p>
                  <p className="text-xs text-[#475569] mt-0.5 leading-relaxed">
                    Sign in with Google first to authorize secure account writes for registration,
                    deposits, VIP plans, and withdrawals.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void handleGoogleConnect()}
                disabled={googleLoading}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#2563EB] text-white text-sm font-semibold hover:bg-[#1D4ED8] disabled:opacity-60 transition-colors cursor-pointer"
              >
                {googleLoading ? 'Connecting Google Account…' : 'Continue with Google'}
              </button>
              {googleError && (
                <p
                  role="alert"
                  className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg p-2.5"
                >
                  {googleError}
                </p>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#BFDBFE] pb-5 mb-6">
          <div className="inline-flex items-center gap-1 p-1 bg-[#EFF6FF] border border-[#BFDBFE] rounded-lg">
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError(null);
                  }}
                  className={`px-4 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    mode === 'login'
                      ? 'bg-white text-[#0F172A] shadow-xs'
                      : 'text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  Log In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setError(null);
                  }}
                  className={`px-4 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    mode === 'register'
                      ? 'bg-white text-[#0F172A] shadow-xs'
                      : 'text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  Register
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('reset');
                    setError(null);
                    setResetSuccess(null);
                  }}
                  className={`px-4 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    mode === 'reset'
                      ? 'bg-white text-[#0F172A] shadow-xs'
                      : 'text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  Reset Password
                </button>
              </div>
            </div>

            {registeredName && mode === 'register' && (
              <div
                role="status"
                className="mb-6 bg-[#EFF6FF] border border-[#93C5FD] rounded-lg p-5 space-y-3"
              >
                <div>
                  <p className="text-xs font-semibold text-[#1D4ED8]">
                    Investor Account Registered &amp; Signed In
                  </p>
                  <p className="text-sm text-[#0F172A] mt-1">
                    Welcome, <span className="font-semibold">{registeredName}</span>. Your account is
                    credited with a{' '}
                    <span className="font-mono font-semibold tabular-nums">
                      {formatCurrency(registeredBalance ?? 3000)}
                    </span>{' '}
                    registration bonus.
                  </p>
                </div>
                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => onNavigate('my-page')}
                    className="px-4 py-2 rounded-md bg-[#2563EB] text-white text-xs font-semibold hover:bg-[#1D4ED8] transition-colors cursor-pointer"
                  >
                    Open My Page
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('vip-plan')}
                    className="px-4 py-2 rounded-md border border-[#93C5FD] bg-white text-xs font-semibold text-[#1D4ED8] hover:bg-[#DBEAFE] transition-colors cursor-pointer"
                  >
                    Explore VIP Plans
                  </button>
                </div>
              </div>
            )}

            {/* MODE 1: LOG IN (Phone number + Password + Forgot Password link) */}
            {mode === 'login' && (
              <form onSubmit={handleLoginSubmit} className="space-y-5" noValidate>
                <div>
                  <label
                    htmlFor="login-phone"
                    className="block text-xs font-medium text-[#0F172A] mb-1.5"
                  >
                    Phone Number
                  </label>
                  <input
                    id="login-phone"
                    type="tel"
                    required
                    autoComplete="tel"
                    value={loginPhone}
                    onChange={(e) => setLoginPhone(e.target.value)}
                    placeholder="e.g. 0772 000 000"
                    className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#EFF6FF]/60 border border-[#BFDBFE] rounded-md text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label
                      htmlFor="login-password"
                      className="block text-xs font-medium text-[#0F172A]"
                    >
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setResetPhone(loginPhone);
                        setError(null);
                        setResetSuccess(null);
                        setMode('reset');
                      }}
                      className="text-xs font-medium text-[#2563EB] underline underline-offset-4 hover:text-[#1D4ED8] cursor-pointer"
                    >
                      Forgot password? Reset with phone number
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      id="login-password"
                      type={showLoginPassword ? 'text' : 'password'}
                      required
                      autoComplete="current-password"
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full pl-3.5 pr-10 py-2.5 text-sm bg-[#EFF6FF]/60 border border-[#BFDBFE] rounded-md text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPassword((p) => !p)}
                      aria-label={showLoginPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#475569] hover:text-[#0F172A] cursor-pointer"
                    >
                      {showLoginPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                {error && (
                  <p
                    role="alert"
                    className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-md p-3"
                  >
                    {error}
                  </p>
                )}

                <div className="pt-2 flex flex-wrap items-center justify-between gap-4 border-t border-[#BFDBFE]">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('register');
                      setError(null);
                    }}
                    className="text-xs font-medium text-[#475569] hover:text-[#1E3A8A] underline underline-offset-4 cursor-pointer"
                  >
                    New investor? Create an account
                  </button>
                  <button
                    type="submit"
                    className="px-6 py-3 rounded-md bg-[#2563EB] text-white text-sm font-semibold hover:bg-[#1D4ED8] transition-colors cursor-pointer"
                  >
                    Log In to Vault
                  </button>
                </div>
              </form>
            )}

            {/* MODE 2: AUTOMATIC PASSWORD RESET WITH REGISTERED PHONE NUMBER */}
            {mode === 'reset' && (
              <div className="space-y-5">
                {resetSuccess && (
                  <div
                    role="status"
                    className="bg-[#EFF6FF] border border-[#93C5FD] rounded-lg p-5 space-y-3"
                  >
                    <p className="text-xs font-semibold text-[#1D4ED8]">
                      Automatic Password Reset Complete
                    </p>
                    <p className="text-sm text-[#0F172A]">{resetSuccess}</p>
                    <div className="flex flex-wrap gap-3">
                      <button
                        type="button"
                        onClick={() => onNavigate('my-page')}
                        className="px-4 py-2 rounded-md bg-[#2563EB] text-white text-xs font-semibold hover:bg-[#1D4ED8] transition-colors cursor-pointer"
                      >
                        Continue to My Page
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMode('login');
                          setError(null);
                        }}
                        className="px-4 py-2 rounded-md border border-[#93C5FD] bg-white text-xs font-semibold text-[#1D4ED8] hover:bg-[#DBEAFE] transition-colors cursor-pointer"
                      >
                        Back to Log In
                      </button>
                    </div>
                  </div>
                )}

                <form onSubmit={handleResetSubmit} className="space-y-5" noValidate>
                  <div>
                    <label
                      htmlFor="reset-phone"
                      className="block text-xs font-medium text-[#0F172A] mb-1.5"
                    >
                      Registered Phone Number
                    </label>
                    <input
                      id="reset-phone"
                      type="tel"
                      required
                      autoComplete="tel"
                      value={resetPhone}
                      onChange={(e) => setResetPhone(e.target.value)}
                      placeholder="Enter the phone number on your account"
                      className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#EFF6FF]/60 border border-[#BFDBFE] rounded-md text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                    />
                    {resetPhone.replace(/\D/g, '').length >= 7 && (
                      <p
                        className={`mt-1.5 text-xs ${
                          matchedResetAccount ? 'text-[#2563EB]' : 'text-[#B45309]'
                        }`}
                      >
                        {matchedResetAccount
                          ? `Verified registered investor: ${matchedResetAccount.name} (@${matchedResetAccount.username})`
                          : 'No registered investor matches that phone number yet.'}
                      </p>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="reset-new-password"
                        className="block text-xs font-medium text-[#0F172A] mb-1.5"
                      >
                        New Password
                      </label>
                      <div className="relative">
                        <input
                          id="reset-new-password"
                          type={showNewPassword ? 'text' : 'password'}
                          required
                          autoComplete="new-password"
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          placeholder="Minimum 8 characters"
                          className="w-full pl-3.5 pr-10 py-2.5 text-sm bg-[#EFF6FF]/60 border border-[#BFDBFE] rounded-md text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowNewPassword((p) => !p)}
                          aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#475569] hover:text-[#0F172A] cursor-pointer"
                        >
                          {showNewPassword ? (
                            <EyeOff className="w-4 h-4" />
                          ) : (
                            <Eye className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="reset-verify-password"
                        className="block text-xs font-medium text-[#0F172A] mb-1.5"
                      >
                        Verify New Password
                      </label>
                      <div className="relative">
                        <input
                          id="reset-verify-password"
                          type={showVerifyNewPassword ? 'text' : 'password'}
                          required
                          autoComplete="new-password"
                          value={verifyNewPassword}
                          onChange={(e) => setVerifyNewPassword(e.target.value)}
                          placeholder="Re-enter new password"
                          className="w-full pl-3.5 pr-10 py-2.5 text-sm bg-[#EFF6FF]/60 border border-[#BFDBFE] rounded-md text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowVerifyNewPassword((p) => !p)}
                          aria-label={showVerifyNewPassword ? 'Hide password' : 'Show password'}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#475569] hover:text-[#0F172A] cursor-pointer"
                        >
                          {showVerifyNewPassword ? (
                            <EyeOff className="w-4 h-4" />
                          ) : (
                            <Eye className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                      {resetPasswordsMatch && (
                        <p className="mt-1 text-[11px] text-[#2563EB]">Passwords match</p>
                      )}
                      {resetPasswordsMismatch && (
                        <p className="mt-1 text-[11px] text-[#B91C1C]">Passwords do not match</p>
                      )}
                    </div>
                  </div>

                  {error && (
                    <p
                      role="alert"
                      className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-md p-3"
                    >
                      {error}
                    </p>
                  )}

                  <div className="pt-2 flex flex-wrap items-center justify-between gap-4 border-t border-[#BFDBFE]">
                    <button
                      type="button"
                      onClick={() => {
                        setMode('login');
                        setError(null);
                      }}
                      className="text-xs font-medium text-[#475569] hover:text-[#1E3A8A] underline underline-offset-4 cursor-pointer"
                    >
                      Remembered password? Back to Log In
                    </button>
                    <button
                      type="submit"
                      className="px-6 py-3 rounded-md bg-[#2563EB] text-white text-sm font-semibold hover:bg-[#1D4ED8] transition-colors cursor-pointer"
                    >
                      Reset Password Automatically
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* MODE 3: INVESTOR REGISTRATION */}
            {mode === 'register' && (
              <form onSubmit={handleRegisterSubmit} className="space-y-5" noValidate>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="reg-username"
                      className="block text-xs font-medium text-[#0F172A] mb-1.5"
                    >
                      Username <span className="text-[#B45309]">*</span>
                    </label>
                    <input
                      id="reg-username"
                      type="text"
                      required
                      autoComplete="username"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="e.g. clara_bell"
                      className="w-full px-3.5 py-2.5 text-sm bg-[#EFF6FF]/60 border border-[#BFDBFE] rounded-md text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                    />
                    <p className="mt-1 text-[11px] text-[#475569]">
                      3–32 characters (letters, numbers, dot, underscore)
                    </p>
                  </div>

                  <div>
                    <label
                      htmlFor="reg-phone"
                      className="block text-xs font-medium text-[#0F172A] mb-1.5"
                    >
                      Phone Number <span className="text-[#B45309]">*</span>
                    </label>
                    <input
                      id="reg-phone"
                      type="tel"
                      required
                      autoComplete="tel"
                      value={phoneNumber}
                      onChange={(e) => setPhoneNumber(e.target.value)}
                      placeholder="e.g. 0772 000 000"
                      className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#EFF6FF]/60 border border-[#BFDBFE] rounded-md text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                    />
                    <p className="mt-1 text-[11px] text-[#475569]">
                      Used for log in &amp; automatic password recovery
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="reg-email"
                      className="block text-xs font-medium text-[#0F172A] mb-1.5"
                    >
                      Email <span className="text-[#475569] font-normal">(Optional)</span>
                    </label>
                    <input
                      id="reg-email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="investor@example.com"
                      className="w-full px-3.5 py-2.5 text-sm bg-[#EFF6FF]/60 border border-[#BFDBFE] rounded-md text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="reg-referral"
                      className="block text-xs font-medium text-[#0F172A] mb-1.5"
                    >
                      Referral Code <span className="text-[#B45309]">*</span>
                    </label>
                    <input
                      id="reg-referral"
                      type="text"
                      required
                      value={referralCode}
                      onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
                      placeholder={DEFAULT_PLATFORM_REFERRAL_CODE}
                      className="w-full px-3.5 py-2.5 text-sm font-mono uppercase bg-[#EFF6FF]/60 border border-[#BFDBFE] rounded-md text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                    />
                    <p className="mt-1 text-[11px] text-[#475569]">
                      {matchedSponsor
                        ? `Sponsor: ${matchedSponsor.name} (${matchedSponsor.myReferralCode})`
                        : 'Compulsory · Auto-filled from invite link or official sponsor'}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="reg-password"
                      className="block text-xs font-medium text-[#0F172A] mb-1.5"
                    >
                      Password <span className="text-[#B45309]">*</span>
                    </label>
                    <div className="relative">
                      <input
                        id="reg-password"
                        type={showPassword ? 'text' : 'password'}
                        required
                        autoComplete="new-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Minimum 8 characters"
                        className="w-full pl-3.5 pr-10 py-2.5 text-sm bg-[#EFF6FF]/60 border border-[#BFDBFE] rounded-md text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((p) => !p)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#475569] hover:text-[#0F172A] cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="reg-verify-password"
                      className="block text-xs font-medium text-[#0F172A] mb-1.5"
                    >
                      Verify Password <span className="text-[#B45309]">*</span>
                    </label>
                    <div className="relative">
                      <input
                        id="reg-verify-password"
                        type={showVerifyPassword ? 'text' : 'password'}
                        required
                        autoComplete="new-password"
                        value={verifyPassword}
                        onChange={(e) => setVerifyPassword(e.target.value)}
                        placeholder="Re-enter password"
                        className="w-full pl-3.5 pr-10 py-2.5 text-sm bg-[#EFF6FF]/60 border border-[#BFDBFE] rounded-md text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowVerifyPassword((p) => !p)}
                        aria-label={showVerifyPassword ? 'Hide verified password' : 'Show verified password'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#475569] hover:text-[#0F172A] cursor-pointer"
                      >
                        {showVerifyPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                    {passwordsMatch && (
                      <p className="mt-1 text-[11px] text-[#2563EB]">Passwords match</p>
                    )}
                    {passwordsMismatch && (
                      <p className="mt-1 text-[11px] text-[#B91C1C]">Passwords do not match</p>
                    )}
                  </div>
                </div>

                {error && (
                  <p
                    role="alert"
                    className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-md p-3"
                  >
                    {error}
                  </p>
                )}

                <div className="pt-2 flex flex-wrap items-center justify-between gap-4 border-t border-[#BFDBFE]">
                  <p className="text-xs text-[#475569]">
                    Registration bonus:{' '}
                    <span className="font-mono font-semibold text-[#2563EB] tabular-nums">
                      UGX 3,000
                    </span>
                    {referralCode.trim() ? ' · Referral linked' : ''}
                  </p>
                  <button
                    type="submit"
                    className="px-6 py-3 rounded-md bg-[#2563EB] text-white text-sm font-semibold hover:bg-[#1D4ED8] transition-colors cursor-pointer"
                  >
                    Create Investor Account
                  </button>
                </div>
              </form>
            )}
      </div>
    </div>
  );
}
