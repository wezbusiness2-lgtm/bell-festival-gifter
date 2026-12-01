import { useMemo, useState } from 'react';
import {
  ArrowDownToLine,
  ArrowLeft,
  ArrowUpFromLine,
  Gift,
  Search,
  Shield,
  SlidersHorizontal,
  UserCheck,
  Users,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { AppView } from '../types/investment';
import { formatCurrency, formatShortDate } from '../utils/finance';

interface AdminDashboardViewProps {
  onNavigate: (view: AppView) => void;
}

export function AdminDashboardView({ onNavigate }: AdminDashboardViewProps) {
  const {
    investors,
    holdings,
    transactions,
    vipPlans,
    adminGrantProductAndBonus,
    adminAdjustBalance,
  } = usePlatform();

  // Grant Free Product & Bonus state
  const [grantInvestorId, setGrantInvestorId] = useState<string>(investors[0]?.id ?? '');
  const [grantPlanId, setGrantPlanId] = useState<string>(vipPlans[0]?.id ?? '');
  const [grantBonusAmount, setGrantBonusAmount] = useState<string>('0');
  const [grantNote, setGrantNote] = useState<string>('');
  const [grantSuccess, setGrantSuccess] = useState<string | null>(null);
  const [grantError, setGrantError] = useState<string | null>(null);

  // Adjustments state
  const [adjustInvestorId, setAdjustInvestorId] = useState<string>(investors[0]?.id ?? '');
  const [adjustField, setAdjustField] = useState<'cashBalance' | 'todayEarnings'>('cashBalance');
  const [adjustMode, setAdjustMode] = useState<'credit' | 'debit'>('credit');
  const [adjustAmount, setAdjustAmount] = useState<string>('5000');
  const [adjustReason, setAdjustReason] = useState<string>('');
  const [adjustSuccess, setAdjustSuccess] = useState<string | null>(null);
  const [adjustError, setAdjustError] = useState<string | null>(null);

  // Investor directory search
  const [searchQuery, setSearchQuery] = useState('');

  const {
    totalInvestors,
    totalActiveInvestors,
    totalDeposit,
    totalWithdraw,
    investorMetricsMap,
  } = useMemo(() => {
    const activeVipCountByOwner = new Map<string, number>();
    for (const h of holdings) {
      if (h.originType === 'vip_plan') {
        activeVipCountByOwner.set(h.ownerId, (activeVipCountByOwner.get(h.ownerId) ?? 0) + 1);
      }
    }

    let depositSum = 0;
    let withdrawSum = 0;
    const depositByOwner = new Map<string, number>();
    const withdrawByOwner = new Map<string, number>();

    for (const tx of transactions) {
      if (tx.type === 'deposit') {
        depositSum += tx.amount;
        depositByOwner.set(tx.ownerId, (depositByOwner.get(tx.ownerId) ?? 0) + tx.amount);
      } else if (tx.type === 'withdraw') {
        withdrawSum += tx.amount;
        withdrawByOwner.set(tx.ownerId, (withdrawByOwner.get(tx.ownerId) ?? 0) + tx.amount);
      }
    }

    const activeInvestorIds = new Set<string>();
    for (const inv of investors) {
      if ((activeVipCountByOwner.get(inv.id) ?? 0) > 0) {
        activeInvestorIds.add(inv.id);
      }
    }

    const metrics = new Map<
      string,
      { activeVipCount: number; deposits: number; withdrawals: number }
    >();
    for (const inv of investors) {
      metrics.set(inv.id, {
        activeVipCount: activeVipCountByOwner.get(inv.id) ?? 0,
        deposits: depositByOwner.get(inv.id) ?? 0,
        withdrawals: withdrawByOwner.get(inv.id) ?? 0,
      });
    }

    return {
      totalInvestors: investors.length,
      totalActiveInvestors: activeInvestorIds.size,
      totalDeposit: depositSum,
      totalWithdraw: withdrawSum,
      investorMetricsMap: metrics,
    };
  }, [investors, holdings, transactions]);

  const investorNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const inv of investors) {
      map.set(inv.id, `${inv.name} (@${inv.username})`);
    }
    return map;
  }, [investors]);

  const recentAdminTransactions = useMemo(
    () =>
      transactions
        .filter((tx) => tx.type === 'admin_bonus' || tx.type === 'admin_adjustment')
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(0, 10),
    [transactions]
  );

  const filteredInvestors = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return investors;
    return investors.filter(
      (inv) =>
        inv.name.toLowerCase().includes(q) ||
        inv.username.toLowerCase().includes(q) ||
        inv.phoneNumber.toLowerCase().includes(q)
    );
  }, [investors, searchQuery]);

  const handleGrantSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setGrantError(null);
    setGrantSuccess(null);

    const parsedBonus = Number(grantBonusAmount || '0');
    const res = adminGrantProductAndBonus({
      investorId: grantInvestorId,
      planId: grantPlanId || undefined,
      bonusAmount: parsedBonus,
      note: grantNote,
    });

    if (!res.ok) {
      setGrantError(res.error ?? 'Could not grant free product or bonus.');
      return;
    }

    const targetLabel = investorNameById.get(grantInvestorId) ?? 'investor';
    const selectedPlan = vipPlans.find((p) => p.id === grantPlanId);
    const parts: string[] = [];
    if (selectedPlan) parts.push(`free ${selectedPlan.tierLabel}`);
    if (parsedBonus > 0) parts.push(`${formatCurrency(parsedBonus)} bonus`);

    setGrantSuccess(`Granted ${parts.join(' + ')} to ${targetLabel}.`);
    setGrantNote('');
  };

  const handleAdjustSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setAdjustError(null);
    setAdjustSuccess(null);

    const parsedAmount = Number(adjustAmount);
    const res = adminAdjustBalance({
      investorId: adjustInvestorId,
      field: adjustField,
      mode: adjustMode,
      amount: parsedAmount,
      reason: adjustReason,
    });

    if (!res.ok) {
      setAdjustError(res.error ?? 'Could not apply adjustment.');
      return;
    }

    const targetLabel = investorNameById.get(adjustInvestorId) ?? 'investor';
    const fieldLabel = adjustField === 'cashBalance' ? 'Account Balance' : "Today's Earnings";
    setAdjustSuccess(
      `Applied ${adjustMode === 'credit' ? '+' : '-'}${formatCurrency(parsedAmount)} ${fieldLabel} adjustment for ${targetLabel}.`
    );
    setAdjustReason('');
  };

  const selectedAdjustInvestor = investors.find((inv) => inv.id === adjustInvestorId);

  return (
    <div className="max-w-[1160px] mx-auto px-4 sm:px-6 py-5 sm:py-8 space-y-6 pb-28 lg:pb-14">
      {/* Header */}
      <section className="bg-white border border-[#E2E8F0] rounded-2xl p-5 sm:p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <span className="w-12 h-12 rounded-xl bg-[#0F172A] text-white flex items-center justify-center shrink-0">
            <Shield className="w-6 h-6" aria-hidden="true" />
          </span>
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#0F172A]">
              Admin Dashboard
            </h1>
            <p className="text-xs sm:text-sm text-[#64748B] mt-0.5">
              Platform overview, investor totals, free product &amp; bonus grants, and balance adjustments.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('my-account')}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-xs font-semibold text-[#0F172A] hover:bg-white transition-colors min-h-[44px] cursor-pointer self-start sm:self-auto"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Back to My account
        </button>
      </section>

      {/* 4 Platform Totals KPI Cards */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-5">
        <div className="bg-white border border-[#E2E8F0] rounded-2xl p-4 sm:p-5 shadow-xs flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2">
            <span className="text-xs sm:text-sm font-medium text-[#475569]">
              Total Investors
            </span>
            <Users className="w-5 h-5 text-[#2563EB] shrink-0" aria-hidden="true" />
          </div>
          <div className="mt-3">
            <p className="font-mono text-2xl sm:text-3xl font-bold text-[#0F172A] tabular-nums">
              {totalInvestors}
            </p>
            <p className="mt-1 text-xs text-[#64748B]">All registered accounts</p>
          </div>
        </div>

        <div className="bg-white border border-[#E2E8F0] rounded-2xl p-4 sm:p-5 shadow-xs flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2">
            <span className="text-xs sm:text-sm font-medium text-[#475569]">
              Total Active Investors
            </span>
            <UserCheck className="w-5 h-5 text-[#059669] shrink-0" aria-hidden="true" />
          </div>
          <div className="mt-3">
            <p className="font-mono text-2xl sm:text-3xl font-bold text-[#059669] tabular-nums">
              {totalActiveInvestors}
            </p>
            <p className="mt-1 text-xs text-[#64748B]">Accounts with active Bell</p>
          </div>
        </div>

        <div className="bg-white border border-[#E2E8F0] rounded-2xl p-4 sm:p-5 shadow-xs flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2">
            <span className="text-xs sm:text-sm font-medium text-[#475569]">
              Total Deposit
            </span>
            <ArrowDownToLine className="w-5 h-5 text-[#2563EB] shrink-0" aria-hidden="true" />
          </div>
          <div className="mt-3">
            <p className="font-mono text-lg sm:text-2xl font-bold text-[#0F172A] tabular-nums">
              {formatCurrency(totalDeposit)}
            </p>
            <p className="mt-1 text-xs text-[#64748B]">Cumulative investor deposits</p>
          </div>
        </div>

        <div className="bg-white border border-[#E2E8F0] rounded-2xl p-4 sm:p-5 shadow-xs flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2">
            <span className="text-xs sm:text-sm font-medium text-[#475569]">
              Total Withdraw
            </span>
            <ArrowUpFromLine className="w-5 h-5 text-[#B45309] shrink-0" aria-hidden="true" />
          </div>
          <div className="mt-3">
            <p className="font-mono text-lg sm:text-2xl font-bold text-[#0F172A] tabular-nums">
              {formatCurrency(totalWithdraw)}
            </p>
            <p className="mt-1 text-xs text-[#64748B]">Cumulative withdrawals</p>
          </div>
        </div>
      </section>

      {/* Admin Controls: Grant Free Product & Bonus + Adjustments */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Grant Free Product and Bonus */}
        <form
          onSubmit={handleGrantSubmit}
          className="bg-white border border-[#E2E8F0] rounded-2xl p-5 sm:p-6 shadow-xs space-y-4"
        >
          <div className="flex items-center gap-3 border-b border-[#E2E8F0] pb-3.5">
            <span className="w-10 h-10 rounded-xl bg-[#ECFDF5] text-[#059669] flex items-center justify-center shrink-0">
              <Gift className="w-5 h-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="font-sans text-base font-bold text-[#0F172A]">
                Grant Free Product &amp; Bonus
              </h2>
              <p className="text-xs text-[#64748B]">
                Activate a free VIP plan product and/or credit a bonus without charging balance.
              </p>
            </div>
          </div>

          <div>
            <label htmlFor="grant-investor" className="block text-xs font-medium text-[#0F172A] mb-1.5">
              Target Investor
            </label>
            <select
              id="grant-investor"
              value={grantInvestorId}
              onChange={(e) => setGrantInvestorId(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
            >
              {investors.map((inv) => (
                <option key={inv.id} value={inv.id}>
                  {inv.name} (@{inv.username}) · {formatCurrency(inv.cashBalance)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="grant-plan" className="block text-xs font-medium text-[#0F172A] mb-1.5">
              Free VIP Product
            </label>
            <select
              id="grant-plan"
              value={grantPlanId}
              onChange={(e) => setGrantPlanId(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
            >
              <option value="">None (Bonus Credit Only)</option>
              {vipPlans.map((plan) => (
                <option key={plan.id} value={plan.id}>
                  {plan.tierLabel} · {plan.name} (Value {formatCurrency(plan.price)} · +{formatCurrency(plan.dailyEarnings)}/day)
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="grant-bonus" className="block text-xs font-medium text-[#0F172A] mb-1.5">
              Bonus Amount (UGX)
            </label>
            <div className="flex flex-wrap gap-1.5 mb-2">
              {[0, 3000, 10000, 25000, 50000].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setGrantBonusAmount(String(preset))}
                  className={`px-2.5 py-1 rounded-lg text-xs font-mono border cursor-pointer ${
                    Number(grantBonusAmount) === preset
                      ? 'bg-[#059669] text-white border-[#059669]'
                      : 'bg-[#F8FAFC] text-[#0F172A] border-[#E2E8F0]'
                  }`}
                >
                  {preset === 0 ? 'No Bonus' : preset.toLocaleString()}
                </button>
              ))}
            </div>
            <input
              id="grant-bonus"
              type="number"
              min={0}
              step={500}
              value={grantBonusAmount}
              onChange={(e) => setGrantBonusAmount(e.target.value)}
              className="w-full px-3.5 py-2.5 font-mono text-sm bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
            />
          </div>

          <div>
            <label htmlFor="grant-note" className="block text-xs font-medium text-[#0F172A] mb-1.5">
              Grant Note (Optional)
            </label>
            <input
              id="grant-note"
              type="text"
              value={grantNote}
              onChange={(e) => setGrantNote(e.target.value)}
              placeholder="e.g., Festival reward or top promoter bonus"
              className="w-full px-3.5 py-2.5 text-sm bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
            />
          </div>

          {grantError && (
            <p
              role="alert"
              className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-xl p-3"
            >
              {grantError}
            </p>
          )}

          {grantSuccess && (
            <p
              role="status"
              className="text-xs text-[#059669] bg-[#ECFDF5] border border-[#A7F3D0] rounded-xl p-3"
            >
              {grantSuccess}
            </p>
          )}

          <button
            type="submit"
            className="w-full min-h-[44px] py-2.5 rounded-xl bg-[#059669] text-white text-sm font-semibold hover:bg-[#047857] transition-colors cursor-pointer"
          >
            Grant Free Product &amp; Bonus
          </button>
        </form>

        {/* Adjustments */}
        <form
          onSubmit={handleAdjustSubmit}
          className="bg-white border border-[#E2E8F0] rounded-2xl p-5 sm:p-6 shadow-xs space-y-4"
        >
          <div className="flex items-center gap-3 border-b border-[#E2E8F0] pb-3.5">
            <span className="w-10 h-10 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center shrink-0">
              <SlidersHorizontal className="w-5 h-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="font-sans text-base font-bold text-[#0F172A]">Adjustments</h2>
              <p className="text-xs text-[#64748B]">
                Credit or debit an investor&apos;s Account Balance or Today&apos;s Earnings.
              </p>
            </div>
          </div>

          <div>
            <label htmlFor="adjust-investor" className="block text-xs font-medium text-[#0F172A] mb-1.5">
              Target Investor
            </label>
            <select
              id="adjust-investor"
              value={adjustInvestorId}
              onChange={(e) => setAdjustInvestorId(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
            >
              {investors.map((inv) => (
                <option key={inv.id} value={inv.id}>
                  {inv.name} (@{inv.username}) · Bal {formatCurrency(inv.cashBalance)}
                </option>
              ))}
            </select>
            {selectedAdjustInvestor && (
              <p className="mt-1.5 text-[11px] font-mono text-[#64748B] tabular-nums">
                Current Balance: {formatCurrency(selectedAdjustInvestor.cashBalance)} · Today&apos;s
                Earnings: {formatCurrency(selectedAdjustInvestor.todayEarnings)}
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <span className="block text-xs font-medium text-[#0F172A] mb-1.5">Target Field</span>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setAdjustField('cashBalance')}
                  className={`min-h-[40px] px-2 py-2 rounded-xl text-xs font-semibold border cursor-pointer ${
                    adjustField === 'cashBalance'
                      ? 'bg-[#2563EB] text-white border-[#2563EB]'
                      : 'bg-[#F8FAFC] text-[#0F172A] border-[#E2E8F0]'
                  }`}
                >
                  Balance
                </button>
                <button
                  type="button"
                  onClick={() => setAdjustField('todayEarnings')}
                  className={`min-h-[40px] px-2 py-2 rounded-xl text-xs font-semibold border cursor-pointer ${
                    adjustField === 'todayEarnings'
                      ? 'bg-[#2563EB] text-white border-[#2563EB]'
                      : 'bg-[#F8FAFC] text-[#0F172A] border-[#E2E8F0]'
                  }`}
                >
                  Earnings
                </button>
              </div>
            </div>

            <div>
              <span className="block text-xs font-medium text-[#0F172A] mb-1.5">Adjustment</span>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setAdjustMode('credit')}
                  className={`min-h-[40px] px-2 py-2 rounded-xl text-xs font-semibold border cursor-pointer ${
                    adjustMode === 'credit'
                      ? 'bg-[#059669] text-white border-[#059669]'
                      : 'bg-[#F8FAFC] text-[#0F172A] border-[#E2E8F0]'
                  }`}
                >
                  + Credit
                </button>
                <button
                  type="button"
                  onClick={() => setAdjustMode('debit')}
                  className={`min-h-[40px] px-2 py-2 rounded-xl text-xs font-semibold border cursor-pointer ${
                    adjustMode === 'debit'
                      ? 'bg-[#B91C1C] text-white border-[#B91C1C]'
                      : 'bg-[#F8FAFC] text-[#0F172A] border-[#E2E8F0]'
                  }`}
                >
                  - Debit
                </button>
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="adjust-amount" className="block text-xs font-medium text-[#0F172A] mb-1.5">
              Amount (UGX)
            </label>
            <input
              id="adjust-amount"
              type="number"
              min={1}
              step={500}
              required
              value={adjustAmount}
              onChange={(e) => setAdjustAmount(e.target.value)}
              className="w-full px-3.5 py-2.5 font-mono text-sm bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
            />
          </div>

          <div>
            <label htmlFor="adjust-reason" className="block text-xs font-medium text-[#0F172A] mb-1.5">
              Adjustment Reason
            </label>
            <input
              id="adjust-reason"
              type="text"
              value={adjustReason}
              onChange={(e) => setAdjustReason(e.target.value)}
              placeholder="e.g., Manual deposit verification or payout correction"
              className="w-full px-3.5 py-2.5 text-sm bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
            />
          </div>

          {adjustError && (
            <p
              role="alert"
              className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-xl p-3"
            >
              {adjustError}
            </p>
          )}

          {adjustSuccess && (
            <p
              role="status"
              className="text-xs text-[#059669] bg-[#ECFDF5] border border-[#A7F3D0] rounded-xl p-3"
            >
              {adjustSuccess}
            </p>
          )}

          <button
            type="submit"
            className="w-full min-h-[44px] py-2.5 rounded-xl bg-[#0F172A] text-white text-sm font-semibold hover:bg-[#1E293B] transition-colors cursor-pointer"
          >
            Apply Adjustment
          </button>
        </form>
      </section>

      {/* Investor Accounts Directory */}
      <section className="bg-white border border-[#E2E8F0] rounded-2xl shadow-xs overflow-hidden">
        <div className="px-5 sm:px-6 py-4 border-b border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-sans text-base font-bold text-[#0F172A]">
              Investor Accounts ({filteredInvestors.length})
            </h2>
            <p className="text-xs text-[#64748B]">
              Select any investor to pre-fill Grant or Adjustment controls.
            </p>
          </div>

          <div className="relative w-full sm:w-64">
            <Search
              className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name, username, phone..."
              aria-label="Search investors"
              className="w-full pl-9 pr-3 py-2 text-xs bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
            />
          </div>
        </div>

        <div className="divide-y divide-[#E2E8F0]">
          {filteredInvestors.map((inv) => {
            const m = investorMetricsMap.get(inv.id) ?? {
              activeVipCount: 0,
              deposits: 0,
              withdrawals: 0,
            };
            const isActiveInvestor = m.activeVipCount > 0;

            return (
              <div
                key={inv.id}
                className="px-5 sm:px-6 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-[#F8FAFC] transition-colors"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                    <p className="text-sm font-bold text-[#0F172A]">{inv.name}</p>
                    <span className="text-xs font-mono text-[#64748B]">
                      @{inv.username} · {inv.phoneNumber}
                    </span>
                    <span
                      className={`text-[11px] font-bold ${
                        isActiveInvestor ? 'text-[#059669]' : 'text-[#64748B]'
                      }`}
                    >
                      {isActiveInvestor
                        ? `Active (${m.activeVipCount} VIP)`
                        : 'Inactive (No Bell)'}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono text-[#475569] tabular-nums">
                    <span>Balance: {formatCurrency(inv.cashBalance)}</span>
                    <span>Earnings: {formatCurrency(inv.todayEarnings)}</span>
                    <span>Deposits: {formatCurrency(m.deposits)}</span>
                    <span>Withdrawals: {formatCurrency(m.withdrawals)}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setGrantInvestorId(inv.id);
                      setGrantSuccess(null);
                      setGrantError(null);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="min-h-[36px] px-3 py-1.5 rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] text-[#059669] text-xs font-semibold hover:bg-[#D1FAE5] cursor-pointer"
                  >
                    Grant
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAdjustInvestorId(inv.id);
                      setAdjustSuccess(null);
                      setAdjustError(null);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="min-h-[36px] px-3 py-1.5 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] text-[#2563EB] text-xs font-semibold hover:bg-[#DBEAFE] cursor-pointer"
                  >
                    Adjust
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Recent Admin Grants & Adjustments Log */}
      <section className="bg-white border border-[#E2E8F0] rounded-2xl shadow-xs overflow-hidden">
        <div className="px-5 sm:px-6 py-4 border-b border-[#E2E8F0]">
          <h2 className="font-sans text-base font-bold text-[#0F172A]">
            Recent Grants &amp; Adjustments
          </h2>
        </div>

        {recentAdminTransactions.length === 0 ? (
          <div className="px-6 py-8 text-center text-sm text-[#64748B]">
            No admin product grants or balance adjustments have been recorded yet.
          </div>
        ) : (
          <div className="divide-y divide-[#E2E8F0]">
            {recentAdminTransactions.map((tx) => (
              <div
                key={tx.id}
                className="px-5 sm:px-6 py-3.5 flex items-center justify-between gap-4 hover:bg-[#F8FAFC]"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#0F172A] truncate">{tx.title}</p>
                  <p className="text-xs font-mono text-[#64748B] truncate">
                    {investorNameById.get(tx.ownerId) ?? tx.ownerId} · {formatShortDate(tx.createdAt)}
                    {tx.referenceCode ? ` · ${tx.referenceCode}` : ''}
                  </p>
                </div>
                <span
                  className={`font-mono text-sm font-semibold tabular-nums shrink-0 ${
                    tx.signedDelta > 0
                      ? 'text-[#059669]'
                      : tx.signedDelta < 0
                      ? 'text-[#B91C1C]'
                      : 'text-[#2563EB]'
                  }`}
                >
                  {tx.signedDelta === 0
                    ? `Free (${formatCurrency(tx.amount)})`
                    : `${tx.signedDelta > 0 ? '+' : ''}${formatCurrency(tx.signedDelta)}`}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
