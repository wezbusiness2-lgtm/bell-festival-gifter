import { useEffect, useRef, useState } from 'react';
import { AlertCircle, Bell, CheckCircle2, Loader2, X } from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { VIP_PLAN_IMAGE_URL } from '../data/funds';
import { AppView, VipPlan } from '../types/investment';
import { formatCurrency } from '../utils/finance';

interface VipPlanViewProps {
  onNavigate: (view: AppView) => void;
}

interface PurchasePromptState {
  plan: VipPlan;
  stage: 'loading' | 'success' | 'error';
  errorMessage?: string;
}

export function VipPlanView({ onNavigate }: VipPlanViewProps) {
  const {
    vipPlans,
    activeInvestor,
    planPurchasableBalance,
    unspentRegistrationBonus,
    investVipPlan,
  } = usePlatform();
  const [vipImgFailed, setVipImgFailed] = useState(false);
  const [purchasePrompt, setPurchasePrompt] = useState<PurchasePromptState | null>(null);
  const purchaseTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (purchaseTimerRef.current !== null) {
        window.clearTimeout(purchaseTimerRef.current);
      }
    };
  }, []);

  const handleInvestVip = (plan: VipPlan) => {
    if (purchasePrompt) return;

    setPurchasePrompt({
      plan,
      stage: 'loading',
    });

    purchaseTimerRef.current = window.setTimeout(() => {
      purchaseTimerRef.current = null;
      const res = investVipPlan(plan.id);
      if (!res.ok) {
        setPurchasePrompt({
          plan,
          stage: 'error',
          errorMessage: res.error ?? 'Could not activate plan.',
        });
        return;
      }
      setPurchasePrompt({
        plan,
        stage: 'success',
      });
    }, 1000);
  };

  const closePurchasePrompt = () => {
    if (purchasePrompt?.stage === 'loading') return;
    setPurchasePrompt(null);
  };

  return (
    <div className="max-w-[1160px] mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6 pb-28 lg:pb-14">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#BFDBFE] pb-5">
        <div>
          <p className="text-xs font-medium text-[#2563EB]">Curated Yield Plans</p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#1E3A8A] mt-0.5">
            Vip plan
          </h1>
          <p className="mt-1.5 text-sm text-[#475569]">
            12 VIP investment tiers from UGX 10,000 to UGX 2,000,000 — 25% daily income credited automatically at 00:00 Uganda Time (EAT) for 90 days.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div className="text-left sm:text-right bg-[#EFF6FF] border border-[#93C5FD] rounded-xl px-4 py-2.5">
            <span className="text-xs text-[#1E40AF] font-medium">Available for Plans</span>
            <p className="font-mono text-lg font-bold text-[#1E3A8A] tabular-nums">
              {formatCurrency(planPurchasableBalance)}
            </p>
            {unspentRegistrationBonus > 0 && (
              <p className="text-[11px] text-[#475569] mt-0.5">
                Wallet: {formatCurrency(activeInvestor.cashBalance)} (Excludes{' '}
                {formatCurrency(unspentRegistrationBonus)} reg. bonus)
              </p>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5 sm:gap-4">
        {vipPlans.map((plan) => (
          <article
            key={plan.id}
            className="bg-white border border-[#93C5FD] rounded-2xl p-4 shadow-xs flex flex-col justify-between gap-3"
          >
            <div>
              <div className="flex items-center gap-3">
                <div className="relative w-14 h-14 rounded-xl overflow-hidden bg-[#EFF6FF] border border-[#BFDBFE] shrink-0">
                  {!vipImgFailed ? (
                    <img
                      src={VIP_PLAN_IMAGE_URL}
                      alt={`${plan.tierLabel} · ${plan.name} Bell Festival festive edition`}
                      referrerPolicy="no-referrer"
                      draggable={false}
                      onError={() => setVipImgFailed(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#FFFBEB] to-[#FEF3C7] text-[#92400E]">
                      <Bell className="w-5 h-5" aria-hidden="true" />
                    </div>
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-mono font-bold text-[#2563EB]">
                      {plan.tierLabel}
                    </span>
                    <span className="font-mono text-[#64748B] truncate">
                      {plan.dailyYieldPercent}%/d · {plan.durationDays}d
                    </span>
                  </div>
                  <h2 className="font-display text-lg font-bold text-[#0F172A] leading-tight truncate mt-0.5">
                    {plan.name}
                  </h2>
                </div>
              </div>

              <p className="mt-2 text-[11px] leading-snug text-[#64748B] line-clamp-2">
                {plan.description}
              </p>

              <dl className="mt-3 pt-2.5 border-t border-[#E2E8F0] space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <dt className="text-[#64748B]">Investment</dt>
                  <dd className="font-mono font-bold text-[#0F172A] tabular-nums">
                    {formatCurrency(plan.price)}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#64748B]">Daily (25%)</dt>
                  <dd className="font-mono font-semibold text-[#059669] tabular-nums">
                    +{formatCurrency(plan.dailyEarnings)}/day
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#64748B]">90-Day Return</dt>
                  <dd className="font-mono font-semibold text-[#0F172A] tabular-nums">
                    {formatCurrency(plan.totalReturn)}
                  </dd>
                </div>
              </dl>
            </div>

            <button
              type="button"
              disabled={Boolean(purchasePrompt)}
              onClick={() => handleInvestVip(plan)}
              className="w-full min-h-[40px] py-2 px-3 rounded-xl bg-[#2563EB] text-white text-xs font-bold hover:bg-[#1D4ED8] disabled:opacity-60 transition-colors cursor-pointer"
            >
              Invest {formatCurrency(plan.price)}
            </button>
          </article>
        ))}
      </div>

      {/* Purchasing VIP Prompt Modal */}
      {purchasePrompt && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="vip-purchase-title"
          className="fixed inset-0 z-50 bg-[#0F172A]/45 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="bg-white border border-[#E2E8F0] rounded-t-3xl sm:rounded-2xl max-w-md w-full p-6 space-y-5 shadow-xl">
            <div className="w-10 h-1.5 bg-[#CBD5E1] rounded-full mx-auto sm:hidden" />

            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
              <div className="flex items-center gap-2.5">
                <span
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    purchasePrompt.stage === 'success'
                      ? 'bg-[#ECFDF5] text-[#059669]'
                      : purchasePrompt.stage === 'error'
                      ? 'bg-[#FEF2F2] text-[#DC2626]'
                      : 'bg-[#EFF6FF] text-[#2563EB]'
                  }`}
                >
                  {purchasePrompt.stage === 'loading' ? (
                    <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
                  ) : purchasePrompt.stage === 'success' ? (
                    <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                  ) : (
                    <AlertCircle className="w-5 h-5" aria-hidden="true" />
                  )}
                </span>
                <div>
                  <h2 id="vip-purchase-title" className="text-base font-bold text-[#0F172A]">
                    {purchasePrompt.stage === 'loading'
                      ? 'Purchasing bell...'
                      : purchasePrompt.stage === 'success'
                      ? 'Bell Purchased successfully'
                      : 'Bell Purchase Failed'}
                  </h2>
                  <p className="text-xs text-[#64748B]">
                    {purchasePrompt.plan.tierLabel} · {purchasePrompt.plan.name}
                  </p>
                </div>
              </div>

              {purchasePrompt.stage !== 'loading' && (
                <button
                  type="button"
                  onClick={closePurchasePrompt}
                  aria-label="Close purchase prompt"
                  className="w-9 h-9 rounded-full border border-[#E2E8F0] flex items-center justify-center text-[#0F172A] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* 2-Step Purchase Progress Bar */}
            <div className="grid grid-cols-2 gap-2">
              <div
                className={`rounded-xl border px-3 py-2.5 text-center transition-colors ${
                  purchasePrompt.stage === 'loading'
                    ? 'bg-[#EFF6FF] border-[#2563EB] text-[#1D4ED8] ring-1 ring-[#2563EB]'
                    : purchasePrompt.stage === 'success'
                    ? 'bg-[#EFF6FF]/70 border-[#BFDBFE] text-[#2563EB]'
                    : 'bg-[#FEF2F2] border-[#FECACA] text-[#DC2626]'
                }`}
              >
                <p className="text-xs font-bold">
                  {purchasePrompt.stage === 'loading' ? 'Purchasing bell...' : '✓ Purchasing bell'}
                </p>
              </div>
              <div
                className={`rounded-xl border px-3 py-2.5 text-center transition-colors ${
                  purchasePrompt.stage === 'success'
                    ? 'bg-[#ECFDF5] border-[#059669] text-[#047857] ring-1 ring-[#059669]'
                    : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#94A3B8]'
                }`}
              >
                <p className="text-xs font-bold">Bell Purchased successfully</p>
              </div>
            </div>

            {purchasePrompt.stage === 'loading' && (
              <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] p-5 text-center space-y-2.5">
                <div className="w-12 h-12 rounded-2xl bg-[#2563EB] text-white flex items-center justify-center mx-auto">
                  <Bell className="w-6 h-6 animate-bounce" aria-hidden="true" />
                </div>
                <p className="text-sm font-bold text-[#1E3A8A]">Purchasing bell...</p>
                <p className="text-xs text-[#1E40AF]">
                  Activating {purchasePrompt.plan.tierLabel} · {purchasePrompt.plan.name} (
                  {formatCurrency(purchasePrompt.plan.price)}) on your account.
                </p>
              </div>
            )}

            {purchasePrompt.stage === 'success' && (
              <div className="space-y-4">
                <div className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] p-4 space-y-2">
                  <div className="flex items-center gap-2 text-[#047857]">
                    <Bell className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <p className="text-sm font-bold">Bell Purchased successfully</p>
                  </div>
                  <p className="text-xs text-[#065F46] leading-relaxed">
                    {purchasePrompt.plan.tierLabel} · {purchasePrompt.plan.name} is now active in
                    My Bell. Daily income (+{formatCurrency(purchasePrompt.plan.dailyEarnings)}/day)
                    posts automatically at 00:00 Uganda Time (EAT).
                  </p>
                </div>

                <dl className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-2 text-xs">
                  <div className="flex justify-between">
                    <dt className="text-[#64748B]">Amount Paid</dt>
                    <dd className="font-mono font-bold text-[#0F172A] tabular-nums">
                      {formatCurrency(purchasePrompt.plan.price)}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#64748B]">Daily Earnings (25%)</dt>
                    <dd className="font-mono font-semibold text-[#059669] tabular-nums">
                      +{formatCurrency(purchasePrompt.plan.dailyEarnings)} / day
                    </dd>
                  </div>
                  <div className="flex justify-between pt-2 border-t border-[#E2E8F0]">
                    <dt className="font-semibold text-[#0F172A]">90-Day Total Return</dt>
                    <dd className="font-mono font-bold text-[#0F172A] tabular-nums">
                      {formatCurrency(purchasePrompt.plan.totalReturn)}
                    </dd>
                  </div>
                </dl>

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      closePurchasePrompt();
                      onNavigate('my-page');
                    }}
                    className="flex-1 min-h-[44px] py-2.5 px-3 rounded-xl bg-[#2563EB] text-white text-xs font-semibold hover:bg-[#1D4ED8] cursor-pointer"
                  >
                    View My Bell
                  </button>
                  <button
                    type="button"
                    onClick={closePurchasePrompt}
                    className="flex-1 min-h-[44px] py-2.5 px-3 rounded-xl border border-[#93C5FD] bg-[#EFF6FF] text-[#1D4ED8] text-xs font-semibold hover:bg-[#DBEAFE] cursor-pointer"
                  >
                    Done
                  </button>
                </div>
              </div>
            )}

            {purchasePrompt.stage === 'error' && (
              <div className="space-y-4">
                <div
                  role="alert"
                  className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-4 text-xs text-[#B91C1C] leading-relaxed"
                >
                  {purchasePrompt.errorMessage}
                </div>

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      closePurchasePrompt();
                      onNavigate('my-page');
                    }}
                    className="flex-1 min-h-[44px] py-2.5 px-3 rounded-xl bg-[#2563EB] text-white text-xs font-semibold hover:bg-[#1D4ED8] cursor-pointer"
                  >
                    Go to Deposit
                  </button>
                  <button
                    type="button"
                    onClick={closePurchasePrompt}
                    className="flex-1 min-h-[44px] py-2.5 px-3 rounded-xl border border-[#E2E8F0] bg-white text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC] cursor-pointer"
                  >
                    Close
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
