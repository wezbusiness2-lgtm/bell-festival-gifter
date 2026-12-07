import { useMemo, useState } from 'react';
import { Download, Lock, Search } from 'lucide-react';
import { VIP_PLANS } from '../data/vipPlans';
import { VipPlan } from '../types/investment';
import { WITHDRAW_TAX_RATE, formatCurrency } from '../utils/finance';

interface EarningTableProps {
  availableBalance?: number;
  ownedPlanIds?: string[];
  isLocked?: boolean;
  onSelectPlan?: (plan: VipPlan) => void;
  title?: string;
  subtitle?: string;
}

type TableMode = 'vip-yield' | 'referral-commissions';
type TierFilter = 'all' | 'starter' | 'executive' | 'affordable';

const UNIT_MULTIPLIERS = [1, 2, 3, 5] as const;

export function EarningTable({
  availableBalance,
  ownedPlanIds = [],
  isLocked = false,
  onSelectPlan,
  title = 'VIP Earning Table',
  subtitle = '25% daily income credited at 00:00 EAT across a 90-day cycle · Capital recovered by Day 4',
}: EarningTableProps) {
  const [tableMode, setTableMode] = useState<TableMode>('vip-yield');
  const [tierFilter, setTierFilter] = useState<TierFilter>('all');
  const [units, setUnits] = useState<number>(1);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedPlanId, setSelectedPlanId] = useState<string>(VIP_PLANS[0]?.id ?? '');

  const ownedSet = useMemo(() => new Set(ownedPlanIds), [ownedPlanIds]);

  const filteredPlans = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return VIP_PLANS.filter((plan) => {
      if (tierFilter === 'starter' && plan.price > 70000) return false;
      if (tierFilter === 'executive' && plan.price < 100000) return false;
      if (
        tierFilter === 'affordable' &&
        typeof availableBalance === 'number' &&
        plan.price * units > availableBalance
      ) {
        return false;
      }
      if (!q) return true;
      return (
        plan.tierLabel.toLowerCase().includes(q) ||
        plan.name.toLowerCase().includes(q) ||
        String(plan.price).includes(q)
      );
    });
  }, [tierFilter, availableBalance, units, searchTerm]);

  const activePlan = useMemo(
    () =>
      VIP_PLANS.find((p) => p.id === selectedPlanId) ??
      filteredPlans[0] ??
      VIP_PLANS[0],
    [selectedPlanId, filteredPlans]
  );

  const handleExportCsv = () => {
    const header =
      tableMode === 'vip-yield'
        ? [
            'Tier',
            'Plan Name',
            'Units',
            'Investment (UGX)',
            'Daily 25% (UGX)',
            '7-Day Income (UGX)',
            '30-Day Income (UGX)',
            '90-Day Return (UGX)',
            'Net Profit (UGX)',
            'Break-Even',
          ]
        : [
            'Tier',
            'Plan Name',
            'Units',
            'Plan Investment (UGX)',
            'Tier 1 · 20% (UGX)',
            'Tier 2 · 2% (UGX)',
            'Tier 3 · 1% (UGX)',
            'Combined 23% (UGX)',
          ];

    const rows = filteredPlans.map((plan) => {
      const price = plan.price * units;
      const daily = plan.dailyEarnings * units;
      if (tableMode === 'vip-yield') {
        const weekly = daily * 7;
        const monthly = daily * 30;
        const total = plan.totalReturn * units;
        const net = total - price;
        return [
          plan.tierLabel,
          `"${plan.name}"`,
          String(units),
          String(price),
          String(daily),
          String(weekly),
          String(monthly),
          String(total),
          String(net),
          'Day 4',
        ];
      }
      const t1 = Math.round(price * 0.2);
      const t2 = Math.round(price * 0.02);
      const t3 = Math.round(price * 0.01);
      return [
        plan.tierLabel,
        `"${plan.name}"`,
        String(units),
        String(price),
        String(t1),
        String(t2),
        String(t3),
        String(t1 + t2 + t3),
      ];
    });

    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download =
      tableMode === 'vip-yield'
        ? `bell-festival-vip-earning-table-${units}x.csv`
        : `bell-festival-referral-table-${units}x.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const selectedCapital = activePlan.price * units;
  const selectedDaily = activePlan.dailyEarnings * units;
  const selectedTotalReturn = activePlan.totalReturn * units;
  const selectedNetProfit = selectedTotalReturn - selectedCapital;
  const selectedDailyNetCashOut = Math.round(selectedDaily * (1 - WITHDRAW_TAX_RATE));

  return (
    <section
      aria-label="VIP Earning Table"
      className="bg-white border border-[#93C5FD] rounded-2xl shadow-xs overflow-hidden"
    >
      {/* Top Header & Primary Controls */}
      <div className="px-4 sm:px-6 py-4 sm:py-5 border-b border-[#BFDBFE] bg-gradient-to-r from-[#EFF6FF] to-white flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#2563EB]">
            Bell Festival Gifter · Official Schedule
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#1E3A8A] leading-tight mt-0.5">
            {title}
          </h2>
          <p className="text-xs text-[#475569] mt-1">{subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Mode Switcher */}
          <div className="inline-flex items-center gap-1 p-1 bg-[#DBEAFE]/70 border border-[#93C5FD] rounded-xl">
            <button
              type="button"
              onClick={() => setTableMode('vip-yield')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tableMode === 'vip-yield'
                  ? 'bg-[#2563EB] text-white shadow-xs'
                  : 'text-[#1E3A8A] hover:bg-white/60'
              }`}
            >
              VIP Daily Yields
            </button>
            <button
              type="button"
              onClick={() => setTableMode('referral-commissions')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tableMode === 'referral-commissions'
                  ? 'bg-[#2563EB] text-white shadow-xs'
                  : 'text-[#1E3A8A] hover:bg-white/60'
              }`}
            >
              Team Bonus (20·2·1%)
            </button>
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 rounded-xl border border-[#93C5FD] bg-white text-xs font-semibold text-[#1E3A8A] hover:bg-[#EFF6FF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Filter Toolbar & Unit Multiplier */}
      <div className="px-4 sm:px-6 py-3.5 border-b border-[#E2E8F0] bg-[#F8FAFC] flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'all', label: 'All 12 Tiers' },
              { id: 'starter', label: 'Starter (10k–70k)' },
              { id: 'executive', label: 'Executive (100k–2M)' },
              ...(typeof availableBalance === 'number'
                ? [{ id: 'affordable' as const, label: 'Affordable Now' }]
                : []),
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setTierFilter(f.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tierFilter === f.id
                  ? 'bg-[#1E3A8A] text-white border-[#1E3A8A]'
                  : 'bg-white text-[#475569] border-[#CBD5E1] hover:text-[#0F172A]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 sm:flex-initial min-w-[160px]">
            <Search
              className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search tier or amount"
              aria-label="Search VIP tiers"
              className="w-full sm:w-44 pl-8 pr-3 py-1.5 text-xs bg-white border border-[#CBD5E1] rounded-lg text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
            />
          </div>

          <div className="inline-flex items-center gap-1 bg-white border border-[#CBD5E1] rounded-lg p-0.5">
            <span className="px-2 text-[11px] font-medium text-[#64748B] whitespace-nowrap">
              Qty
            </span>
            {UNIT_MULTIPLIERS.map((qty) => (
              <button
                key={qty}
                type="button"
                onClick={() => setUnits(qty)}
                className={`px-2.5 py-1 rounded-md text-xs font-mono font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  units === qty
                    ? 'bg-[#2563EB] text-white'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {qty}x
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Selected Plan Live Breakdown Strip */}
      <div className="px-4 sm:px-6 py-3.5 border-b border-[#BFDBFE] bg-[#EFF6FF]/60 grid grid-cols-2 sm:grid-cols-5 gap-3 sm:gap-4 items-center">
        <div className="col-span-2 sm:col-span-1">
          <p className="text-[11px] font-medium text-[#475569]">
            Focused Plan{units > 1 ? ` · ${units}x` : ''}
          </p>
          <p className="text-sm font-bold text-[#1E3A8A] truncate mt-0.5">
            {activePlan.tierLabel} · {activePlan.name}
          </p>
        </div>
        <div>
          <p className="text-[11px] font-medium text-[#475569]">Capital Required</p>
          <p className="font-mono text-sm font-bold text-[#0F172A] tabular-nums mt-0.5">
            {formatCurrency(selectedCapital)}
          </p>
        </div>
        <div>
          <p className="text-[11px] font-medium text-[#475569]">Daily Credit (00:00 EAT)</p>
          <p className="font-mono text-sm font-bold text-[#059669] tabular-nums mt-0.5">
            +{formatCurrency(selectedDaily)}
          </p>
        </div>
        <div>
          <p className="text-[11px] font-medium text-[#475569]">Daily After 15% Fee</p>
          <p className="font-mono text-sm font-bold text-[#1E3A8A] tabular-nums mt-0.5">
            {formatCurrency(selectedDailyNetCashOut)}
          </p>
        </div>
        <div className="col-span-2 sm:col-span-1 sm:text-right">
          <p className="text-[11px] font-medium text-[#475569]">90-Day Net Profit</p>
          <p className="font-mono text-sm font-extrabold text-[#059669] tabular-nums mt-0.5">
            +{formatCurrency(selectedNetProfit)}
          </p>
        </div>
      </div>

      {/* Responsive Table */}
      {filteredPlans.length === 0 ? (
        <div className="p-10 text-center space-y-2.5">
          <p className="text-sm font-medium text-[#475569]">
            No VIP tiers match your current filter or wallet balance.
          </p>
          <button
            type="button"
            onClick={() => {
              setTierFilter('all');
              setSearchTerm('');
              setUnits(1);
            }}
            className="px-4 py-2 rounded-xl bg-[#2563EB] text-white text-xs font-semibold hover:bg-[#1D4ED8] cursor-pointer"
          >
            Reset Table Filters
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left min-w-[760px]">
            <thead>
              <tr className="border-b border-[#BFDBFE] bg-[#F8FAFC] text-[11px] font-bold text-[#475569] uppercase tracking-wider">
                <th className="sticky left-0 z-10 bg-[#F8FAFC] px-4 sm:px-5 py-3 border-r border-[#E2E8F0]">
                  Tier &amp; Plan
                </th>
                <th className="px-4 py-3 text-right whitespace-nowrap">
                  Investment{units > 1 ? ` (${units}x)` : ''}
                </th>
                {tableMode === 'vip-yield' ? (
                  <>
                    <th className="px-4 py-3 text-right whitespace-nowrap text-[#059669]">
                      Daily (25%)
                    </th>
                    <th className="px-4 py-3 text-right whitespace-nowrap">
                      Weekly (7d)
                    </th>
                    <th className="px-4 py-3 text-right whitespace-nowrap">
                      Monthly (30d)
                    </th>
                    <th className="px-4 py-3 text-right whitespace-nowrap">
                      90-Day Return
                    </th>
                    <th className="px-4 py-3 text-right whitespace-nowrap text-[#059669]">
                      Net Profit
                    </th>
                    <th className="px-4 py-3 text-center whitespace-nowrap">
                      Break-Even
                    </th>
                  </>
                ) : (
                  <>
                    <th className="px-4 py-3 text-right whitespace-nowrap text-[#1D4ED8]">
                      Tier 1 (20%)
                    </th>
                    <th className="px-4 py-3 text-right whitespace-nowrap">
                      Tier 2 (2%)
                    </th>
                    <th className="px-4 py-3 text-right whitespace-nowrap">
                      Tier 3 (1%)
                    </th>
                    <th className="px-4 py-3 text-right whitespace-nowrap text-[#059669]">
                      Total Team (23%)
                    </th>
                  </>
                )}
                {onSelectPlan && (
                  <th className="px-4 sm:px-5 py-3 text-right whitespace-nowrap">
                    Action
                  </th>
                )}
              </tr>
            </thead>

            <tbody className="divide-y divide-[#E2E8F0] text-xs sm:text-sm">
              {filteredPlans.map((plan) => {
                const isSelected = activePlan.id === plan.id;
                const isOwned = ownedSet.has(plan.id);
                const price = plan.price * units;
                const daily = plan.dailyEarnings * units;
                const weekly = daily * 7;
                const monthly = daily * 30;
                const totalReturn = plan.totalReturn * units;
                const netProfit = totalReturn - price;
                const tier1 = Math.round(price * 0.2);
                const tier2 = Math.round(price * 0.02);
                const tier3 = Math.round(price * 0.01);
                const teamTotal = tier1 + tier2 + tier3;
                const canAfford =
                  typeof availableBalance === 'number' ? availableBalance >= plan.price : true;

                return (
                  <tr
                    key={plan.id}
                    onClick={() => setSelectedPlanId(plan.id)}
                    className={`group transition-colors cursor-pointer ${
                      isSelected ? 'bg-[#EFF6FF]' : 'bg-white hover:bg-[#F8FAFC]'
                    }`}
                  >
                    <td
                      className={`sticky left-0 z-10 px-4 sm:px-5 py-3 border-r border-[#E2E8F0] transition-colors ${
                        isSelected
                          ? 'bg-[#EFF6FF]'
                          : 'bg-white group-hover:bg-[#F8FAFC]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-mono text-[11px] font-bold text-[#2563EB]">
                            {plan.tierLabel}
                            {isOwned ? ' · Active' : ''}
                          </p>
                          <p className="font-semibold text-[#0F172A] whitespace-nowrap">
                            {plan.name}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="px-4 py-3 text-right font-mono font-bold text-[#0F172A] tabular-nums whitespace-nowrap">
                      {formatCurrency(price)}
                    </td>

                    {tableMode === 'vip-yield' ? (
                      <>
                        <td className="px-4 py-3 text-right font-mono font-bold text-[#059669] tabular-nums whitespace-nowrap">
                          +{formatCurrency(daily)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-medium text-[#0F172A] tabular-nums whitespace-nowrap">
                          {formatCurrency(weekly)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-medium text-[#0F172A] tabular-nums whitespace-nowrap">
                          {formatCurrency(monthly)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-bold text-[#1E3A8A] tabular-nums whitespace-nowrap">
                          {formatCurrency(totalReturn)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-bold text-[#059669] tabular-nums whitespace-nowrap">
                          +{formatCurrency(netProfit)}
                        </td>
                        <td className="px-4 py-3 text-center font-mono text-xs font-semibold text-[#475569] whitespace-nowrap">
                          Day 4
                        </td>
                      </>
                    ) : (
                      <>
                        <td className="px-4 py-3 text-right font-mono font-bold text-[#1D4ED8] tabular-nums whitespace-nowrap">
                          +{formatCurrency(tier1)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-semibold text-[#0F172A] tabular-nums whitespace-nowrap">
                          +{formatCurrency(tier2)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-semibold text-[#0F172A] tabular-nums whitespace-nowrap">
                          +{formatCurrency(tier3)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-extrabold text-[#059669] tabular-nums whitespace-nowrap">
                          +{formatCurrency(teamTotal)}
                        </td>
                      </>
                    )}

                    {onSelectPlan && (
                      <td
                        className="px-4 sm:px-5 py-3 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          disabled={isLocked}
                          onClick={() => onSelectPlan(plan)}
                          className={`inline-flex items-center justify-center gap-1 min-h-[34px] px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                            isLocked
                              ? 'bg-[#E2E8F0] text-[#64748B] cursor-not-allowed'
                              : canAfford
                              ? 'bg-[#2563EB] text-white hover:bg-[#1D4ED8] cursor-pointer'
                              : 'bg-[#EFF6FF] border border-[#93C5FD] text-[#1D4ED8] hover:bg-[#DBEAFE] cursor-pointer'
                          }`}
                        >
                          {isLocked ? (
                            <>
                              <Lock className="w-3 h-3 shrink-0" aria-hidden="true" />
                              Locked
                            </>
                          ) : (
                            'Invest'
                          )}
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Clean Schedule Footnotes */}
      <div className="px-4 sm:px-6 py-3.5 border-t border-[#E2E8F0] bg-[#F8FAFC] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#475569]">
        <span>
          Daily yield (25%) posts automatically at 00:00 Uganda Time (EAT) · Cycle: 90 days · Check-in: +UGX 300/day
        </span>
        <span className="font-mono text-[#1E3A8A] font-semibold">
          Withdrawals: 9:00 AM – 8:00 PM EAT (15% tax)
        </span>
      </div>
    </section>
  );
}
