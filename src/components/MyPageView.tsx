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
  Lock,
  ShieldCheck,
  Smartphone,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react';
import { HERO_IMAGE_URL } from '../data/funds';
import { usePlatform } from '../context/PlatformContext';
import { AppView } from '../types/investment';
import {
  WITHDRAW_TAX_RATE,
  formatCurrency,
  formatShortDate,
  getLaunchLockStatus,
  getUgandaTimeInfo,
  getWithdrawalWindowStatus,
} from '../utils/finance';
import { OfficialGroupModal } from './OfficialGroupModal';
import { EarningTable } from './EarningTable';

interface MyPageViewProps {
  onNavigate: (view: AppView) => void;
}

type MobileMoneyNetwork = 'mtn' | 'airtel';

interface MobileMoneyAccountOption {
  id: MobileMoneyNetwork;
  networkLabel: string;
  shortLabel: string;
  phoneNumber: string;
  accountName: string;
  channelLabel: string;
}

const MOBILE_MONEY_ACCOUNTS: MobileMoneyAccountOption[] = [
  {
    id: 'mtn',
    networkLabel: 'MTN Mobile Money',
    shortLabel: 'MTN',
    phoneNumber: '0763369392',
    accountName: 'AKERA ROGERS',
    channelLabel: 'MTN Mobile Money (0763369392)',
  },
  {
    id: 'airtel',
    networkLabel: 'Airtel Money',
    shortLabel: 'AIRTEL',
    phoneNumber: '0749494576',
    accountName: 'LANGOL DENISH OMONDI',
    channelLabel: 'Airtel Money (0749494576)',
  },
];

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
    planPurchasableBalance,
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
    withdrawCash,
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
  const [submittedWithdrawTxId, setSubmittedWithdrawTxId] = useState<string | null>(null);
  const [submittedWithdrawFallback, setSubmittedWithdrawFallback] = useState<{
    txId: string;
    referenceCode: string;
    requestedAmount: number;
    taxAmount: number;
    netAmount: number;
    destination: string;
  } | null>(null);
  const [selectedMomoNetwork, setSelectedMomoNetwork] = useState<MobileMoneyNetwork>('mtn');
  const [copiedMomoNetwork, setCopiedMomoNetwork] = useState<MobileMoneyNetwork | null>(null);
  const [submittedDepositReceipt, setSubmittedDepositReceipt] = useState<{
    referenceCode: string;
    amount: number;
    senderPhone: string;
    account: MobileMoneyAccountOption;
  } | null>(null);
  const [amountInput, setAmountInput] = useState<number>(10000);
  const [methodOrDest, setMethodOrDest] = useState<string>(
    activeInvestor.boundPhoneNumber || activeInvestor.phoneNumber
  );
  const [senderPhone, setSenderPhone] = useState<string>(activeInvestor.phoneNumber);
  const [transactionIdInput, setTransactionIdInput] = useState<string>('');
  const [withdrawPasswordInput, setWithdrawPasswordInput] = useState<string>('');
  const [showWithdrawPassword, setShowWithdrawPassword] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  const [clockNow, setClockNow] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setClockNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const ugandaTime = getUgandaTimeInfo(clockNow);
  const withdrawalWindow = getWithdrawalWindowStatus(clockNow);
  const launchLock = getLaunchLockStatus(clockNow);
  const selectedMomoAccount =
    MOBILE_MONEY_ACCOUNTS.find((acc) => acc.id === selectedMomoNetwork) ?? MOBILE_MONEY_ACCOUNTS[0];
  const safeWithdrawAmount = Number.isFinite(amountInput) && amountInput > 0 ? amountInput : 0;
  const withdrawTaxAmount = Math.round(safeWithdrawAmount * WITHDRAW_TAX_RATE);
  const withdrawNetAmount = Math.max(0, safeWithdrawAmount - withdrawTaxAmount);

  const openModal = (type: 'deposit' | 'withdraw') => {
    if (launchLock.isLocked) {
      return;
    }
    setModalMode(type);
    setSubmittedWithdrawTxId(null);
    setSubmittedWithdrawFallback(null);
    setSubmittedDepositReceipt(null);
    setSelectedMomoNetwork('mtn');
    setCopiedMomoNetwork(null);
    setAmountInput(type === 'deposit' ? 10000 : 5000);
    setMethodOrDest(
      type === 'deposit'
        ? MOBILE_MONEY_ACCOUNTS[0].channelLabel
        : activeInvestor.boundPhoneNumber || activeInvestor.phoneNumber
    );
    setSenderPhone(activeInvestor.phoneNumber);
    setTransactionIdInput('');
    setWithdrawPasswordInput('');
    setShowWithdrawPassword(false);
    setActionError(null);
    setActionSuccess(null);
  };

  const handleCopyMomoNumber = async (account: MobileMoneyAccountOption) => {
    setSelectedMomoNetwork(account.id);
    try {
      await navigator.clipboard.writeText(account.phoneNumber);
      setCopiedMomoNetwork(account.id);
      window.setTimeout(() => {
        setCopiedMomoNetwork((prev) => (prev === account.id ? null : prev));
      }, 2000);
    } catch {
      setCopiedMomoNetwork(account.id);
    }
  };

  const handleConfirmAction = (e: React.FormEvent) => {
    e.preventDefault();
    setActionError(null);
    setActionSuccess(null);

    if (modalMode === 'deposit') {
      const res = depositCash(
        amountInput,
        selectedMomoAccount.channelLabel,
        senderPhone,
        transactionIdInput
      );
      if (!res.ok || !res.data) {
        setActionError(res.error ?? 'Deposit submission failed.');
        return;
      }
      setSubmittedDepositReceipt({
        referenceCode: res.data.referenceCode,
        amount: Math.round(amountInput * 100) / 100,
        senderPhone: senderPhone.trim(),
        account: selectedMomoAccount,
      });
      setTransactionIdInput('');
      setActionSuccess(
        `Mobile Money deposit submitted (${res.data.referenceCode}). Pending Admin verification.`
      );
    } else if (modalMode === 'withdraw') {
      const res = withdrawCash(amountInput, methodOrDest, withdrawPasswordInput);
      if (!res.ok || !res.data) {
        setActionError(res.error ?? 'Withdrawal failed.');
        return;
      }
      setSubmittedWithdrawTxId(res.data.txId);
      setSubmittedWithdrawFallback({
        ...res.data,
        destination: methodOrDest,
      });
      setWithdrawPasswordInput('');
      setActionSuccess(
        `Withdrawal requested (${res.data.referenceCode}). Now Under Review by Admin (9:00 AM – 8:00 PM EAT).`
      );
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
  const submittedWithdrawTx = useMemo(
    () =>
      submittedWithdrawTxId
        ? activeTransactions.find((tx) => tx.id === submittedWithdrawTxId) ?? null
        : null,
    [activeTransactions, submittedWithdrawTxId]
  );
  const activePendingWithdraw = useMemo(
    () =>
      activeTransactions.find(
        (tx) => tx.type === 'withdraw' && (tx.status ?? 'approved') === 'pending'
      ) ?? null,
    [activeTransactions]
  );
  const withdrawPromptStage: 'requested' | 'under_review' | 'completed' | 'rejected' =
    submittedWithdrawTx
      ? submittedWithdrawTx.status === 'approved'
        ? 'completed'
        : submittedWithdrawTx.status === 'rejected'
        ? 'rejected'
        : 'under_review'
      : submittedWithdrawFallback
      ? 'under_review'
      : 'requested';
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
      {/* Top Promotional Banner Card */}
      <section className="relative overflow-hidden rounded-2xl border border-[#1E40AF] bg-gradient-to-r from-[#1E3A8A] via-[#1D4ED8] to-[#2563EB] text-white shadow-sm">
        {!bannerImgFailed && (
          <img
            src={HERO_IMAGE_URL}
            alt="Bell Festival Gifter seasonal investment banner"
            referrerPolicy="no-referrer"
            onError={() => setBannerImgFailed(true)}
            className="absolute inset-0 w-full h-full object-cover opacity-30"
          />
        )}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#1E3A8A]/90 via-[#1D4ED8]/75 to-[#2563EB]/65"
        />
        <div className="relative z-10 px-5 py-4 sm:px-7 sm:py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
          <div className="space-y-1">
            <p className="text-xs font-medium text-[#BFDBFE]">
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
                className="px-4 py-2 rounded-xl bg-white text-[#1E3A8A] text-xs font-semibold hover:bg-[#EFF6FF] transition-colors whitespace-nowrap cursor-pointer"
              >
                Register / Log In
              </button>
            )}
            <button
              type="button"
              onClick={() =>
                document
                  .getElementById('earning-table-section')
                  ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
              }
              className="px-4 py-2 rounded-xl bg-white/15 border border-white/30 text-white text-xs font-semibold hover:bg-white/25 transition-colors whitespace-nowrap cursor-pointer"
            >
              Earning Table
            </button>
            <button
              type="button"
              onClick={() => onNavigate('vip-plan')}
              className="px-4 py-2 rounded-xl bg-white text-[#1D4ED8] text-xs font-bold hover:bg-[#EFF6FF] transition-colors whitespace-nowrap cursor-pointer shadow-xs"
            >
              Explore Vip plan
            </button>
          </div>
        </div>
      </section>

      {launchLock.isLocked && (
        <section
          role="status"
          className="bg-white border-2 border-[#2563EB] rounded-2xl p-4 sm:p-5 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3.5">
            <span className="w-11 h-11 rounded-xl bg-[#2563EB] text-white flex items-center justify-center shrink-0 shadow-xs">
              <Lock className="w-5 h-5" aria-hidden="true" />
            </span>
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wide text-[#2563EB]">
                Grand Launch · {launchLock.launchLabel}
              </p>
              <h2 className="text-base sm:text-lg font-extrabold text-[#1E3A8A] mt-0.5">
                VIP Plans, Deposits &amp; Withdrawals Locked Until 12:00 Noon
              </h2>
              <p className="text-xs text-[#475569] mt-0.5 leading-relaxed">
                Pre-registration, account binding, daily check-in, and team referrals are open now.
                VIP plans, deposits, and withdrawals unlock automatically on 7th December at 12:00
                Noon EAT.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-2 shrink-0">
            {[
              { label: 'Days', val: launchLock.days },
              { label: 'Hours', val: launchLock.hours },
              { label: 'Mins', val: launchLock.minutes },
              { label: 'Secs', val: launchLock.seconds },
            ].map((unit) => (
              <div
                key={unit.label}
                className="bg-[#EFF6FF] border border-[#93C5FD] rounded-xl px-3 py-2 text-center min-w-[60px]"
              >
                <p className="font-mono text-lg sm:text-xl font-extrabold text-[#1E3A8A] tabular-nums leading-none">
                  {String(unit.val).padStart(2, '0')}
                </p>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#2563EB] mt-1">
                  {unit.label}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {!isAuthenticated && (
        <section className="bg-[#EFF6FF] border border-[#93C5FD] rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-sm font-bold text-[#1E3A8A]">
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
              className="px-3.5 py-2 rounded-xl border border-[#93C5FD] bg-white text-xs font-semibold text-[#1E3A8A] hover:bg-[#DBEAFE] cursor-pointer"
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
      <section className="bg-white border-2 border-[#2563EB] rounded-2xl shadow-sm overflow-hidden">
        <button
          type="button"
          onClick={() => setBellExpanded((prev) => !prev)}
          aria-expanded={bellExpanded}
          className="w-full px-4 sm:px-5 py-4 flex items-center justify-between gap-3 text-left bg-gradient-to-r from-[#EFF6FF] to-white hover:from-[#DBEAFE]/70 hover:to-[#EFF6FF]/40 transition-colors cursor-pointer min-h-[60px]"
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
                <span className="text-sm font-extrabold uppercase tracking-wide text-[#1D4ED8]">
                  My Bell
                </span>
                <span className="text-sm font-extrabold text-[#0F172A]">
                  {activeVips.length > 0
                    ? `${activeVips.length} Active VIP ${activeVips.length === 1 ? 'Plan' : 'Plans'}`
                    : 'No Active VIP Plan'}
                </span>
              </div>
              <p className="text-xs font-bold text-[#1E3A8A] truncate mt-0.5 font-mono">
                {leadVip && leadVipProgress
                  ? `${leadVip.fundName} · Paid ${leadVipProgress.paidDays}/${leadVip.durationDays ?? 90}d · +${formatCurrency(leadVip.dailyEarnings ?? Math.round(leadVip.principalAmount * 0.25))} at 00:00 EAT`
                  : 'Tap to explore VIP plans earning 25% daily at 00:00 Uganda Time.'}
              </p>
            </div>
          </div>

          <span className="w-9 h-9 rounded-lg bg-[#2563EB] text-white flex items-center justify-center shrink-0">
            {bellExpanded ? (
              <ChevronUp className="w-4 h-4 stroke-[2.5]" />
            ) : (
              <ChevronDown className="w-4 h-4 stroke-[2.5]" />
            )}
          </span>
        </button>

        {bellExpanded && (
          <div className="border-t-2 border-[#2563EB] bg-[#EFF6FF] px-4 sm:px-5 py-4 space-y-3">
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
      <section className="bg-white border border-[#93C5FD] rounded-2xl p-4 sm:p-5 shadow-xs space-y-3">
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
        <div className="bg-gradient-to-br from-[#1E40AF] via-[#1D4ED8] to-[#2563EB] border border-[#1E40AF] text-white rounded-2xl p-4 sm:p-6 shadow-sm flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2">
            <span className="text-xs sm:text-sm font-medium text-[#DBEAFE]">
              Account Balance
            </span>
            <Wallet className="w-5 h-5 text-[#BFDBFE] shrink-0" aria-hidden="true" />
          </div>
          <div className="mt-3 sm:mt-4">
            <p className="font-mono text-xl sm:text-3xl font-bold text-white tabular-nums">
              {formatCurrency(activeInvestor.cashBalance)}
            </p>
            <p className="mt-1.5 text-xs text-[#BFDBFE]">
              Available wallet balance
            </p>
          </div>
        </div>

        <div className="bg-[#EFF6FF] border border-[#93C5FD] rounded-2xl p-4 sm:p-6 shadow-xs flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2">
            <span className="text-xs sm:text-sm font-semibold text-[#1E3A8A]">
              Today&apos;s Earnings
            </span>
            <TrendingUp className="w-5 h-5 text-[#2563EB] shrink-0" aria-hidden="true" />
          </div>
          <div className="mt-3 sm:mt-4">
            <p className="font-mono text-xl sm:text-3xl font-bold text-[#1E3A8A] tabular-nums">
              {formatCurrency(activeInvestor.todayEarnings)}
            </p>
            <p className="mt-1.5 text-xs text-[#1E40AF]/80">
              {expectedDailyIncome > 0
                ? `Next 00:00 Uganda Time: +${formatCurrency(expectedDailyIncome)} in ${ugandaTime.countdownLabel}`
                : 'Daily income posts automatically at 00:00 Uganda Time (EAT).'}
            </p>
            <p className="mt-0.5 text-[11px] font-mono text-[#2563EB] tabular-nums">
              Uganda Time: {ugandaTime.timeLabel}
            </p>
          </div>
        </div>

        <div className="col-span-2 sm:col-span-1 bg-[#EFF6FF] border border-[#93C5FD] rounded-2xl p-4 sm:p-6 shadow-xs flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2">
            <span className="text-xs sm:text-sm font-semibold text-[#1E3A8A]">
              Total Withdraw
            </span>
            <ArrowUpFromLine className="w-5 h-5 text-[#2563EB] shrink-0" aria-hidden="true" />
          </div>
          <div className="mt-3 sm:mt-4">
            <p className="font-mono text-xl sm:text-3xl font-bold text-[#1E3A8A] tabular-nums">
              {formatCurrency(totalWithdraw)}
            </p>
            <p className="mt-1.5 text-xs text-[#1E40AF]/80">
              {totalWithdraw > 0
                ? 'Cumulative completed withdrawals.'
                : 'No completed withdrawals yet.'}
            </p>
          </div>
        </div>
      </section>

      {/* Two-Column Action Buttons: DEPOSIT & WITHDRAW (Extra Large & Bold) */}
      <section className="grid grid-cols-2 gap-3.5 sm:gap-6">
        <button
          type="button"
          disabled={launchLock.isLocked}
          onClick={() => openModal('deposit')}
          className={`border-2 rounded-2xl px-4 sm:px-6 py-7 sm:py-8 flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4 transition-all min-h-[116px] sm:min-h-[124px] ${
            launchLock.isLocked
              ? 'bg-[#F1F5F9] border-[#CBD5E1] text-[#64748B] cursor-not-allowed shadow-xs'
              : 'bg-gradient-to-br from-[#1E3A8A] via-[#1D4ED8] to-[#2563EB] border-[#1E3A8A] text-white shadow-lg hover:from-[#1E40AF] hover:to-[#1D4ED8] active:scale-[0.99] cursor-pointer'
          }`}
        >
          <span
            className={`w-14 h-14 sm:w-16 sm:h-16 rounded-2xl flex items-center justify-center shrink-0 ${
              launchLock.isLocked
                ? 'bg-[#E2E8F0] border border-[#CBD5E1] text-[#475569]'
                : 'bg-white/20 border border-white/35 text-white'
            }`}
          >
            {launchLock.isLocked ? (
              <Lock className="w-7 h-7 sm:w-8 sm:h-8 stroke-[2.5]" />
            ) : (
              <ArrowDownToLine className="w-7 h-7 sm:w-8 sm:h-8 stroke-[2.75]" />
            )}
          </span>
          <span className="text-center sm:text-left">
            <span
              className={`block text-xl sm:text-3xl font-black tracking-wider uppercase leading-none ${
                launchLock.isLocked ? 'text-[#475569]' : 'text-white'
              }`}
            >
              DEPOSIT
            </span>
            <span
              className={`block text-[11px] sm:text-xs font-semibold mt-1 ${
                launchLock.isLocked ? 'text-[#64748B]' : 'text-[#DBEAFE]'
              }`}
            >
              {launchLock.isLocked
                ? 'Locked · Opens Dec 7, 12:00 Noon'
                : 'Add funds via MTN / Airtel Mobile Money'}
            </span>
          </span>
        </button>

        <button
          type="button"
          disabled={launchLock.isLocked}
          onClick={() => openModal('withdraw')}
          className={`border-2 rounded-2xl px-4 sm:px-6 py-7 sm:py-8 flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4 transition-all min-h-[116px] sm:min-h-[124px] ${
            launchLock.isLocked
              ? 'bg-[#F1F5F9] border-[#CBD5E1] text-[#64748B] cursor-not-allowed shadow-xs'
              : 'bg-white border-[#2563EB] shadow-lg hover:bg-[#EFF6FF] active:scale-[0.99] cursor-pointer'
          }`}
        >
          <span
            className={`w-14 h-14 sm:w-16 sm:h-16 rounded-2xl flex items-center justify-center shrink-0 ${
              launchLock.isLocked
                ? 'bg-[#E2E8F0] text-[#475569]'
                : hasActiveBell
                ? 'bg-[#2563EB] text-white'
                : 'bg-[#DBEAFE] text-[#1D4ED8]'
            }`}
          >
            {launchLock.isLocked ? (
              <Lock className="w-7 h-7 sm:w-8 sm:h-8 stroke-[2.5]" />
            ) : (
              <ArrowUpFromLine className="w-7 h-7 sm:w-8 sm:h-8 stroke-[2.75]" />
            )}
          </span>
          <span className="text-center sm:text-left">
            <span
              className={`block text-xl sm:text-3xl font-black tracking-wider uppercase leading-none ${
                launchLock.isLocked ? 'text-[#475569]' : 'text-[#1E3A8A]'
              }`}
            >
              WITHDRAW
            </span>
            <span
              className={`block text-[11px] sm:text-xs font-bold mt-1 ${
                launchLock.isLocked
                  ? 'text-[#64748B]'
                  : hasActiveBell
                  ? 'text-[#2563EB]'
                  : 'text-[#B45309]'
              }`}
            >
              {launchLock.isLocked
                ? 'Locked · Opens Dec 7, 12:00 Noon'
                : hasActiveBell
                ? 'Cash out (9AM – 8PM EAT)'
                : 'Active Bell required'}
            </span>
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

          <div className="bg-white border border-[#93C5FD] rounded-2xl shadow-xs overflow-hidden">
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

          <div className="bg-white border border-[#93C5FD] rounded-2xl shadow-xs overflow-hidden">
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
                                tx.type === 'withdraw'
                                  ? status === 'pending'
                                    ? 'text-[#2563EB]'
                                    : status === 'rejected'
                                    ? 'text-[#DC2626]'
                                    : 'text-[#059669]'
                                  : status === 'pending'
                                  ? 'text-[#B45309]'
                                  : status === 'rejected'
                                  ? 'text-[#B91C1C]'
                                  : 'text-[#059669]'
                              }`}
                            >
                              {tx.type === 'withdraw'
                                ? status === 'pending'
                                  ? 'Under Review'
                                  : status === 'rejected'
                                  ? 'Rejected'
                                  : 'Completed'
                                : status === 'pending'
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

      {/* Interactive VIP & Referral Earning Table */}
      <div id="earning-table-section">
        <EarningTable
          availableBalance={planPurchasableBalance}
          ownedPlanIds={activeVips.map((v) => v.fundId)}
          isLocked={launchLock.isLocked}
          onSelectPlan={() => onNavigate('vip-plan')}
        />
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
              {modalMode === 'withdraw' && (
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 space-y-2.5">
                  <div className="grid grid-cols-3 gap-2">
                    {/* Stage 1: Requested (Red) */}
                    <div
                      className={`rounded-lg border px-2 py-2 text-center transition-colors ${
                        withdrawPromptStage === 'requested'
                          ? 'bg-[#FEF2F2] border-[#DC2626] text-[#DC2626] ring-1 ring-[#DC2626]'
                          : 'bg-[#FEF2F2]/70 border-[#FECACA] text-[#DC2626]'
                      }`}
                    >
                      <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-[#DC2626] text-white text-[10px] font-bold mb-1">
                        {withdrawPromptStage === 'requested' ? '1' : '✓'}
                      </span>
                      <p className="text-[11px] font-bold leading-tight">Requested</p>
                    </div>

                    {/* Stage 2: Under Review (Blue) */}
                    <div
                      className={`rounded-lg border px-2 py-2 text-center transition-colors ${
                        withdrawPromptStage === 'under_review'
                          ? 'bg-[#EFF6FF] border-[#2563EB] text-[#1D4ED8] ring-1 ring-[#2563EB]'
                          : withdrawPromptStage === 'completed'
                          ? 'bg-[#EFF6FF]/70 border-[#BFDBFE] text-[#2563EB]'
                          : 'bg-white border-[#BFDBFE] text-[#2563EB]/75'
                      }`}
                    >
                      <span
                        className={`inline-flex items-center justify-center w-5 h-5 rounded-full text-[10px] font-bold mb-1 ${
                          withdrawPromptStage === 'under_review' ||
                          withdrawPromptStage === 'completed'
                            ? 'bg-[#2563EB] text-white'
                            : 'bg-[#DBEAFE] text-[#2563EB]'
                        }`}
                      >
                        {withdrawPromptStage === 'completed' ? '✓' : '2'}
                      </span>
                      <p className="text-[11px] font-bold leading-tight">Under Review</p>
                    </div>

                    {/* Stage 3: Completed (Green) */}
                    <div
                      className={`rounded-lg border px-2 py-2 text-center transition-colors ${
                        withdrawPromptStage === 'completed'
                          ? 'bg-[#ECFDF5] border-[#059669] text-[#047857] ring-1 ring-[#059669]'
                          : 'bg-white border-[#A7F3D0] text-[#059669]/75'
                      }`}
                    >
                      <span
                        className={`inline-flex items-center justify-center w-5 h-5 rounded-full text-[10px] font-bold mb-1 ${
                          withdrawPromptStage === 'completed'
                            ? 'bg-[#059669] text-white'
                            : 'bg-[#D1FAE5] text-[#059669]'
                        }`}
                      >
                        {withdrawPromptStage === 'completed' ? '✓' : '3'}
                      </span>
                      <p className="text-[11px] font-bold leading-tight">Completed</p>
                    </div>
                  </div>
                </div>
              )}

              {modalMode === 'deposit' && submittedDepositReceipt ? (
                <div className="space-y-4">
                  <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] p-4 space-y-1.5">
                    <p className="text-xs font-bold text-[#1D4ED8]">
                      Deposit Submitted — Pending Admin Approval
                    </p>
                    <p className="text-xs text-[#334155] leading-relaxed">
                      Your Mobile Money transfer details have been logged. Once Admin verifies the
                      payment receipt, your Account Balance updates automatically.
                    </p>
                  </div>

                  <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#64748B]">Network</span>
                      <span className="font-bold text-[#0F172A]">
                        {submittedDepositReceipt.account.networkLabel}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#64748B]">Paid To</span>
                      <span className="font-mono font-semibold text-[#0F172A] text-right">
                        {submittedDepositReceipt.account.phoneNumber} ·{' '}
                        {submittedDepositReceipt.account.accountName}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#64748B]">Sender Number</span>
                      <span className="font-mono font-semibold text-[#0F172A]">
                        {submittedDepositReceipt.senderPhone}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#64748B]">Transaction ID</span>
                      <span className="font-mono font-bold text-[#2563EB]">
                        {submittedDepositReceipt.referenceCode}
                      </span>
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t border-[#E2E8F0] font-bold">
                      <span className="text-[#0F172A]">Deposit Amount</span>
                      <span className="font-mono text-[#059669] tabular-nums">
                        +{formatCurrency(submittedDepositReceipt.amount)}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        setSubmittedDepositReceipt(null);
                        setActionError(null);
                        setActionSuccess(null);
                      }}
                      className="flex-1 min-h-[44px] py-2.5 px-3 rounded-xl border border-[#E2E8F0] bg-white text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC] cursor-pointer"
                    >
                      New Deposit
                    </button>
                    <button
                      type="button"
                      onClick={() => setModalMode(null)}
                      className="flex-1 min-h-[44px] py-2.5 px-3 rounded-xl bg-[#2563EB] text-white text-xs font-semibold hover:bg-[#1D4ED8] cursor-pointer"
                    >
                      Done
                    </button>
                  </div>
                </div>
              ) : modalMode === 'withdraw' && (submittedWithdrawTx || submittedWithdrawFallback) ? (
                <div className="space-y-4">
                  <div
                    className={`rounded-xl border p-4 space-y-2 ${
                      withdrawPromptStage === 'completed'
                        ? 'bg-[#ECFDF5] border-[#A7F3D0]'
                        : withdrawPromptStage === 'rejected'
                        ? 'bg-[#FEF2F2] border-[#FECACA]'
                        : 'bg-[#EFF6FF] border-[#BFDBFE]'
                    }`}
                  >
                    <p
                      className={`text-xs font-bold ${
                        withdrawPromptStage === 'completed'
                          ? 'text-[#047857]'
                          : withdrawPromptStage === 'rejected'
                          ? 'text-[#B91C1C]'
                          : 'text-[#1D4ED8]'
                      }`}
                    >
                      {withdrawPromptStage === 'completed'
                        ? 'Completed — Withdrawal Approved'
                        : withdrawPromptStage === 'rejected'
                        ? 'Rejected — Amount Refunded to Balance'
                        : 'Under Review by Admin (9:00 AM – 8:00 PM EAT)'}
                    </p>
                    <p className="text-xs text-[#334155] leading-relaxed">
                      {withdrawPromptStage === 'completed'
                        ? 'Your payout has been approved and marked completed by Admin.'
                        : withdrawPromptStage === 'rejected'
                        ? 'This withdrawal request was rejected and the full requested amount was returned to your balance.'
                        : 'Your withdrawal request has been received. Status updates automatically to Completed once Admin approves.'}
                    </p>
                  </div>

                  <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-[#64748B]">Reference</span>
                      <span className="font-mono font-bold text-[#0F172A]">
                        {submittedWithdrawTx?.referenceCode ?? submittedWithdrawFallback?.referenceCode}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[#64748B]">Requested</span>
                      <span className="font-mono font-semibold text-[#DC2626] tabular-nums">
                        {formatCurrency(
                          submittedWithdrawTx?.amount ??
                            submittedWithdrawFallback?.requestedAmount ??
                            0
                        )}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[#64748B]">15% Tax</span>
                      <span className="font-mono font-semibold text-[#B45309] tabular-nums">
                        -
                        {formatCurrency(
                          submittedWithdrawTx?.taxAmount ??
                            submittedWithdrawFallback?.taxAmount ??
                            0
                        )}
                      </span>
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t border-[#E2E8F0] font-bold">
                      <span className="text-[#0F172A]">Net Payout</span>
                      <span className="font-mono text-[#059669] tabular-nums">
                        {formatCurrency(
                          submittedWithdrawTx?.netAmount ??
                            submittedWithdrawFallback?.netAmount ??
                            0
                        )}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5">
                    {todayWithdrawCount < maxDailyWithdrawals && withdrawalWindow.isOpen && (
                      <button
                        type="button"
                        onClick={() => {
                          setSubmittedWithdrawTxId(null);
                          setSubmittedWithdrawFallback(null);
                          setActionError(null);
                          setActionSuccess(null);
                        }}
                        className="flex-1 min-h-[44px] py-2.5 px-3 rounded-xl border border-[#E2E8F0] bg-white text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC] cursor-pointer"
                      >
                        New Request
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setModalMode(null)}
                      className="flex-1 min-h-[44px] py-2.5 px-3 rounded-xl bg-[#2563EB] text-white text-xs font-semibold hover:bg-[#1D4ED8] cursor-pointer"
                    >
                      Done
                    </button>
                  </div>
                </div>
              ) : (
                <>
              {modalMode === 'withdraw' && activePendingWithdraw && (
                <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[#1D4ED8]">
                    Latest withdrawal ({activePendingWithdraw.referenceCode ?? 'WDR'}) is Under Review
                  </span>
                  <span className="font-mono font-bold text-[#1D4ED8] tabular-nums">
                    {formatCurrency(activePendingWithdraw.netAmount ?? activePendingWithdraw.amount)}
                  </span>
                </div>
              )}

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
                    className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-[#2563EB] text-white text-xs font-semibold hover:bg-[#1D4ED8] transition-colors cursor-pointer"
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
                    withdrawalWindow.isOpen && todayWithdrawCount < maxDailyWithdrawals
                      ? 'bg-[#ECFDF5] border-[#A7F3D0]'
                      : 'bg-[#FEF2F2] border-[#FECACA]'
                  }`}
                >
                  <Clock
                    className={`w-4 h-4 shrink-0 mt-0.5 ${
                      withdrawalWindow.isOpen && todayWithdrawCount < maxDailyWithdrawals
                        ? 'text-[#059669]'
                        : 'text-[#B91C1C]'
                    }`}
                    aria-hidden="true"
                  />
                  <div className="space-y-0.5">
                    <p
                      className={`text-xs font-bold ${
                        withdrawalWindow.isOpen && todayWithdrawCount < maxDailyWithdrawals
                          ? 'text-[#065F46]'
                          : 'text-[#991B1B]'
                      }`}
                    >
                      Admin Approved Withdrawals (9:00 AM – 8:00 PM EAT) ·{' '}
                      {!withdrawalWindow.isOpen
                        ? 'Closed Now'
                        : todayWithdrawCount < maxDailyWithdrawals
                        ? `${maxDailyWithdrawals - todayWithdrawCount} of ${maxDailyWithdrawals} left today`
                        : 'Daily Limit Reached (2/2 Used)'}
                    </p>
                    <p
                      className={`text-[11px] leading-relaxed ${
                        withdrawalWindow.isOpen && todayWithdrawCount < maxDailyWithdrawals
                          ? 'text-[#065F46]/90'
                          : 'text-[#991B1B]/90'
                      }`}
                    >
                      Current Uganda time: {withdrawalWindow.currentTimeLabel}. Withdrawals are
                      reviewed and approved by Admin from 9:00 AM to 8:00 PM EAT (max{' '}
                      {maxDailyWithdrawals} per day, resets 00:00 EAT). 15% tax applies.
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
                    <span>Net Payout After Tax</span>
                    <span className="font-mono text-[#059669] tabular-nums">
                      {formatCurrency(withdrawNetAmount)}
                    </span>
                  </div>
                </div>
              )}

              {modalMode === 'deposit' ? (
                <div className="space-y-3.5">
                  <div className="space-y-2">
                    <p className="text-xs font-medium text-[#0F172A]">
                      Select Mobile Money Receiver
                    </p>
                    <div className="grid grid-cols-1 gap-2.5">
                      {MOBILE_MONEY_ACCOUNTS.map((account) => {
                        const isSelected = selectedMomoNetwork === account.id;
                        const isMtn = account.id === 'mtn';
                        const isCopied = copiedMomoNetwork === account.id;
                        return (
                          <div
                            key={account.id}
                            role="button"
                            tabIndex={0}
                            onClick={() => setSelectedMomoNetwork(account.id)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                setSelectedMomoNetwork(account.id);
                              }
                            }}
                            aria-pressed={isSelected}
                            className={`rounded-xl border-2 p-3.5 transition-all cursor-pointer ${
                              isSelected
                                ? 'border-[#2563EB] bg-[#EFF6FF]/70 shadow-xs'
                                : 'border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#93C5FD]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2.5">
                              <div className="min-w-0 space-y-1">
                                <div className="flex items-center gap-2">
                                  <span
                                    className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-extrabold tracking-wide uppercase border ${
                                      isMtn
                                        ? 'bg-[#FEF08A] text-[#854D0E] border-[#FACC15]'
                                        : 'bg-[#FEE2E2] text-[#991B1B] border-[#FCA5A5]'
                                    }`}
                                  >
                                    {account.shortLabel}
                                  </span>
                                  <span className="text-xs font-bold text-[#0F172A]">
                                    {account.networkLabel}
                                  </span>
                                </div>
                                <p className="font-mono text-base font-extrabold text-[#1E3A8A] tabular-nums">
                                  {account.phoneNumber}
                                </p>
                                <p className="text-xs font-semibold text-[#334155]">
                                  {account.accountName}
                                </p>
                              </div>

                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  void handleCopyMomoNumber(account);
                                }}
                                className={`min-h-[38px] px-3 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors ${
                                  isCopied
                                    ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#047857]'
                                    : 'bg-white border-[#CBD5E1] text-[#0F172A] hover:bg-[#F1F5F9]'
                                }`}
                              >
                                {isCopied ? (
                                  <>
                                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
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
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] p-3.5 space-y-1">
                    <p className="text-xs font-bold text-[#1D4ED8] inline-flex items-center gap-1.5">
                      <Smartphone className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      How to Deposit via {selectedMomoAccount.networkLabel}
                    </p>
                    <p className="text-xs text-[#334155] leading-relaxed">
                      Send{' '}
                      <span className="font-mono font-bold text-[#0F172A]">
                        {formatCurrency(amountInput > 0 ? amountInput : 10000)}
                      </span>{' '}
                      to{' '}
                      <span className="font-mono font-bold text-[#1E3A8A]">
                        {selectedMomoAccount.phoneNumber}
                      </span>{' '}
                      (<span className="font-bold">{selectedMomoAccount.accountName}</span>), then
                      enter your sending phone number and the SMS Transaction ID below.
                    </p>
                  </div>

                  <div>
                    <label
                      htmlFor="momo-sender-phone"
                      className="block text-xs font-medium text-[#0F172A] mb-1.5"
                    >
                      Your Mobile Money Number
                    </label>
                    <input
                      id="momo-sender-phone"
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
                      htmlFor="momo-transaction-id"
                      className="block text-xs font-medium text-[#0F172A] mb-1.5"
                    >
                      Mobile Money Transaction ID
                    </label>
                    <input
                      id="momo-transaction-id"
                      type="text"
                      required
                      minLength={4}
                      value={transactionIdInput}
                      onChange={(e) => setTransactionIdInput(e.target.value)}
                      placeholder="Enter Transaction ID from SMS receipt"
                      className="w-full px-3.5 py-2.5 font-mono text-sm bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                    />
                  </div>
                </div>
              ) : (
                <div>
                  <label
                    htmlFor="wallet-dest"
                    className="block text-xs font-medium text-[#0F172A] mb-1.5"
                  >
                    Destination Phone / Account
                  </label>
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
                          disabled={!isWithdrawalAccountBound}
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
                </div>
              )}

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

              {modalMode === 'deposit' ? (
                <button
                  type="submit"
                  className="w-full py-3 rounded-xl text-sm font-semibold transition-colors min-h-[44px] inline-flex items-center justify-center gap-2 bg-[#2563EB] text-white hover:bg-[#1D4ED8] cursor-pointer"
                >
                  <Smartphone className="w-4 h-4 shrink-0" aria-hidden="true" />
                  Submit {selectedMomoAccount.shortLabel} Deposit ({formatCurrency(amountInput)})
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={
                    !withdrawalWindow.isOpen ||
                    !hasActiveBell ||
                    Boolean(activeInvestor.withdrawFrozen) ||
                    !isWithdrawalAccountBound ||
                    todayWithdrawCount >= maxDailyWithdrawals
                  }
                  className={`w-full py-3 rounded-xl text-sm font-semibold transition-colors min-h-[44px] inline-flex items-center justify-center gap-2 ${
                    !withdrawalWindow.isOpen ||
                    !hasActiveBell ||
                    Boolean(activeInvestor.withdrawFrozen) ||
                    !isWithdrawalAccountBound ||
                    todayWithdrawCount >= maxDailyWithdrawals
                      ? 'bg-[#E2E8F0] text-[#64748B] cursor-not-allowed'
                      : 'bg-[#2563EB] text-white hover:bg-[#1D4ED8] cursor-pointer'
                  }`}
                >
                  {activeInvestor.withdrawFrozen
                    ? 'Withdrawals Frozen on Account'
                    : !isWithdrawalAccountBound
                    ? 'Bind Account in My account First'
                    : !hasActiveBell
                    ? 'Withdrawal Locked (Active Bell Required)'
                    : !withdrawalWindow.isOpen
                    ? 'Withdrawals Open 9:00 AM – 8:00 PM EAT'
                    : todayWithdrawCount >= maxDailyWithdrawals
                    ? `Daily Limit Reached (${maxDailyWithdrawals}/${maxDailyWithdrawals} Today)`
                    : `Submit Withdrawal for Approval (${formatCurrency(withdrawNetAmount)} Net)`}
                </button>
              )}
                </>
              )}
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
