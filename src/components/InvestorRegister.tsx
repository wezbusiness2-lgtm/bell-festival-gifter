import { useEffect, useMemo, useRef, useState } from 'react';
import { Bell, Eye, EyeOff } from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { CHRISTMAS_WISHES_IMAGE_URL } from '../data/funds';
import { AppView } from '../types/investment';
import { formatCurrency } from '../utils/finance';

interface InvestorRegisterProps {
  initialMode?: 'login' | 'register';
  onNavigate: (view: AppView) => void;
}

type AuthMode = 'login' | 'register' | 'reset';

export function InvestorRegister({
  initialMode = 'login',
  onNavigate,
}: InvestorRegisterProps) {
  const {
    activeInvestor,
    isAuthenticated,
    registerInvestor,
    signInInvestor,
    findInvestorByPhone,
    resetPasswordByPhone,
  } = usePlatform();

  const [mode, setMode] = useState<AuthMode>(initialMode);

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
  const [referralCode, setReferralCode] = useState('');
  const [password, setPassword] = useState('');
  const [verifyPassword, setVerifyPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showVerifyPassword, setShowVerifyPassword] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [registeredName, setRegisteredName] = useState<string | null>(null);
  const [registeredBalance, setRegisteredBalance] = useState<number | null>(null);
  const [wishesImgFailed, setWishesImgFailed] = useState(false);
  const authCardRef = useRef<HTMLDivElement | null>(null);

  const jumpToAuthMode = (targetMode: AuthMode) => {
    setMode(targetMode);
    setError(null);
    setResetSuccess(null);
    authCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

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
    setReferralCode('');
    setPassword('');
    setVerifyPassword('');
  };

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-6 sm:py-10 pb-24 lg:pb-20 space-y-8 sm:space-y-10">
      {!isAuthenticated && (
        <section
          aria-label="Bell Festival Gifter Christmas and New Year Wishes"
          className="relative overflow-hidden rounded-2xl border border-[#064E3B] bg-[#042F24] text-white shadow-sm"
        >
          {!wishesImgFailed ? (
            <img
              src={CHRISTMAS_WISHES_IMAGE_URL}
              alt="Golden Bell Festival bells with crimson and emerald ribbons and warm candlelight"
              referrerPolicy="no-referrer"
              draggable={false}
              onError={() => setWishesImgFailed(true)}
              className="absolute inset-0 w-full h-full object-cover object-right opacity-85"
            />
          ) : (
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-br from-[#042F24] via-[#064E3B] to-[#14532D] flex items-center justify-end pr-12 opacity-90"
            >
              <Bell className="w-28 h-28 text-[#FDE68A]/20" />
            </div>
          )}

          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-b from-[#042F24]/90 via-[#042F24]/82 to-[#042F24]/75 lg:bg-gradient-to-r lg:from-[#042F24]/98 lg:via-[#042F24]/85 lg:to-[#042F24]/20"
          />

          <div className="relative z-10 px-6 py-7 sm:px-10 sm:py-10 max-w-2xl space-y-4">
            <div className="flex items-center gap-2 text-xs font-medium tracking-wide text-[#FDE68A]">
              <span>Bell Festival Gifter</span>
              <span aria-hidden="true">·</span>
              <span>Christmas &amp; New Year Wishes</span>
            </div>

            <h2 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-semibold leading-[1.12] text-white [text-wrap:balance]">
              Wishing You a Merry Christmas &amp; a Prosperous New Year
            </h2>

            <p className="text-sm sm:text-[15px] leading-relaxed text-[#E2E8F0] max-w-xl">
              To every cherished Bell Festival Gifter investor: thank you for ringing in a season of
              shared growth with us. May your Christmas shine with warmth, peace, and celebration,
              and may the New Year bring steady daily returns, thriving referral teams, and lasting
              prosperity for you and your family.
            </p>

            <div className="pt-1 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => jumpToAuthMode('register')}
                className="min-h-[44px] px-5 py-2.5 rounded-lg bg-[#D97706] text-white text-xs sm:text-sm font-semibold hover:bg-[#B45309] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Register &amp; Claim UGX 3,000 Gift
              </button>
              <button
                type="button"
                onClick={() => jumpToAuthMode('login')}
                className="min-h-[44px] px-2 py-2 text-xs sm:text-sm font-semibold text-[#FDE68A] underline underline-offset-4 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Already registered? Log In
              </button>
            </div>
          </div>
        </section>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
        {/* Left: Editorial Onboarding & Access Context */}
        <div className="lg:col-span-5 space-y-6 pt-2">
          <div>
            <p className="text-xs font-medium text-[#B45309]">Investor Access &amp; Vault</p>
            <h1 className="font-display text-4xl font-semibold text-[#14171A] mt-1 leading-tight">
              {mode === 'login'
                ? 'Log in to your Investment Vault.'
                : mode === 'reset'
                ? 'Reset your password via phone.'
                : 'Open your Festival Investment Vault.'}
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[#5C626B]">
              {mode === 'login'
                ? 'Access your active VIP plans, track daily earnings, and manage deposits or withdrawals using your registered phone number and password.'
                : mode === 'reset'
                ? 'Enter the phone number linked to your investor profile to verify your account and set a new password automatically.'
                : 'Register an investor profile to activate VIP daily-yield plans, track portfolio growth, and invite referral team members.'}
            </p>
          </div>

          <div className="divide-y divide-[#E5E2DC] border-y border-[#E5E2DC]">
            <div className="py-4">
              <p className="text-sm font-semibold text-[#14171A]">
                01. Phone-Verified Log In
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[#5C626B]">
                Every investor profile is anchored to a registered phone number for quick sign-in
                and instant automatic password recovery.
              </p>
            </div>
            <div className="py-4">
              <p className="text-sm font-semibold text-[#14171A]">
                02. Registration Bonus &amp; Referrals
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[#5C626B]">
                New investor accounts receive an instant{' '}
                <span className="font-mono font-semibold text-[#064E3B] tabular-nums">
                  UGX 3,000
                </span>{' '}
                registration bonus and can link an invitation referral code at sign-up.
              </p>
            </div>
            <div className="py-4">
              <p className="text-sm font-semibold text-[#14171A]">
                03. Active Session
              </p>
              {isAuthenticated ? (
                <p className="mt-1 text-xs leading-relaxed text-[#5C626B]">
                  Signed in as{' '}
                  <span className="font-semibold text-[#14171A]">{activeInvestor.name}</span> (
                  <span className="font-mono text-[#064E3B] tabular-nums">
                    {formatCurrency(activeInvestor.cashBalance)}
                  </span>{' '}
                  available).
                </p>
              ) : (
                <p className="mt-1 text-xs leading-relaxed text-[#5C626B]">
                  No investor is currently signed in. Register a new investor account or log in with
                  your phone number.
                </p>
              )}
              <button
                type="button"
                onClick={() => onNavigate('admin')}
                className="mt-2.5 text-xs font-medium text-[#064E3B] underline underline-offset-4 hover:text-[#043B2C] cursor-pointer"
              >
                Platform Owner? Open Admin Portal
              </button>
            </div>
          </div>
        </div>

        {/* Right: Auth Workbench Card */}
        <div ref={authCardRef} className="lg:col-span-7 scroll-mt-20">
          <div className="bg-white border border-[#E5E2DC] rounded-xl p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5E2DC] pb-5 mb-6">
              <div className="inline-flex items-center gap-1 p-1 bg-[#F3F1EC] border border-[#E5E2DC] rounded-lg">
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError(null);
                  }}
                  className={`px-4 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    mode === 'login'
                      ? 'bg-white text-[#14171A] shadow-xs'
                      : 'text-[#5C626B] hover:text-[#14171A]'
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
                      ? 'bg-white text-[#14171A] shadow-xs'
                      : 'text-[#5C626B] hover:text-[#14171A]'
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
                      ? 'bg-white text-[#14171A] shadow-xs'
                      : 'text-[#5C626B] hover:text-[#14171A]'
                  }`}
                >
                  Reset Password
                </button>
              </div>
            </div>

            {registeredName && mode === 'register' && (
              <div
                role="status"
                className="mb-6 bg-[#ECFDF5] border border-[#A7F3D0] rounded-lg p-5 space-y-3"
              >
                <div>
                  <p className="text-xs font-semibold text-[#064E3B]">
                    Investor Account Registered &amp; Signed In
                  </p>
                  <p className="text-sm text-[#14171A] mt-1">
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
                    className="px-4 py-2 rounded-md bg-[#064E3B] text-white text-xs font-semibold hover:bg-[#043B2C] transition-colors cursor-pointer"
                  >
                    Open My Page
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('vip-plan')}
                    className="px-4 py-2 rounded-md border border-[#A7F3D0] bg-white text-xs font-semibold text-[#064E3B] hover:bg-[#F3F1EC] transition-colors cursor-pointer"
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
                    className="block text-xs font-medium text-[#14171A] mb-1.5"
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
                    className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#FAF9F6] border border-[#E5E2DC] rounded-md text-[#14171A] focus:outline-none focus:ring-2 focus:ring-[#064E3B]"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label
                      htmlFor="login-password"
                      className="block text-xs font-medium text-[#14171A]"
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
                      className="text-xs font-medium text-[#064E3B] underline underline-offset-4 hover:text-[#043B2C] cursor-pointer"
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
                      className="w-full pl-3.5 pr-10 py-2.5 text-sm bg-[#FAF9F6] border border-[#E5E2DC] rounded-md text-[#14171A] focus:outline-none focus:ring-2 focus:ring-[#064E3B]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPassword((p) => !p)}
                      aria-label={showLoginPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#5C626B] hover:text-[#14171A] cursor-pointer"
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

                <div className="pt-2 flex flex-wrap items-center justify-between gap-4 border-t border-[#E5E2DC]">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('register');
                      setError(null);
                    }}
                    className="text-xs font-medium text-[#5C626B] hover:text-[#14171A] underline underline-offset-4 cursor-pointer"
                  >
                    New investor? Create an account
                  </button>
                  <button
                    type="submit"
                    className="px-6 py-3 rounded-md bg-[#064E3B] text-white text-sm font-semibold hover:bg-[#043B2C] transition-colors cursor-pointer"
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
                    className="bg-[#ECFDF5] border border-[#A7F3D0] rounded-lg p-5 space-y-3"
                  >
                    <p className="text-xs font-semibold text-[#064E3B]">
                      Automatic Password Reset Complete
                    </p>
                    <p className="text-sm text-[#14171A]">{resetSuccess}</p>
                    <div className="flex flex-wrap gap-3">
                      <button
                        type="button"
                        onClick={() => onNavigate('my-page')}
                        className="px-4 py-2 rounded-md bg-[#064E3B] text-white text-xs font-semibold hover:bg-[#043B2C] transition-colors cursor-pointer"
                      >
                        Continue to My Page
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMode('login');
                          setError(null);
                        }}
                        className="px-4 py-2 rounded-md border border-[#A7F3D0] bg-white text-xs font-semibold text-[#064E3B] hover:bg-[#F3F1EC] transition-colors cursor-pointer"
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
                      className="block text-xs font-medium text-[#14171A] mb-1.5"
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
                      className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#FAF9F6] border border-[#E5E2DC] rounded-md text-[#14171A] focus:outline-none focus:ring-2 focus:ring-[#064E3B]"
                    />
                    {resetPhone.replace(/\D/g, '').length >= 7 && (
                      <p
                        className={`mt-1.5 text-xs ${
                          matchedResetAccount ? 'text-[#064E3B]' : 'text-[#B45309]'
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
                        className="block text-xs font-medium text-[#14171A] mb-1.5"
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
                          className="w-full pl-3.5 pr-10 py-2.5 text-sm bg-[#FAF9F6] border border-[#E5E2DC] rounded-md text-[#14171A] focus:outline-none focus:ring-2 focus:ring-[#064E3B]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowNewPassword((p) => !p)}
                          aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#5C626B] hover:text-[#14171A] cursor-pointer"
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
                        className="block text-xs font-medium text-[#14171A] mb-1.5"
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
                          className="w-full pl-3.5 pr-10 py-2.5 text-sm bg-[#FAF9F6] border border-[#E5E2DC] rounded-md text-[#14171A] focus:outline-none focus:ring-2 focus:ring-[#064E3B]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowVerifyNewPassword((p) => !p)}
                          aria-label={showVerifyNewPassword ? 'Hide password' : 'Show password'}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#5C626B] hover:text-[#14171A] cursor-pointer"
                        >
                          {showVerifyNewPassword ? (
                            <EyeOff className="w-4 h-4" />
                          ) : (
                            <Eye className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                      {resetPasswordsMatch && (
                        <p className="mt-1 text-[11px] text-[#064E3B]">Passwords match</p>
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

                  <div className="pt-2 flex flex-wrap items-center justify-between gap-4 border-t border-[#E5E2DC]">
                    <button
                      type="button"
                      onClick={() => {
                        setMode('login');
                        setError(null);
                      }}
                      className="text-xs font-medium text-[#5C626B] hover:text-[#14171A] underline underline-offset-4 cursor-pointer"
                    >
                      Remembered password? Back to Log In
                    </button>
                    <button
                      type="submit"
                      className="px-6 py-3 rounded-md bg-[#064E3B] text-white text-sm font-semibold hover:bg-[#043B2C] transition-colors cursor-pointer"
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
                      className="block text-xs font-medium text-[#14171A] mb-1.5"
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
                      className="w-full px-3.5 py-2.5 text-sm bg-[#FAF9F6] border border-[#E5E2DC] rounded-md text-[#14171A] focus:outline-none focus:ring-2 focus:ring-[#064E3B]"
                    />
                    <p className="mt-1 text-[11px] text-[#5C626B]">
                      3–32 characters (letters, numbers, dot, underscore)
                    </p>
                  </div>

                  <div>
                    <label
                      htmlFor="reg-phone"
                      className="block text-xs font-medium text-[#14171A] mb-1.5"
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
                      className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#FAF9F6] border border-[#E5E2DC] rounded-md text-[#14171A] focus:outline-none focus:ring-2 focus:ring-[#064E3B]"
                    />
                    <p className="mt-1 text-[11px] text-[#5C626B]">
                      Used for log in &amp; automatic password recovery
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="reg-email"
                      className="block text-xs font-medium text-[#14171A] mb-1.5"
                    >
                      Email <span className="text-[#5C626B] font-normal">(Optional)</span>
                    </label>
                    <input
                      id="reg-email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="investor@example.com"
                      className="w-full px-3.5 py-2.5 text-sm bg-[#FAF9F6] border border-[#E5E2DC] rounded-md text-[#14171A] focus:outline-none focus:ring-2 focus:ring-[#064E3B]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="reg-referral"
                      className="block text-xs font-medium text-[#14171A] mb-1.5"
                    >
                      Referral Code <span className="text-[#5C626B] font-normal">(Optional)</span>
                    </label>
                    <input
                      id="reg-referral"
                      type="text"
                      value={referralCode}
                      onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
                      placeholder="e.g. BELL2026"
                      className="w-full px-3.5 py-2.5 text-sm font-mono uppercase bg-[#FAF9F6] border border-[#E5E2DC] rounded-md text-[#14171A] focus:outline-none focus:ring-2 focus:ring-[#064E3B]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="reg-password"
                      className="block text-xs font-medium text-[#14171A] mb-1.5"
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
                        className="w-full pl-3.5 pr-10 py-2.5 text-sm bg-[#FAF9F6] border border-[#E5E2DC] rounded-md text-[#14171A] focus:outline-none focus:ring-2 focus:ring-[#064E3B]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((p) => !p)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#5C626B] hover:text-[#14171A] cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="reg-verify-password"
                      className="block text-xs font-medium text-[#14171A] mb-1.5"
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
                        className="w-full pl-3.5 pr-10 py-2.5 text-sm bg-[#FAF9F6] border border-[#E5E2DC] rounded-md text-[#14171A] focus:outline-none focus:ring-2 focus:ring-[#064E3B]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowVerifyPassword((p) => !p)}
                        aria-label={showVerifyPassword ? 'Hide verified password' : 'Show verified password'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#5C626B] hover:text-[#14171A] cursor-pointer"
                      >
                        {showVerifyPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                    {passwordsMatch && (
                      <p className="mt-1 text-[11px] text-[#064E3B]">Passwords match</p>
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

                <div className="pt-2 flex flex-wrap items-center justify-between gap-4 border-t border-[#E5E2DC]">
                  <p className="text-xs text-[#5C626B]">
                    Registration bonus:{' '}
                    <span className="font-mono font-semibold text-[#064E3B] tabular-nums">
                      UGX 3,000
                    </span>
                    {referralCode.trim() ? ' · Referral linked' : ''}
                  </p>
                  <button
                    type="submit"
                    className="px-6 py-3 rounded-md bg-[#064E3B] text-white text-sm font-semibold hover:bg-[#043B2C] transition-colors cursor-pointer"
                  >
                    Create Investor Account
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
