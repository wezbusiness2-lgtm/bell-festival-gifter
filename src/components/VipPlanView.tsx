import { useState } from 'react';
import { usePlatform } from '../context/PlatformContext';
import { AppView, InvestmentFund } from '../types/investment';
import { formatCurrency } from '../utils/finance';
import { FundMarketplace } from './FundMarketplace';

interface VipPlanViewProps {
  selectedFundForModal: InvestmentFund | null;
  onSelectFundForModal: (fund: InvestmentFund | null) => void;
  onNavigate: (view: AppView) => void;
}

export function VipPlanView({
  selectedFundForModal,
  onSelectFundForModal,
  onNavigate,
}: VipPlanViewProps) {
  const { vipPlans, activeInvestor, investVipPlan } = usePlatform();
  const [subTab, setSubTab] = useState<'vip' | 'funds'>('vip');
  const [statusError, setStatusError] = useState<string | null>(null);
  const [statusSuccess, setStatusSuccess] = useState<string | null>(null);

  const handleInvestVip = (planId: string, planName: string, price: number) => {
    setStatusError(null);
    setStatusSuccess(null);

    const res = investVipPlan(planId);
    if (!res.ok) {
      setStatusError(res.error ?? 'Could not activate plan.');
      return;
    }

    setStatusSuccess(
      `Activated ${planName} (${formatCurrency(price)}). Today's earnings and active investments have been updated.`
    );
  };

  return (
    <div className="max-w-[1160px] mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6 pb-28 lg:pb-14">
      {/* Header & Sub-tab Selector */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E2E8F0] pb-5">
        <div>
          <p className="text-xs font-medium text-[#2563EB]">Curated Yield Plans</p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#0F172A] mt-0.5">
            Vip plan &amp; Festival Funds
          </h1>
          <p className="mt-1.5 text-sm text-[#64748B]">
            12 VIP investment tiers from UGX 10,000 to UGX 2,000,000 — all calculated at 25% daily for 90 days.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div className="text-left sm:text-right mr-2">
            <span className="text-xs text-[#64748B]">Account Balance</span>
            <p className="font-mono text-lg font-bold text-[#0F172A] tabular-nums">
              {formatCurrency(activeInvestor.cashBalance)}
            </p>
          </div>

          <div className="inline-flex items-center gap-1 p-1 bg-[#E8EEF7] border border-[#E2E8F0] rounded-xl">
            <button
              type="button"
              onClick={() => setSubTab('vip')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                subTab === 'vip'
                  ? 'bg-white text-[#0F172A] shadow-xs'
                  : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              Vip plan
            </button>
            <button
              type="button"
              onClick={() => setSubTab('funds')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                subTab === 'funds'
                  ? 'bg-white text-[#0F172A] shadow-xs'
                  : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              Festival Funds
            </button>
          </div>
        </div>
      </div>

      {statusError && (
        <div
          role="alert"
          className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3"
        >
          <span>{statusError}</span>
          <button
            type="button"
            onClick={() => onNavigate('my-page')}
            className="font-semibold underline underline-offset-2 cursor-pointer"
          >
            Go to Deposit on My page
          </button>
        </div>
      )}

      {statusSuccess && (
        <div
          role="status"
          className="text-xs text-[#059669] bg-[#ECFDF5] border border-[#A7F3D0] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3"
        >
          <span>{statusSuccess}</span>
          <button
            type="button"
            onClick={() => onNavigate('my-page')}
            className="font-semibold underline underline-offset-2 cursor-pointer"
          >
            View on My page
          </button>
        </div>
      )}

      {subTab === 'vip' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {vipPlans.map((plan) => (
            <article
              key={plan.id}
              className="bg-white border border-[#E2E8F0] rounded-2xl p-6 shadow-xs flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono font-semibold text-[#2563EB]">
                    {plan.tierLabel}
                  </span>
                  <span className="font-mono text-[#64748B]">
                    {plan.dailyYieldPercent}% Daily · {plan.durationDays} Days
                  </span>
                </div>

                <h2 className="font-display text-2xl font-semibold text-[#0F172A] mt-2">
                  {plan.name}
                </h2>
                <p className="mt-2 text-xs leading-relaxed text-[#64748B]">
                  {plan.description}
                </p>

                <dl className="mt-5 pt-4 border-t border-[#E2E8F0] space-y-2.5 text-sm">
                  <div className="flex justify-between">
                    <dt className="text-[#64748B]">Plan Investment</dt>
                    <dd className="font-mono font-bold text-[#0F172A] tabular-nums">
                      {formatCurrency(plan.price)}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#64748B]">Daily Earnings (25%)</dt>
                    <dd className="font-mono font-semibold text-[#059669] tabular-nums">
                      +{formatCurrency(plan.dailyEarnings)} / day
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#64748B]">90-Day Total Return</dt>
                    <dd className="font-mono font-semibold text-[#0F172A] tabular-nums">
                      {formatCurrency(plan.totalReturn)}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="mt-6 pt-4 border-t border-[#E2E8F0]">
                <button
                  type="button"
                  onClick={() => handleInvestVip(plan.id, `${plan.tierLabel} · ${plan.name}`, plan.price)}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#2563EB] text-white text-xs font-semibold hover:bg-[#1D4ED8] transition-colors cursor-pointer"
                >
                  Invest {formatCurrency(plan.price)}
                </button>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="-mx-4 sm:-mx-6 -my-10">
          <FundMarketplace
            selectedFundForModal={selectedFundForModal}
            onSelectFundForModal={onSelectFundForModal}
            onNavigateVault={() => onNavigate('my-page')}
          />
        </div>
      )}
    </div>
  );
}
