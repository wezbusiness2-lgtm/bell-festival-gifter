import { useMemo, useState } from 'react';
import { Download, Headset, KeyRound, LogIn, RotateCcw, Shield, UserPlus, Users } from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { AppView } from '../types/investment';
import { formatCurrency, formatShortDate } from '../utils/finance';
import { LiveChatModal } from './LiveChatModal';
import { OfficialGroupModal } from './OfficialGroupModal';

interface MyAccountViewProps {
  onNavigate: (view: AppView) => void;
}

export function MyAccountView({ onNavigate }: MyAccountViewProps) {
  const {
    investors,
    activeInvestor,
    activeHoldings,
    activeTransactions,
    hasActiveBell,
    switchInvestor,
    resetDemoPlatform,
  } = usePlatform();

  const [txFilter, setTxFilter] = useState<'all' | 'deposit' | 'withdraw'>('all');
  const [liveChatOpen, setLiveChatOpen] = useState(false);
  const [officialGroupOpen, setOfficialGroupOpen] = useState(false);

  const activeVipsCount = useMemo(
    () => activeHoldings.filter((h) => h.originType === 'vip_plan').length,
    [activeHoldings]
  );

  const cashTransactions = useMemo(
    () => activeTransactions.filter((t) => t.type === 'deposit' || t.type === 'withdraw'),
    [activeTransactions]
  );

  const filteredTransactions = cashTransactions.filter((t) =>
    txFilter === 'all' ? true : t.type === txFilter
  );

  const totalInvested = activeHoldings.reduce((sum, h) => sum + h.currentValue, 0);

  const handleExportCsv = () => {
    const header = ['Date', 'Type', 'Title', 'Reference', 'Amount (UGX)'];
    const rows = cashTransactions.map((tx) => [
      formatShortDate(tx.createdAt),
      tx.type,
      `"${tx.title.replace(/"/g, '""')}"`,
      tx.referenceCode ?? '-',
      tx.signedDelta.toFixed(2),
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bell-festival-account-${activeInvestor.username}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-[1160px] mx-auto px-4 sm:px-6 py-5 sm:py-8 space-y-5 pb-28 lg:pb-14">
      {/* Investor Profile Header Card */}
      <section className="bg-white border border-[#E2E8F0] rounded-2xl p-5 sm:p-6 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-[#2563EB] text-white font-bold text-lg sm:text-xl flex items-center justify-center shrink-0">
              {activeInvestor.name.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#0F172A] truncate">
                {activeInvestor.name}
              </h1>
              <p className="text-xs text-[#64748B] font-mono mt-0.5 truncate">
                @{activeInvestor.username} · {activeInvestor.phoneNumber}
                {activeInvestor.email ? ` · ${activeInvestor.email}` : ''}
              </p>
              <p className="text-xs text-[#2563EB] font-mono mt-1">
                Referral Code: {activeInvestor.myReferralCode}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Switch investor profile"
              value={activeInvestor.id}
              onChange={(e) => switchInvestor(e.target.value)}
              className="px-3 py-2 text-xs font-medium bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
            >
              {investors.map((inv) => (
                <option key={inv.id} value={inv.id}>
                  Switch: {inv.name} (@{inv.username})
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={resetDemoPlatform}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E2E8F0] text-xs font-medium text-[#64748B] hover:text-[#0F172A] hover:bg-[#F8FAFC] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
          </div>
        </div>

        {/* Account Summary Figures */}
        <div className="mt-5 pt-4 border-t border-[#E2E8F0] grid grid-cols-3 gap-3 sm:gap-4">
          <div>
            <p className="text-[11px] sm:text-xs text-[#64748B]">Active VIP Plans</p>
            <p className="font-mono text-sm sm:text-lg font-bold text-[#0F172A] tabular-nums mt-0.5">
              {activeVipsCount}
            </p>
          </div>
          <div>
            <p className="text-[11px] sm:text-xs text-[#64748B]">Invested Assets</p>
            <p className="font-mono text-sm sm:text-lg font-bold text-[#0F172A] tabular-nums mt-0.5">
              {formatCurrency(totalInvested)}
            </p>
          </div>
          <div>
            <p className="text-[11px] sm:text-xs text-[#64748B]">Today&apos;s Earnings</p>
            <p className="font-mono text-sm sm:text-lg font-bold text-[#059669] tabular-nums mt-0.5">
              {formatCurrency(activeInvestor.todayEarnings)}
            </p>
          </div>
        </div>
      </section>

      {/* Account Actions Grid: Log In, Register, Reset Password */}
      <section className="grid grid-cols-3 gap-2.5 sm:gap-4">
        <button
          type="button"
          onClick={() => onNavigate('login')}
          className="bg-white border border-[#E2E8F0] rounded-2xl p-3 sm:p-4 shadow-xs text-left hover:bg-[#F8FAFC] transition-colors cursor-pointer min-h-[44px]"
        >
          <LogIn className="w-4 h-4 sm:w-5 sm:h-5 text-[#2563EB]" />
          <p className="text-xs sm:text-sm font-semibold text-[#0F172A] mt-2">Log In</p>
          <p className="hidden sm:block text-xs text-[#64748B] mt-0.5">Phone number &amp; password</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('register')}
          className="bg-white border border-[#E2E8F0] rounded-2xl p-3 sm:p-4 shadow-xs text-left hover:bg-[#F8FAFC] transition-colors cursor-pointer min-h-[44px]"
        >
          <UserPlus className="w-4 h-4 sm:w-5 sm:h-5 text-[#059669]" />
          <p className="text-xs sm:text-sm font-semibold text-[#0F172A] mt-2">Register</p>
          <p className="hidden sm:block text-xs text-[#64748B] mt-0.5">Create new account</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('login')}
          className="bg-white border border-[#E2E8F0] rounded-2xl p-3 sm:p-4 shadow-xs text-left hover:bg-[#F8FAFC] transition-colors cursor-pointer min-h-[44px]"
        >
          <KeyRound className="w-4 h-4 sm:w-5 sm:h-5 text-[#B45309]" />
          <p className="text-xs sm:text-sm font-semibold text-[#0F172A] mt-2">Reset Password</p>
          <p className="hidden sm:block text-xs text-[#64748B] mt-0.5">Auto-reset via phone</p>
        </button>
      </section>

      {/* Support & Community: Live Chat & Official Group */}
      <section className="grid grid-cols-2 gap-2.5 sm:gap-4">
        <button
          type="button"
          onClick={() => setLiveChatOpen(true)}
          className="bg-white border border-[#E2E8F0] rounded-2xl p-3.5 sm:p-4 shadow-xs text-left hover:bg-[#F8FAFC] transition-colors cursor-pointer min-h-[56px] flex items-center gap-3"
        >
          <span className="w-10 h-10 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center shrink-0">
            <Headset className="w-5 h-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-xs sm:text-sm font-semibold text-[#0F172A]">Live Chat</p>
            <p className="text-[11px] sm:text-xs text-[#64748B] truncate mt-0.5">
              Customer support desk
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setOfficialGroupOpen(true)}
          className="bg-white border border-[#E2E8F0] rounded-2xl p-3.5 sm:p-4 shadow-xs text-left hover:bg-[#F8FAFC] transition-colors cursor-pointer min-h-[56px] flex items-center gap-3"
        >
          <span className="w-10 h-10 rounded-xl bg-[#ECFDF5] text-[#059669] flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-xs sm:text-sm font-semibold text-[#0F172A]">Official Group</p>
            <p className="text-[11px] sm:text-xs text-[#64748B] truncate mt-0.5">
              Telegram &amp; WhatsApp
            </p>
          </div>
        </button>
      </section>

      {/* Admin Dashboard Entry Card */}
      <section>
        <button
          type="button"
          onClick={() => onNavigate('admin')}
          className="w-full bg-[#0F172A] text-white border border-[#0F172A] rounded-2xl p-4 sm:p-5 shadow-xs flex items-center justify-between gap-4 hover:bg-[#1E293B] transition-colors cursor-pointer min-h-[60px]"
        >
          <div className="flex items-center gap-3.5 min-w-0 text-left">
            <span className="w-10 h-10 rounded-xl bg-white/10 text-white flex items-center justify-center shrink-0">
              <Shield className="w-5 h-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-bold text-white">Admin Dashboard</p>
              <p className="text-xs text-[#CBD5E1] truncate mt-0.5">
                Totals, free product &amp; bonus grants, and adjustments
              </p>
            </div>
          </div>
          <span className="px-3 py-1.5 rounded-lg bg-[#2563EB] text-white text-xs font-semibold shrink-0">
            Open
          </span>
        </button>
      </section>

      {/* Transactions History */}
      <section className="bg-white border border-[#E2E8F0] rounded-2xl shadow-xs overflow-hidden">
        <div className="px-5 sm:px-6 py-4 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-sans text-base font-bold text-[#0F172A]">
            Transactions History
          </h2>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'deposit', label: 'Deposits' },
                { id: 'withdraw', label: 'Withdrawals' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setTxFilter(f.id)}
                className={`px-2.5 sm:px-3 py-1 rounded-lg text-xs font-medium border cursor-pointer ${
                  txFilter === f.id
                    ? 'bg-[#2563EB] text-white border-[#2563EB]'
                    : 'bg-[#F8FAFC] text-[#64748B] border-[#E2E8F0]'
                }`}
              >
                {f.label}
              </button>
            ))}

            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1 rounded-lg border border-[#E2E8F0] bg-white text-xs font-medium text-[#0F172A] hover:bg-[#F8FAFC] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              CSV
            </button>
          </div>
        </div>

        {filteredTransactions.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#64748B]">
            No transaction activity has been recorded yet.
          </div>
        ) : (
          <div className="divide-y divide-[#E2E8F0]">
            {filteredTransactions.map((tx) => (
              <div
                key={tx.id}
                className="px-5 sm:px-6 py-3.5 flex items-center justify-between gap-4 hover:bg-[#F8FAFC]"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#0F172A] truncate">{tx.title}</p>
                  <p className="text-xs font-mono text-[#64748B]">
                    {formatShortDate(tx.createdAt)}
                    {tx.referenceCode ? ` · ${tx.referenceCode}` : ''}
                  </p>
                </div>
                <span
                  className={`font-mono text-sm font-semibold tabular-nums shrink-0 ${
                    tx.signedDelta >= 0 ? 'text-[#059669]' : 'text-[#0F172A]'
                  }`}
                >
                  {tx.signedDelta >= 0 ? '+' : ''}
                  {formatCurrency(tx.signedDelta)}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      <LiveChatModal
        open={liveChatOpen}
        investor={activeInvestor}
        hasActiveBell={hasActiveBell}
        onClose={() => setLiveChatOpen(false)}
      />

      <OfficialGroupModal
        open={officialGroupOpen}
        investorName={activeInvestor.name}
        onClose={() => setOfficialGroupOpen(false)}
      />
    </div>
  );
}
