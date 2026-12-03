import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Bell,
  Calendar,
  CalendarCheck,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Eye,
  EyeOff,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react';
import { HERO_IMAGE_URL } from '../data/funds';
import { PesaJetCollectionInitResult, PesaJetProvider, usePlatform } from '../context/PlatformContext';
import { AppView } from '../types/investment';
import {
  WITHDRAW_TAX_RATE,
  formatCurrency,
  formatShortDate,
  getUgandaTimeInfo,
  getWithdrawalWindowStatus,
} from '../utils/finance';
import { OfficialGroupModal } from './OfficialGroupModal';

interface MyPageViewProps {
  onNavigate: (view: AppView) => void;
}

const DEPOSIT_CHANNELS = [
  {
    id: 'mtn',
    network: 'MTN',
    label: 'MTN Mobile Money',
    number: '0763369392',
    accountName: 'AKERA ROGERS',
    accentBg: 'bg-[#FEF9C3]',
    accentText: 'text-[#854D0E]',
    accentBorder: 'border-[#FDE047]',
  },
  {
    id: 'airtel',
    network: 'AIRTEL',
    label: 'Airtel Money',
    number: '0749494576',
    accountName: 'LANGOL DENISH OMONDI',
    accentBg: 'bg-[#FEE2E2]',
    accentText: 'text-[#991B1B]',
    accentBorder: 'border-[#FCA5A5]',
  },
] as const;

function getVipDayProgress(acquiredAt: string, durationDays = 90, daysCredited?: number) {
  if (typeof daysCredited === 'number') {
    const paidDays = Math.min(durationDays, Math.max(0, daysCredited));
    const remainingDays = Math.max(0, durationDays - paidDays);
    const progressPercent = Math.min(100, Math.round((paidDays / durationDays) * 100));
    return { paidDays, remainingDays, progressPercent };
  }
  const startMs = new Date(acquiredAt).getTime();
  if (Number.isNaN(startMs)) {
    return { paidDays: 0, remainingDays: durationDays, progressPercent: 0 };
  }
  const elapsedDays = Math.max(0, Math.floor((Date.now() - startMs) / (1000 * 60 * 60 * 24)));
  const paidDays = Math.min(durationDays, elapsedDays);
  const remainingDays = Math.max(0, durationDays - paidDays);
  const progressPercent = Math.min(100, Math.round((paidDays / durationDays) * 100));
  return { paidDays, remainingDays, progressPercent };
}

export function MyPageView({ onNavigate }: MyPageViewProps) {
  const {
    activeInvestor,
    isAuthenticated,
    activeHoldings,
    activeTransactions,
    canCheckInToday,
    dailyCheckInAmount,
    hasActiveBell,
    isWithdrawalAccountBound,
    todayWithdrawCount,
    maxDailyWithdrawals,
    justLoggedIn,
    clearJustLoggedIn,
    performDailyCheckIn,
    depositCash,
    autoWithdrawCash,
    pesajetConfig,
    initiatePesaJetDeposit,
    checkPesaJetDepositStatus,
  } = usePlatform();

  const [bannerImgFailed, setBannerImgFailed] = useState(false);
  const [bellExpanded, setBellExpanded] = useState(false);
  const [officialGroupOpen, setOfficialGroupOpen] = useState(false);
  const [checkInMessage, setCheckInMessage] = useState<string | null>(null);
  const [checkInError, setCheckInError] = useState<string | null>(null);

  useEffect(() => {
    if (justLoggedIn) {
      setOfficialGroupOpen(true);
      clearJustLoggedIn();
    }
  }, [justLoggedIn, clearJustLoggedIn]);

  // Deposit / Withdraw sheet state
  const [modalMode, setModalMode] = useState<'deposit' | 'withdraw' | null>(null);
  const [depositChannelMode, setDepositChannelMode] = useState<'auto' | 'manual'>('auto');
  const [autoProvider, setAutoProvider] = useState<'auto' | PesaJetProvider>('auto');
  const [withdrawProvider, setWithdrawProvider] = useState<'auto' | PesaJetProvider>('auto');
  const [withdrawSubmitting, setWithdrawSubmitting] = useState(false);
  const [autoSubmitting, setAutoSubmitting] = useState(false);
  const [activeAutoTx, setActiveAutoTx] = useState<PesaJetCollectionInitResult | null>(null);
  const [autoStatusLabel, setAutoStatusLabel] = useState<string>('PENDING');
  const [amountInput, setAmountInput] = useState<number>(10000);
  const [methodOrDest, setMethodOrDest] = useState<string>(
    'MTN 0763369392 (AKERA ROGERS)'
  );
  const [senderPhone, setSenderPhone] = useState<string>(activeInvestor.phoneNumber);
  const [transactionIdInput, setTransactionIdInput] = useState<string>('');
  const [withdrawPasswordInput, setWithdrawPasswordInput] = useState<string>('');
  const [showWithdrawPassword, setShowWithdrawPassword] = useState(false);
  const [copiedDepositId, setCopiedDepositId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  const [clockNow, setClockNow] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setClockNow(new Date()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  const ugandaTime = getUgandaTimeInfo(clockNow);
  const withdrawalWindow = getWithdrawalWindowStatus(clockNow);
  const safeWithdrawAmount = Number.isFinite(amountInput) && amountInput > 0 ? amountInput : 0;
  const withdrawTaxAmount = Math.round(safeWithdrawAmount * WITHDRAW_TAX_RATE);
  const withdrawNetAmount = Math.max(0, safeWithdrawAmount - withdrawTaxAmount);

  const pollPesaJetOnce = async (tx: PesaJetCollectionInitResult) => {
    const statusRes = await checkPesaJetDepositStatus(tx.transactionId);
    if (!statusRes.ok || !statusRes.data) return;
    const nextStatus = statusRes.data.status;
    setAutoStatusLabel(nextStatus);
    if (nextStatus === 'COMPLETED') {
      setActionError(null);
      setActionSuccess(
        `Payment confirmed! ${formatCurrency(tx.amount)} has been added to your Account Balance.`
      );
      setActiveAutoTx(null);
    } else if (nextStatus === 'FAILED' || nextStatus === 'EXPIRED') {
      setActionSuccess(null);
      setActionError(
        statusRes.data.failureReason ||
          `Mobile Money payment ${nextStatus.toLowerCase()}. Please try again.`
      );
      setActiveAutoTx(null);
    }
  };

  useEffect(() => {
    if (modalMode !== 'deposit' || !activeAutoTx) return;
    const timer = window.setInterval(() => {
      void pollPesaJetOnce(activeAutoTx);
    }, 3000);
    return () => window.clearInterval(timer);
  }, [modalMode, activeAutoTx]);

  const openModal = (type: 'deposit' | 'withdraw') => {
    setModalMode(type);
    setDepositChannelMode(pesajetConfig.loaded && !pesajetConfig.configured ? 'manual' : 'auto');
    setAutoProvider('auto');
    setWithdrawProvider('auto');
    setWithdrawSubmitting(false);
    setAutoSubmitting(false);
    setActiveAutoTx(null);
    setAutoStatusLabel('PENDING');
    setAmountInput(type === 'deposit' ? 10000 : 5000);
    setMethodOrDest(
      type === 'deposit'
        ? 'MTN 0763369392 (AKERA ROGERS)'
        : activeInvestor.boundPhoneNumber || activeInvestor.phoneNumber
    );
    setSenderPhone(activeInvestor.phoneNumber);
    setTransactionIdInput('');
    setWithdrawPasswordInput('');
    setShowWithdrawPassword(false);
    setCopiedDepositId(null);
    setActionError(null);
    setActionSuccess(null);
  };

  const handleCopyDepositNumber = async (id: string, phoneNumber: string) => {
    try {
      await navigator.clipboard?.writeText(phoneNumber);
    } catch {
      // Clipboard fallback ignored cleanly
    }
    setCopiedDepositId(id);
    setTimeout(() => {
      setCopiedDepositId((curr) => (curr === id ? null : curr));
    }, 2000);
  };

  const handleConfirmAction = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionError(null);
    setActionSuccess(null);

    if (modalMode === 'deposit') {
      if (depositChannelMode === 'auto') {
        if (activeAutoTx || autoSubmitting) return;
        setAutoSubmitting(true);
        const res = await initiatePesaJetDeposit(
          amountInput,
          senderPhone,
          autoProvider === 'auto' ? undefined : autoProvider
        );
        setAutoSubmitting(false);
        if (!res.ok || !res.data) {
          setActionError(res.error ?? 'Could not send Mobile Money prompt.');
          return;
        }
        setActiveAutoTx(res.data);
        setAutoStatusLabel(res.data.status);
        setActionSuccess(
          `Prompt sent to ${res.data.phoneNumber} (${res.data.provider.toUpperCase()}). Enter your Mobile Money PIN on your phone to approve ${formatCurrency(res.data.amount)}.`
        );
        return;
      }

      const res = depositCash(
        amountInput,
        methodOrDest,
        senderPhone,
        transactionIdInput
      );
      if (!res.ok) {
        setActionError(res.error ?? 'Deposit failed.');
        return;
      }
      setActionSuccess(
        `Deposit request for ${formatCurrency(amountInput)} submitted (TxID: ${transactionIdInput.trim().toUpperCase()}). Pending Admin approval.`
      );
      setTimeout(() => setModalMode(null), 1400);
    } else if (modalMode === 'withdraw') {
      if (withdrawSubmitting) return;
      setWithdrawSubmitting(true);
      const res = await autoWithdrawCash(
        amountInput,
        withdrawPasswordInput,
        withdrawProvider === 'auto' ? undefined : withdrawProvider
      );
      setWithdrawSubmitting(false);
      if (!res.ok || !res.data) {
        setActionError(res.error ?? 'Withdrawal failed.');
        return;
      }
      const tax = res.data.taxAmount;
      const net = res.data.netAmount;
      if (res.data.mode === 'auto') {
        setActionSuccess(
          `Automatic payout sent! ${formatCurrency(net)} dispatched via ${(res.data.provider ?? 'mobile money').toUpperCase()} to ${res.data.phoneNumber ?? methodOrDest} (15% tax: ${formatCurrency(tax)}).`
        );
      } else {
        setActionSuccess(
          `Withdrawal of ${formatCurrency(amountInput)} queued (15% tax: ${formatCurrency(tax)}, net payout: ${formatCurrency(net)}). Pending Admin payout because automatic gateway keys are not yet configured.`
        );
      }
      setTimeout(() => setModalMode(null), 1800);
    }
  };

  const activeVips = useMemo(
    () => activeHoldings.filter((h) => h.originType === 'vip_plan'),
    [activeHoldings]
  );

  const totalWithdraw = useMemo(
    () =>
      activeTransactions
        .filter((tx) => tx.type === 'withdraw' && (tx.status ?? 'approved') === 'approved')
        .reduce((sum, tx) => sum + tx.amount, 0),
    [activeTransactions]
  );

  const recentTransactions = activeTransactions.slice(0, 5);
  const leadVip = activeVips[0];
  const leadVipProgress = leadVip
    ? getVipDayProgress(leadVip.acquiredAt, leadVip.durationDays ?? 90, leadVip.daysCredited)
    : null;
  const expectedDailyIncome = useMemo(
    () =>
      activeVips
        .filter((vip) => (vip.daysCredited ?? 0) < (vip.durationDays ?? 90))
        .reduce(
          (sum, vip) => sum + (vip.dailyEarnings ?? Math.round(vip.principalAmount * 0.25)),
          0
        ),
    [activeVips]
  );

  const handleDailyCheckIn = () => {
    setCheckInMessage(null);
    setCheckInError(null);
    const res = performDailyCheckIn();
    if (!res.ok) {
      setCheckInError(res.error ?? 'Daily check-in already claimed today.');
      return;
    }
    setCheckInMessage(
      `Checked in! ${formatCurrency(res.data ?? dailyCheckInAmount)} added to your Account Balance.`
    );
  };

  return (
    <div className="max-w-[1160px] mx-auto px-4 sm:px-6 py-5 sm:py-8 space-y-6 pb-28 lg:pb-14">
      {/* Top Promotional Banner Card (drafted like screenshot) */}
      <section className="relative overflow-hidden rounded-2xl border border-[#E2E8F0] bg-[#0F172A] text-white">
        {!bannerImgFailed && (
          <img
            src={HERO_IMAGE_URL}
            alt="Bell Festival Gifter seasonal investment banner"
            referrerPolicy="no-referrer"
            onError={() => setBannerImgFailed(true)}
            className="absolute inset-0 w-full h-full object-cover opacity-45"
          />
        )}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#0F172A]/90 via-[#0F172A]/65 to-[#064E3B]/45"
        />
        <div className="relative z-10 px-5 py-5 sm:px-8 sm:py-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-medium text-[#93C5FD]">
              Seasonal Yield · Steady Daily Earnings · Grow Together
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold leading-tight text-white">
              {isAuthenticated
                ? `Welcome back, ${activeInvestor.name}`
                : 'Welcome to Bell Festival Gifter'}
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {!isAuthenticated && (
              <button
                type="button"
                onClick={() => onNavigate('register')}
                className="px-4 py-2 rounded-xl bg-white text-[#0F172A] text-xs font-semibold hover:bg-[#F8FAFC] transition-colors whitespace-nowrap cursor-pointer"
              >
                Register / Log In
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate('vip-plan')}
              className="px-4 py-2 rounded-xl bg-[#2563EB] text-white text-xs font-semibold hover:bg-[#1D4ED8] transition-colors whitespace-nowrap cursor-pointer"
            >
              Explore Vip plan
            </button>
          </div>
        </div>
      </section>

      {!isAuthenticated && (
        <section className="bg-[#EFF6FF] border border-[#BFDBFE] rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-sm font-bold text-[#0F172A]">
              Register or Log In to activate plans, deposit, and withdraw
            </p>
            <p className="text-xs text-[#475569] mt-0.5">
              Create your investor account to receive your UGX 3,000 registration bonus and personal referral code.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('login')}
              className="px-3.5 py-2 rounded-xl border border-[#BFDBFE] bg-white text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC] cursor-pointer"
            >
              Log In
            </button>
            <button
              type="button"
              onClick={() => onNavigate('register')}
              className="px-3.5 py-2 rounded-xl bg-[#2563EB] text-white text-xs font-semibold hover:bg-[#1D4ED8] cursor-pointer"
            >
              Register Now
            </button>
          </div>
        </section>
      )}

      {/* My Bell Bar: Active VIP Alert & Live Status */}
      <section className="bg-white border-2 border-[#0F172A] rounded-2xl shadow-sm overflow-hidden">
        <button
          type="button"
          onClick={() => setBellExpanded((prev) => !prev)}
          aria-expanded={bellExpanded}
          className="w-full px-4 sm:px-5 py-4 flex items-center justify-between gap-3 text-left hover:bg-[#F8FAFC] transition-colors cursor-pointer min-h-[60px]"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <span className="relative w-11 h-11 rounded-xl bg-[#2563EB] text-white flex items-center justify-center shrink-0 shadow-xs">
              <Bell className="w-5 h-5 stroke-[2.5]" aria-hidden="true" />
              {activeVips.length > 0 && (
                <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-[20px] px-1 rounded-full bg-[#059669] text-white font-mono text-[11px] font-extrabold flex items-center justify-center tabular-nums border-2 border-white">
                  {activeVips.length}
                </span>
              )}
            </span>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <span className="text-sm font-extrabold uppercase tracking-wide text-[#2563EB]">
                  My Bell
                </span>
                <span className="text-sm font-extrabold text-[#0F172A]">
                  {activeVips.length > 0
                    ? `${activeVips.length} Active VIP ${activeVips.length === 1 ? 'Plan' : 'Plans'}`
                    : 'No Active VIP Plan'}
                </span>
              </div>
              <p className="text-xs font-bold text-[#0F172A] truncate mt-0.5 font-mono">
                {leadVip && leadVipProgress
                  ? `${leadVip.fundName} · Paid ${leadVipProgress.paidDays}/${leadVip.durationDays ?? 90}d · +${formatCurrency(leadVip.dailyEarnings ?? Math.round(leadVip.principalAmount * 0.25))} at 00:00 EAT`
                  : 'Tap to explore VIP plans earning 25% daily at 00:00 Uganda Time.'}
              </p>
            </div>
          </div>

          <span className="w-9 h-9 rounded-lg bg-[#0F172A] text-white flex items-center justify-center shrink-0">
            {bellExpanded ? (
              <ChevronUp className="w-4 h-4 stroke-[2.5]" />
            ) : (
              <ChevronDown className="w-4 h-4 stroke-[2.5]" />
            )}
          </span>
        </button>

        {bellExpanded && (
          <div className="border-t-2 border-[#0F172A] bg-[#F8FAFC] px-4 sm:px-5 py-4 space-y-3">
            {activeVips.length === 0 ? (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs font-bold text-[#0F172A]">
                  Activate a VIP plan from UGX 10,000 to earn 25% daily at 00:00 Uganda Time (EAT)
                  for 90 days.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('vip-plan')}
                  className="px-4 py-2 rounded-xl bg-[#2563EB] text-white text-xs font-bold hover:bg-[#1D4ED8] transition-colors cursor-pointer whitespace-nowrap"
                >
                  Choose Vip plan
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {activeVips.map((vip) => {
                  const duration = vip.durationDays ?? 90;
                  const { paidDays, remainingDays, progressPercent } = getVipDayProgress(
                    vip.acquiredAt,
                    duration,
                    vip.daysCredited
                  );
                  const dailyPay = vip.dailyEarnings ?? Math.round(vip.principalAmount * 0.25);

                  return (
                    <div
                      key={vip.id}
                      className="bg-white border-2 border-[#E2E8F0] rounded-xl p-4 space-y-2.5"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <p className="text-sm font-extrabold text-[#0F172A]">{vip.fundName}</p>
                          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-bold text-[#0F172A] font-mono">
                            <span className="inline-flex items-center gap-1">
                              <Calendar className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
                              Purchased: {formatShortDate(vip.acquiredAt)}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <Clock className="w-3.5 h-3.5 text-[#059669]" aria-hidden="true" />
                              Paid {paidDays} of {duration} days ({remainingDays}d left) · 00:00 EAT
                            </span>
                          </div>
                        </div>

                        <div className="text-left sm:text-right shrink-0">
                          <p className="font-mono text-sm font-extrabold text-[#059669] tabular-nums">
                            +{formatCurrency(dailyPay)} at 00:00 EAT
                          </p>
                          <p className="font-mono text-xs font-bold text-[#475569] tabular-nums">
                            Principal {formatCurrency(vip.principalAmount)}
                          </p>
                        </div>
                      </div>

                      <div className="h-2 w-full bg-[#E2E8F0] rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#2563EB] rounded-full"
                          style={{ width: `${progressPercent}%` }}
                        />
                      </div>
                    </div>
                  );
                })}

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => onNavigate('vip-plan')}
                    className="text-xs font-extrabold text-[#2563EB] hover:text-[#1D4ED8] cursor-pointer"
                  >
                    + Add another VIP plan
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Daily Check-In (Once a Day · UGX 300) */}
      <section className="bg-white border border-[#E2E8F0] rounded-2xl p-4 sm:p-5 shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3.5">
            <span
              className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                canCheckInToday
                  ? 'bg-[#ECFDF5] text-[#059669]'
                  : 'bg-[#F1F5F9] text-[#64748B]'
              }`}
            >
              {canCheckInToday ? (
                <CalendarCheck className="w-5 h-5" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
              )}
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-x-2">
                <h2 className="font-sans text-sm sm:text-base font-bold text-[#0F172A]">
                  Daily Check-In
                </h2>
                <span className="font-mono text-xs sm:text-sm font-extrabold text-[#059669] tabular-nums">
                  +{formatCurrency(dailyCheckInAmount)} / day
                </span>
              </div>
              <p className="text-xs text-[#64748B] mt-0.5">
                {canCheckInToday
                  ? `Tap once today to claim your ${formatCurrency(dailyCheckInAmount)} daily reward.`
                  : 'Today’s UGX 300 check-in reward has been claimed. Resets at 00:00 Uganda Time (EAT).'}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={!canCheckInToday}
            onClick={handleDailyCheckIn}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-colors whitespace-nowrap shrink-0 min-h-[44px] ${
              canCheckInToday
                ? 'bg-[#059669] text-white hover:bg-[#047857] cursor-pointer'
                : 'bg-[#E2E8F0] text-[#64748B] cursor-not-allowed'
            }`}
          >
            {canCheckInToday
              ? `Check In (+${formatCurrency(dailyCheckInAmount)})`
              : 'Checked In Today'}
          </button>
        </div>

        {checkInMessage && (
          <p
            role="status"
            className="text-xs font-medium text-[#059669] bg-[#ECFDF5] border border-[#A7F3D0] rounded-xl px-3.5 py-2.5"
          >
            {checkInMessage}
          </p>
        )}

        {checkInError && (
          <p
            role="alert"
            className="text-xs font-medium text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-xl px-3.5 py-2.5"
          >
            {checkInError}
          </p>
        )}
      </section>

      {/* KPI Cards: Account Balance, Today's Earnings & Total Withdraw */}
      <section className="grid grid-cols-2 sm:grid-cols-3 gap-3.5 sm:gap-6">
        <div className="bg-white border border-[#E2E8F0] rounded-2xl p-4 sm:p-6 shadow-xs flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2">
            <span className="text-xs sm:text-sm font-medium text-[#475569]">
              Account Balance
            </span>
            <Wallet className="w-5 h-5 text-[#2563EB] shrink-0" aria-hidden="true" />
          </div>
          <div className="mt-3 sm:mt-4">
            <p className="font-mono text-xl sm:text-3xl font-bold text-[#0F172A] tabular-nums">
              {formatCurrency(activeInvestor.cashBalance)}
            </p>
            <p className="mt-1.5 text-xs text-[#64748B]">
              Available wallet balance
            </p>
          </div>
        </div>

        <div className="bg-white border border-[#E2E8F0] rounded-2xl p-4 sm:p-6 shadow-xs flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2">
            <span className="text-xs sm:text-sm font-medium text-[#475569]">
              Today&apos;s Earnings
            </span>
            <TrendingUp className="w-5 h-5 text-[#2563EB] shrink-0" aria-hidden="true" />
          </div>
          <div className="mt-3 sm:mt-4">
            <p className="font-mono text-xl sm:text-3xl font-bold text-[#0F172A] tabular-nums">
              {formatCurrency(activeInvestor.todayEarnings)}
            </p>
            <p className="mt-1.5 text-xs text-[#64748B]">
              {expectedDailyIncome > 0
                ? `Next 00:00 Uganda Time: +${formatCurrency(expectedDailyIncome)} in ${ugandaTime.countdownLabel}`
                : 'Daily income posts automatically at 00:00 Uganda Time (EAT).'}
            </p>
            <p className="mt-0.5 text-[11px] font-mono text-[#64748B] tabular-nums">
              Uganda Time: {ugandaTime.timeLabel}
            </p>
          </div>
        </div>

        <div className="col-span-2 sm:col-span-1 bg-white border border-[#E2E8F0] rounded-2xl p-4 sm:p-6 shadow-xs flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2">
            <span className="text-xs sm:text-sm font-medium text-[#475569]">
              Total Withdraw
            </span>
            <ArrowUpFromLine className="w-5 h-5 text-[#059669] shrink-0" aria-hidden="true" />
          </div>
          <div className="mt-3 sm:mt-4">
            <p className="font-mono text-xl sm:text-3xl font-bold text-[#0F172A] tabular-nums">
              {formatCurrency(totalWithdraw)}
            </p>
            <p className="mt-1.5 text-xs text-[#64748B]">
              {totalWithdraw > 0
                ? 'Cumulative completed withdrawals.'
                : 'No completed withdrawals yet.'}
            </p>
          </div>
        </div>
      </section>

      {/* Two-Column Action Buttons: Deposit & Withdraw */}
      <section className="grid grid-cols-2 gap-3.5 sm:gap-6">
        <button
          type="button"
          onClick={() => openModal('deposit')}
          className="bg-white border border-[#E2E8F0] rounded-2xl px-4 py-4 sm:py-5 shadow-xs flex items-center justify-center gap-3 hover:bg-[#F8FAFC] active:scale-[0.99] transition-all cursor-pointer min-h-[56px]"
        >
          <span className="w-10 h-10 rounded-xl bg-[#ECFDF5] text-[#059669] flex items-center justify-center shrink-0">
            <ArrowDownToLine className="w-5 h-5" />
          </span>
          <span className="text-sm sm:text-base font-semibold text-[#0F172A]">Deposit</span>
        </button>

        <button
          type="button"
          onClick={() => openModal('withdraw')}
          className="bg-white border border-[#E2E8F0] rounded-2xl px-4 py-4 sm:py-5 shadow-xs flex items-center justify-center gap-3 hover:bg-[#F8FAFC] active:scale-[0.99] transition-all cursor-pointer min-h-[56px]"
        >
          <span
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
              hasActiveBell
                ? 'bg-[#EFF6FF] text-[#2563EB]'
                : 'bg-[#F1F5F9] text-[#64748B]'
            }`}
          >
            <ArrowUpFromLine className="w-5 h-5" />
          </span>
          <span className="text-left">
            <span className="block text-sm sm:text-base font-semibold text-[#0F172A]">
              Withdraw
            </span>
            {!hasActiveBell && (
              <span className="block text-[11px] font-medium text-[#B45309]">
                Active Bell required
              </span>
            )}
          </span>
        </button>
      </section>

      {/* Desktop 2-column / Mobile stacked sections: My active investments & Recent transactions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Section: My active investments */}
        <section className="lg:col-span-6 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-sans text-lg font-bold text-[#0F172A]">
              My active investments
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('vip-plan')}
              className="text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8] cursor-pointer whitespace-nowrap"
            >
              View all
            </button>
          </div>

          <div className="bg-white border border-[#E2E8F0] rounded-2xl shadow-xs overflow-hidden">
            {activeHoldings.length === 0 ? (
              <div className="px-6 py-10 text-center space-y-3">
                <p className="text-sm text-[#64748B]">
                  You do not have any active investments yet.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('vip-plan')}
                  className="px-4 py-2 rounded-lg bg-[#2563EB] text-white text-xs font-semibold hover:bg-[#1D4ED8] transition-colors cursor-pointer"
                >
                  Choose a Vip plan
                </button>
              </div>
            ) : (
              <div className="divide-y divide-[#E2E8F0]">
                {activeHoldings.slice(0, 4).map((h) => (
                  <div
                    key={h.id}
                    className="px-5 py-4 flex items-center justify-between gap-4 hover:bg-[#F8FAFC] transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#0F172A] truncate">
                        {h.fundName}
                      </p>
                      <p className="text-xs text-[#64748B] mt-0.5">
                        {h.originType === 'vip_plan' && h.dailyEarnings
                          ? `${formatCurrency(h.dailyEarnings)} at 00:00 EAT · ${h.daysCredited ?? 0}/${h.durationDays ?? 90}d paid`
                          : `${h.riskTier} · ${h.targetApy.toFixed(2)}% APY`}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-mono text-sm font-bold text-[#0F172A] tabular-nums">
                        {formatCurrency(h.currentValue)}
                      </p>
                      <p className="font-mono text-[11px] text-[#059669] tabular-nums">
                        Principal {formatCurrency(h.principalAmount, 0)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Section: Recent transactions */}
        <section className="lg:col-span-6 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-sans text-lg font-bold text-[#0F172A]">
              Recent transactions
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('my-account')}
              className="text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8] cursor-pointer whitespace-nowrap"
            >
              View history
            </button>
          </div>

          <div className="bg-white border border-[#E2E8F0] rounded-2xl shadow-xs overflow-hidden">
            {recentTransactions.length === 0 ? (
              <div className="px-6 py-10 text-center">
                <p className="text-sm text-[#64748B]">
                  No transaction activity has been recorded yet.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#E2E8F0]">
                {recentTransactions.map((tx) => {
                  const status = tx.status ?? 'approved';
                  const isApprovalTx = tx.type === 'deposit' || tx.type === 'withdraw';
                  return (
                    <div
                      key={tx.id}
                      className="px-5 py-4 flex items-center justify-between gap-4 hover:bg-[#F8FAFC] transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <p className="text-sm font-medium text-[#0F172A] truncate">
                            {tx.title}
                          </p>
                          {isApprovalTx && (
                            <span
                              className={`text-[11px] font-bold ${
                                status === 'pending'
                                  ? 'text-[#B45309]'
                                  : status === 'rejected'
                                  ? 'text-[#B91C1C]'
                                  : 'text-[#059669]'
                              }`}
                            >
                              {status === 'pending'
                                ? 'Pending Approval'
                                : status === 'rejected'
                                ? 'Rejected'
                                : 'Approved'}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#64748B] font-mono mt-0.5 truncate">
                          {formatShortDate(tx.createdAt)}
                          {tx.referenceCode ? ` · ${tx.referenceCode}` : ''}
                          {tx.transactionId ? ` · TxID ${tx.transactionId}` : ''}
                          {tx.type === 'withdraw' && typeof tx.netAmount === 'number'
                            ? ` · Net ${formatCurrency(tx.netAmount)}`
                            : ''}
                        </p>
                      </div>
                      <p
                        className={`font-mono text-sm font-semibold tabular-nums shrink-0 ${
                          status === 'rejected'
                            ? 'text-[#94A3B8] line-through'
                            : tx.signedDelta >= 0
                            ? 'text-[#059669]'
                            : 'text-[#0F172A]'
                        }`}
                      >
                        {tx.signedDelta >= 0 ? '+' : ''}
                        {formatCurrency(tx.signedDelta)}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Deposit / Withdraw Modal Sheet */}
      {modalMode && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="wallet-modal-title"
          className="fixed inset-0 z-50 bg-[#0F172A]/45 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="bg-white border border-[#E2E8F0] rounded-t-3xl sm:rounded-2xl max-w-md w-full p-6 space-y-5 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="w-10 h-1.5 bg-[#CBD5E1] rounded-full mx-auto sm:hidden" />

            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
              <h2 id="wallet-modal-title" className="text-lg font-bold text-[#0F172A]">
                {modalMode === 'deposit' ? 'Deposit Funds' : 'Withdraw Funds'}
              </h2>
              <button
                type="button"
                onClick={() => setModalMode(null)}
                aria-label="Close modal"
                className="w-9 h-9 rounded-full border border-[#E2E8F0] flex items-center justify-center text-[#0F172A] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmAction} className="space-y-4">
              {modalMode === 'withdraw' && !hasActiveBell && (
                <div
                  role="alert"
                  className="bg-[#FFFBEB] border border-[#FDE68A] rounded-xl p-3.5 space-y-2.5"
                >
                  <div className="flex items-start gap-2.5">
                    <Bell className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <p className="text-xs font-bold text-[#92400E]">
                        Active Bell Required for Withdrawal
                      </p>
                      <p className="text-xs text-[#92400E]/90 leading-relaxed">
                        Withdrawals are only eligible for accounts with an active Bell (active VIP
                        plan). Activate a VIP plan to unlock withdrawals.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setModalMode(null);
                      onNavigate('vip-plan');
                    }}
                    className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-[#0F172A] text-white text-xs font-semibold hover:bg-[#1E293B] transition-colors cursor-pointer"
                  >
                    Choose Vip plan
                  </button>
                </div>
              )}

              {modalMode === 'withdraw' && activeInvestor.withdrawFrozen && (
                <div
                  role="alert"
                  className="bg-[#FEF2F2] border border-[#FECACA] rounded-xl p-3.5 space-y-1"
                >
                  <p className="text-xs font-bold text-[#991B1B]">
                    Withdrawals Frozen by Administrator
                  </p>
                  <p className="text-xs text-[#991B1B]/90 leading-relaxed">
                    Withdrawals are currently paused on your account. Please contact customer support
                    for assistance.
                  </p>
                </div>
              )}

              {modalMode === 'withdraw' && !isWithdrawalAccountBound && (
                <div
                  role="alert"
                  className="bg-[#FFFBEB] border border-[#FDE68A] rounded-xl p-3.5 space-y-2"
                >
                  <p className="text-xs font-bold text-[#92400E] inline-flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                    Bind Account Required Before Withdrawal
                  </p>
                  <p className="text-xs text-[#92400E]/90 leading-relaxed">
                    Set your payout phone number, registered name, and withdrawal password in My
                    account before submitting a withdrawal.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setModalMode(null);
                      onNavigate('my-account');
                    }}
                    className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#92400E] text-white text-xs font-semibold hover:bg-[#78350F] transition-colors cursor-pointer"
                  >
                    Go to Bind Account
                  </button>
                </div>
              )}

              {modalMode === 'withdraw' && (
                <div
                  className={`rounded-xl border p-3.5 flex items-start gap-2.5 ${
                    todayWithdrawCount < maxDailyWithdrawals
                      ? 'bg-[#ECFDF5] border-[#A7F3D0]'
                      : 'bg-[#FEF2F2] border-[#FECACA]'
                  }`}
                >
                  <Clock
                    className={`w-4 h-4 shrink-0 mt-0.5 ${
                      todayWithdrawCount < maxDailyWithdrawals ? 'text-[#059669]' : 'text-[#B91C1C]'
                    }`}
                    aria-hidden="true"
                  />
                  <div className="space-y-0.5">
                    <p
                      className={`text-xs font-bold ${
                        todayWithdrawCount < maxDailyWithdrawals
                          ? 'text-[#065F46]'
                          : 'text-[#991B1B]'
                      }`}
                    >
                      24-Hour Automatic Withdrawals ·{' '}
                      {todayWithdrawCount < maxDailyWithdrawals
                        ? `${maxDailyWithdrawals - todayWithdrawCount} of ${maxDailyWithdrawals} left today`
                        : 'Daily Limit Reached (2/2 Used)'}
                    </p>
                    <p
                      className={`text-[11px] leading-relaxed ${
                        todayWithdrawCount < maxDailyWithdrawals
                          ? 'text-[#065F46]/90'
                          : 'text-[#991B1B]/90'
                      }`}
                    >
                      Current Uganda time: {withdrawalWindow.currentTimeLabel}. Withdrawals run
                      automatically 24 hours a day (max {maxDailyWithdrawals} per day, resets 00:00
                      EAT). 15% tax applies.
                    </p>
                  </div>
                </div>
              )}

              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <label htmlFor="wallet-amount" className="font-medium text-[#0F172A]">
                    Amount (UGX)
                  </label>
                  <span className="font-mono text-[#64748B] tabular-nums">
                    Balance: {formatCurrency(activeInvestor.cashBalance)}
                  </span>
                </div>

                <div className="flex flex-wrap gap-2 mb-2.5">
                  {(modalMode === 'deposit'
                    ? [10000, 25000, 100000, 500000]
                    : [5000, 10000, 50000, 100000]
                  ).map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setAmountInput(preset)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-mono border cursor-pointer ${
                        amountInput === preset
                          ? 'bg-[#2563EB] text-white border-[#2563EB]'
                          : 'bg-[#F8FAFC] text-[#0F172A] border-[#E2E8F0]'
                      }`}
                    >
                      {preset.toLocaleString()}
                    </button>
                  ))}
                </div>

                <input
                  id="wallet-amount"
                  type="number"
                  min={modalMode === 'deposit' ? 10000 : 5000}
                  step={1000}
                  required
                  value={amountInput}
                  onChange={(e) => setAmountInput(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 font-mono text-sm bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                />
                <p className="text-[11px] text-[#64748B] mt-1.5 font-mono tabular-nums">
                  {modalMode === 'deposit'
                    ? 'Minimum deposit: UGX 10,000'
                    : 'Minimum withdrawal: UGX 5,000 · Tax: 15%'}
                </p>
              </div>

              {modalMode === 'withdraw' && (
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between text-[#475569]">
                    <span>Requested Withdrawal</span>
                    <span className="font-mono font-semibold text-[#0F172A] tabular-nums">
                      {formatCurrency(safeWithdrawAmount)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[#B45309]">
                    <span>Withdraw Tax (15%)</span>
                    <span className="font-mono font-semibold tabular-nums">
                      -{formatCurrency(withdrawTaxAmount)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between pt-1.5 border-t border-[#E2E8F0] font-bold text-[#0F172A]">
                    <span>Instant Net Payout</span>
                    <span className="font-mono text-[#059669] tabular-nums">
                      {formatCurrency(withdrawNetAmount)}
                    </span>
                  </div>
                </div>
              )}

              <div>
                {modalMode === 'deposit' && (
                  <div className="grid grid-cols-2 gap-2 mb-4 p-1 bg-[#F1F5F9] rounded-xl">
                    <button
                      type="button"
                      onClick={() => {
                        setDepositChannelMode('auto');
                        setActionError(null);
                        setActionSuccess(null);
                      }}
                      className={`py-2 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        depositChannelMode === 'auto'
                          ? 'bg-white text-[#0F172A] shadow-xs'
                          : 'text-[#64748B] hover:text-[#0F172A]'
                      }`}
                    >
                      Auto Mobile Money
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDepositChannelMode('manual');
                        setActiveAutoTx(null);
                        setActionError(null);
                        setActionSuccess(null);
                      }}
                      className={`py-2 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        depositChannelMode === 'manual'
                          ? 'bg-white text-[#0F172A] shadow-xs'
                          : 'text-[#64748B] hover:text-[#0F172A]'
                      }`}
                    >
                      Manual MoMo Transfer
                    </button>
                  </div>
                )}

                <label
                  htmlFor={modalMode === 'deposit' ? undefined : 'wallet-dest'}
                  className="block text-xs font-medium text-[#0F172A] mb-1.5"
                >
                  {modalMode === 'deposit'
                    ? depositChannelMode === 'auto'
                      ? 'Instant Mobile Money Prompt (PesaJet)'
                      : 'Select Deposit Number (Send Money To)'
                    : 'Destination Phone / Account'}
                </label>
                {modalMode === 'deposit' && depositChannelMode === 'auto' ? (
                  <div className="space-y-3.5">
                    {pesajetConfig.loaded && !pesajetConfig.configured && (
                      <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-3 text-xs text-[#92400E] space-y-1.5">
                        <p className="font-bold">Gateway Keys Pending Setup</p>
                        <p>
                          Automatic Mobile Money is waiting for PesaJet keys (`PESAJET_API_KEY`) on
                          the server. You can switch to Manual MoMo Transfer right now.
                        </p>
                        <button
                          type="button"
                          onClick={() => setDepositChannelMode('manual')}
                          className="font-semibold text-[#2563EB] hover:underline cursor-pointer"
                        >
                          Switch to Manual MoMo Transfer
                        </button>
                      </div>
                    )}

                    <div>
                      <span className="block text-xs font-medium text-[#0F172A] mb-1.5">
                        Mobile Money Network
                      </span>
                      <div className="grid grid-cols-3 gap-2">
                        {(
                          [
                            { id: 'auto', label: 'Auto-Detect' },
                            { id: 'mtn', label: 'MTN MoMo' },
                            { id: 'airtel', label: 'Airtel Money' },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            disabled={Boolean(activeAutoTx)}
                            onClick={() => setAutoProvider(opt.id)}
                            className={`py-2 px-2.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60 ${
                              autoProvider === opt.id
                                ? 'border-[#2563EB] bg-[#EFF6FF] text-[#2563EB]'
                                : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#0F172A]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="deposit-auto-phone"
                        className="block text-xs font-medium text-[#0F172A] mb-1.5"
                      >
                        Your Mobile Money Phone Number
                      </label>
                      <div className="relative">
                        <Smartphone
                          className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2"
                          aria-hidden="true"
                        />
                        <input
                          id="deposit-auto-phone"
                          type="tel"
                          required
                          disabled={Boolean(activeAutoTx)}
                          value={senderPhone}
                          onChange={(e) => setSenderPhone(e.target.value)}
                          placeholder="e.g., 0772123456 or 0701123456"
                          className="w-full pl-10 pr-3.5 py-2.5 font-mono text-sm bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB] disabled:opacity-60"
                        />
                      </div>
                    </div>

                    {activeAutoTx && (
                      <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] p-3.5 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-2 text-xs font-bold text-[#1E3A8A]">
                            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                            Waiting for PIN confirmation ({autoStatusLabel})
                          </span>
                          <span className="font-mono text-[11px] font-bold text-[#2563EB]">
                            {activeAutoTx.provider.toUpperCase()}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#1E40AF] leading-relaxed">
                          Check your phone ({activeAutoTx.phoneNumber}) and enter your Mobile Money
                          PIN to approve {formatCurrency(activeAutoTx.amount)}. Your wallet updates
                          automatically once confirmed.
                        </p>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => void pollPesaJetOnce(activeAutoTx)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#BFDBFE] text-xs font-semibold text-[#1E3A8A] hover:bg-[#F8FAFC] cursor-pointer"
                          >
                            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                            Check Status Now
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setActiveAutoTx(null);
                              setActionSuccess(null);
                              setActionError(null);
                            }}
                            className="px-3 py-1.5 rounded-lg text-xs font-medium text-[#475569] hover:text-[#0F172A] cursor-pointer"
                          >
                            Cancel / Try Another
                          </button>
                        </div>
                      </div>
                    )}

                    <p className="text-[11px] text-[#64748B] leading-relaxed">
                      Receive an instant MTN or Airtel Mobile Money prompt directly on your phone.
                      As soon as you enter your PIN, your Account Balance credits automatically.
                    </p>
                  </div>
                ) : modalMode === 'deposit' ? (
                  <div className="space-y-2.5">
                    {DEPOSIT_CHANNELS.map((channel) => {
                      const channelValue = `${channel.network} ${channel.number} (${channel.accountName})`;
                      const isSelected = methodOrDest === channelValue;
                      return (
                        <div
                          key={channel.id}
                          onClick={() => setMethodOrDest(channelValue)}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setMethodOrDest(channelValue);
                            }
                          }}
                          className={`rounded-xl border p-3.5 transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                            isSelected
                              ? 'border-[#2563EB] bg-[#EFF6FF]/60 ring-1 ring-[#2563EB]'
                              : 'border-[#E2E8F0] bg-[#F8FAFC] hover:bg-white'
                          }`}
                        >
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex items-center gap-2">
                              <span
                                className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold border ${channel.accentBg} ${channel.accentText} ${channel.accentBorder}`}
                              >
                                {channel.network}
                              </span>
                              <span className="font-mono text-sm font-bold text-[#0F172A] tabular-nums">
                                {channel.number}
                              </span>
                            </div>
                            <p className="text-xs font-bold text-[#0F172A] truncate">
                              {channel.accountName}
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setMethodOrDest(channelValue);
                              handleCopyDepositNumber(channel.id, channel.number);
                            }}
                            className="min-h-[36px] px-3 py-1.5 rounded-lg border border-[#E2E8F0] bg-white text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC] inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                          >
                            {copiedDepositId === channel.id ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-[#059669]" aria-hidden="true" />
                                Copied
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                                Copy
                              </>
                            )}
                          </button>
                        </div>
                      );
                    })}

                    <div className="pt-1 space-y-3">
                      <div>
                        <label
                          htmlFor="deposit-sender-phone"
                          className="block text-xs font-medium text-[#0F172A] mb-1.5"
                        >
                          Your Phone Number Used to Deposit
                        </label>
                        <input
                          id="deposit-sender-phone"
                          type="tel"
                          required
                          value={senderPhone}
                          onChange={(e) => setSenderPhone(e.target.value)}
                          placeholder="e.g., 0772123456"
                          className="w-full px-3.5 py-2.5 font-mono text-sm bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="deposit-tx-id"
                          className="block text-xs font-medium text-[#0F172A] mb-1.5"
                        >
                          Transaction ID
                        </label>
                        <input
                          id="deposit-tx-id"
                          type="text"
                          required
                          minLength={4}
                          value={transactionIdInput}
                          onChange={(e) => setTransactionIdInput(e.target.value)}
                          placeholder="Enter Mobile Money Transaction ID"
                          className="w-full px-3.5 py-2.5 font-mono text-sm bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                        />
                      </div>
                    </div>

                    <p className="text-[11px] text-[#64748B] leading-relaxed">
                      Send at least UGX 10,000 to the selected MTN or Airtel number above, enter your
                      sender phone number and Transaction ID, then submit for Admin approval. Your
                      balance updates once Admin approves.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {isWithdrawalAccountBound && (
                      <div className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5]/60 p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div>
                          <p className="text-[11px] font-medium text-[#065F46]/80">
                            Bound Payout Account
                          </p>
                          <p className="font-bold text-[#0F172A] mt-0.5">
                            {activeInvestor.boundName} ·{' '}
                            <span className="font-mono tabular-nums">
                              {activeInvestor.boundPhoneNumber}
                            </span>
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setModalMode(null);
                            onNavigate('my-account');
                          }}
                          className="text-xs font-semibold text-[#2563EB] hover:underline cursor-pointer"
                        >
                          Edit in My account
                        </button>
                      </div>
                    )}

                    <input
                      id="wallet-dest"
                      type="text"
                      required
                      readOnly={isWithdrawalAccountBound}
                      value={methodOrDest}
                      onChange={(e) => setMethodOrDest(e.target.value)}
                      placeholder={
                        activeInvestor.boundPhoneNumber || activeInvestor.phoneNumber
                      }
                      className={`w-full px-3.5 py-2.5 font-mono text-sm border border-[#E2E8F0] rounded-xl text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB] ${
                        isWithdrawalAccountBound ? 'bg-[#F1F5F9]' : 'bg-[#F8FAFC]'
                      }`}
                    />

                    <div>
                      <span className="block text-xs font-medium text-[#0F172A] mb-1.5">
                        Payout Mobile Money Network
                      </span>
                      <div className="grid grid-cols-3 gap-2">
                        {(
                          [
                            { id: 'auto', label: 'Auto-Detect' },
                            { id: 'mtn', label: 'MTN MoMo' },
                            { id: 'airtel', label: 'Airtel Money' },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            disabled={withdrawSubmitting}
                            onClick={() => setWithdrawProvider(opt.id)}
                            className={`py-2 px-2.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60 ${
                              withdrawProvider === opt.id
                                ? 'border-[#2563EB] bg-[#EFF6FF] text-[#2563EB]'
                                : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#0F172A]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="wallet-withdraw-password"
                        className="block text-xs font-medium text-[#0F172A] mb-1.5"
                      >
                        Withdrawal Password
                      </label>
                      <div className="relative">
                        <input
                          id="wallet-withdraw-password"
                          type={showWithdrawPassword ? 'text' : 'password'}
                          required
                          minLength={4}
                          disabled={!isWithdrawalAccountBound || withdrawSubmitting}
                          value={withdrawPasswordInput}
                          onChange={(e) => setWithdrawPasswordInput(e.target.value)}
                          placeholder={
                            isWithdrawalAccountBound
                              ? 'Enter your bound withdrawal password'
                              : 'Bind your account in My account first'
                          }
                          className="w-full px-3.5 py-2.5 pr-10 text-sm bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB] disabled:opacity-60"
                        />
                        <button
                          type="button"
                          onClick={() => setShowWithdrawPassword((prev) => !prev)}
                          aria-label={
                            showWithdrawPassword
                              ? 'Hide withdrawal password'
                              : 'Show withdrawal password'
                          }
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B] cursor-pointer"
                        >
                          {showWithdrawPassword ? (
                            <EyeOff className="w-4 h-4" />
                          ) : (
                            <Eye className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {actionError && (
                <p
                  role="alert"
                  className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-xl p-3"
                >
                  {actionError}
                </p>
              )}

              {actionSuccess && (
                <p
                  role="status"
                  className="text-xs text-[#059669] bg-[#ECFDF5] border border-[#A7F3D0] rounded-xl p-3"
                >
                  {actionSuccess}
                </p>
              )}

              <button
                type="submit"
                disabled={
                  (modalMode === 'deposit' &&
                    depositChannelMode === 'auto' &&
                    (autoSubmitting ||
                      Boolean(activeAutoTx) ||
                      (pesajetConfig.loaded && !pesajetConfig.configured))) ||
                  (modalMode === 'withdraw' &&
                    (withdrawSubmitting ||
                      !hasActiveBell ||
                      Boolean(activeInvestor.withdrawFrozen) ||
                      !isWithdrawalAccountBound ||
                      todayWithdrawCount >= maxDailyWithdrawals))
                }
                className={`w-full py-3 rounded-xl text-sm font-semibold transition-colors min-h-[44px] ${
                  (modalMode === 'deposit' &&
                    depositChannelMode === 'auto' &&
                    (autoSubmitting ||
                      Boolean(activeAutoTx) ||
                      (pesajetConfig.loaded && !pesajetConfig.configured))) ||
                  (modalMode === 'withdraw' &&
                    (withdrawSubmitting ||
                      !hasActiveBell ||
                      Boolean(activeInvestor.withdrawFrozen) ||
                      !isWithdrawalAccountBound ||
                      todayWithdrawCount >= maxDailyWithdrawals))
                    ? 'bg-[#E2E8F0] text-[#64748B] cursor-not-allowed'
                    : 'bg-[#2563EB] text-white hover:bg-[#1D4ED8] cursor-pointer'
                }`}
              >
                {modalMode === 'deposit'
                  ? depositChannelMode === 'auto'
                    ? autoSubmitting
                      ? 'Sending Mobile Money Prompt...'
                      : activeAutoTx
                      ? 'Waiting for Phone Confirmation...'
                      : `Pay Instantly via Mobile Money (${formatCurrency(amountInput)})`
                    : `Submit Deposit for Approval (${formatCurrency(amountInput)})`
                  : withdrawSubmitting
                  ? 'Sending Automatic Payout...'
                  : activeInvestor.withdrawFrozen
                  ? 'Withdrawals Frozen on Account'
                  : !isWithdrawalAccountBound
                  ? 'Bind Account in My account First'
                  : !hasActiveBell
                  ? 'Withdrawal Locked (Active Bell Required)'
                  : todayWithdrawCount >= maxDailyWithdrawals
                  ? `Daily Limit Reached (${maxDailyWithdrawals}/${maxDailyWithdrawals} Today)`
                  : `Withdraw Instantly (${formatCurrency(withdrawNetAmount)} Net)`}
              </button>
            </form>
          </div>
        </div>
      )}

      <OfficialGroupModal
        open={officialGroupOpen}
        investorName={activeInvestor.name}
        onClose={() => setOfficialGroupOpen(false)}
        closeLabel="Continue to My page"
      />
    </div>
  );
}
