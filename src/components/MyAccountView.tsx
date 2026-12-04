import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  Headset,
  LogOut,
  ShieldCheck,
  Users,
} from 'lucide-react';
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
    activeInvestor,
    isAuthenticated,
    activeHoldings,
    activeTransactions,
    hasActiveBell,
    isWithdrawalAccountBound,
    bindWithdrawalAccount,
    signOutInvestor,
  } = usePlatform();

  const [txFilter, setTxFilter] = useState<'all' | 'daily_income' | 'deposit' | 'withdraw'>('all');
  const [liveChatOpen, setLiveChatOpen] = useState(false);
  const [officialGroupOpen, setOfficialGroupOpen] = useState(false);

  // Bind Account state
  const [isEditingBind, setIsEditingBind] = useState(false);
  const [bindPhone, setBindPhone] = useState(
    activeInvestor.boundPhoneNumber || activeInvestor.phoneNumber || ''
  );
  const [bindName, setBindName] = useState(activeInvestor.boundName || '');
  const [currentWithdrawPass, setCurrentWithdrawPass] = useState('');
  const [bindWithdrawPass, setBindWithdrawPass] = useState('');
  const [bindVerifyPass, setBindVerifyPass] = useState('');
  const [showBindPasswords, setShowBindPasswords] = useState(false);
  const [bindError, setBindError] = useState<string | null>(null);
  const [bindSuccess, setBindSuccess] = useState<string | null>(null);

  useEffect(() => {
    setBindPhone(activeInvestor.boundPhoneNumber || activeInvestor.phoneNumber || '');
    setBindName(activeInvestor.boundName || '');
    setCurrentWithdrawPass('');
    setBindWithdrawPass('');
    setBindVerifyPass('');
    setIsEditingBind(false);
    setBindError(null);
    setBindSuccess(null);
  }, [activeInvestor.id, activeInvestor.boundPhoneNumber, activeInvestor.boundName, activeInvestor.phoneNumber]);

  const handleBindSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setBindError(null);
    setBindSuccess(null);

    const res = bindWithdrawalAccount({
      phoneNumber: bindPhone,
      registeredName: bindName,
      withdrawalPassword: bindWithdrawPass,
      verifyWithdrawalPassword: bindVerifyPass,
      currentWithdrawalPassword: isWithdrawalAccountBound ? currentWithdrawPass : undefined,
    });

    if (!res.ok) {
      setBindError(res.error ?? 'Could not bind withdrawal account.');
      return;
    }

    setCurrentWithdrawPass('');
    setBindWithdrawPass('');
    setBindVerifyPass('');
    setIsEditingBind(false);
    setBindSuccess(
      `Withdrawal account bound to ${res.data?.boundName} (${res.data?.boundPhoneNumber}).`
    );
  };

  const activeVipsCount = useMemo(
    () => activeHoldings.filter((h) => h.originType === 'vip_plan').length,
    [activeHoldings]
  );

  const cashTransactions = useMemo(
    () =>
      activeTransactions.filter(
        (t) => t.type === 'daily_income' || t.type === 'deposit' || t.type === 'withdraw'
      ),
    [activeTransactions]
  );

  const filteredTransactions = cashTransactions.filter((t) =>
    txFilter === 'all' ? true : t.type === txFilter
  );

  const totalInvested = activeHoldings.reduce((sum, h) => sum + h.currentValue, 0);

  const handleExportCsv = () => {
    const header = ['Date', 'Type', 'Status', 'Title', 'Reference', 'Transaction ID', 'Amount (UGX)'];
    const rows = cashTransactions.map((tx) => [
      formatShortDate(tx.createdAt),
      tx.type,
      tx.status ?? 'approved',
      `"${tx.title.replace(/"/g, '""')}"`,
      tx.referenceCode ?? '-',
      tx.transactionId ?? '-',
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
      <section className="bg-gradient-to-r from-[#1E3A8A] via-[#1D4ED8] to-[#2563EB] border border-[#1E40AF] text-white rounded-2xl p-5 sm:p-6 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-white text-[#1D4ED8] font-bold text-lg sm:text-xl flex items-center justify-center shrink-0 shadow-xs">
              {activeInvestor.name.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <h1 className="font-display text-2xl sm:text-3xl font-semibold text-white truncate">
                {isAuthenticated ? activeInvestor.name : 'Not Signed In'}
              </h1>
              {isAuthenticated ? (
                <>
                  <p className="text-xs text-[#DBEAFE] font-mono mt-0.5 truncate">
                    @{activeInvestor.username} · {activeInvestor.phoneNumber}
                    {activeInvestor.email ? ` · ${activeInvestor.email}` : ''}
                  </p>
                  <p className="text-xs text-[#BFDBFE] font-mono mt-1">
                    Referral Code: {activeInvestor.myReferralCode}
                  </p>
                </>
              ) : (
                <p className="text-xs text-[#DBEAFE] mt-0.5">
                  No active investor session.
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Account Summary Figures */}
        <div className="mt-5 pt-4 border-t border-white/20 grid grid-cols-3 gap-3 sm:gap-4">
          <div>
            <p className="text-[11px] sm:text-xs text-[#BFDBFE]">Active VIP Plans</p>
            <p className="font-mono text-sm sm:text-lg font-bold text-white tabular-nums mt-0.5">
              {activeVipsCount}
            </p>
          </div>
          <div>
            <p className="text-[11px] sm:text-xs text-[#BFDBFE]">Invested Assets</p>
            <p className="font-mono text-sm sm:text-lg font-bold text-white tabular-nums mt-0.5">
              {formatCurrency(totalInvested)}
            </p>
          </div>
          <div>
            <p className="text-[11px] sm:text-xs text-[#BFDBFE]">Today&apos;s Earnings</p>
            <p className="font-mono text-sm sm:text-lg font-bold text-[#A7F3D0] tabular-nums mt-0.5">
              {formatCurrency(activeInvestor.todayEarnings)}
            </p>
          </div>
        </div>
      </section>

      {/* Support & Community: Live Chat & Official Group */}
      <section className="grid grid-cols-2 gap-2.5 sm:gap-4">
        <button
          type="button"
          onClick={() => setLiveChatOpen(true)}
          className="bg-white border border-[#93C5FD] rounded-2xl p-3.5 sm:p-4 shadow-xs text-left hover:bg-[#EFF6FF] transition-colors cursor-pointer min-h-[56px] flex items-center gap-3"
        >
          <span className="w-10 h-10 rounded-xl bg-[#DBEAFE] text-[#1D4ED8] flex items-center justify-center shrink-0">
            <Headset className="w-5 h-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-xs sm:text-sm font-semibold text-[#1E3A8A]">Live Chat</p>
            <p className="text-[11px] sm:text-xs text-[#475569] truncate mt-0.5">
              Customer support desk
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setOfficialGroupOpen(true)}
          className="bg-white border border-[#93C5FD] rounded-2xl p-3.5 sm:p-4 shadow-xs text-left hover:bg-[#EFF6FF] transition-colors cursor-pointer min-h-[56px] flex items-center gap-3"
        >
          <span className="w-10 h-10 rounded-xl bg-[#ECFDF5] text-[#059669] flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-xs sm:text-sm font-semibold text-[#1E3A8A]">Official Group</p>
            <p className="text-[11px] sm:text-xs text-[#475569] truncate mt-0.5">
              Telegram &amp; WhatsApp
            </p>
          </div>
        </button>
      </section>

      {/* Bind Account (Payout Phone Number, Registered Name & Withdrawal Password) */}
      <section className="bg-white border border-[#93C5FD] rounded-2xl p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#BFDBFE] pb-4">
          <div className="flex items-center gap-3">
            <span
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                isWithdrawalAccountBound
                  ? 'bg-[#ECFDF5] text-[#059669]'
                  : 'bg-[#EFF6FF] text-[#2563EB]'
              }`}
            >
              <ShieldCheck className="w-5 h-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="font-sans text-base font-bold text-[#0F172A]">
                Bind Account
              </h2>
              <p className="text-xs text-[#64748B] mt-0.5">
                Set your payout phone number, registered name, and withdrawal password.
              </p>
            </div>
          </div>

          <span
            className={`text-xs font-bold ${
              isWithdrawalAccountBound ? 'text-[#059669]' : 'text-[#B45309]'
            }`}
          >
            {isWithdrawalAccountBound ? 'Account Bound' : 'Required for Withdrawals'}
          </span>
        </div>

        {!isAuthenticated ? (
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-xs text-[#475569]">
            Please log in or register an investor account first to bind your payout phone number,
            registered name, and withdrawal password.
          </div>
        ) : isWithdrawalAccountBound && !isEditingBind ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5]/60 p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <p className="text-[11px] font-medium text-[#065F46]/80">Phone Number</p>
                <p className="font-mono text-sm font-bold text-[#0F172A] tabular-nums mt-0.5">
                  {activeInvestor.boundPhoneNumber}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium text-[#065F46]/80">Registered Name</p>
                <p className="text-sm font-bold text-[#0F172A] mt-0.5 truncate">
                  {activeInvestor.boundName}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium text-[#065F46]/80">Withdrawal Password</p>
                <p className="font-mono text-sm font-bold text-[#059669] mt-0.5 inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  Protected (••••)
                </p>
              </div>
            </div>

            {bindSuccess && (
              <p
                role="status"
                className="text-xs text-[#059669] bg-[#ECFDF5] border border-[#A7F3D0] rounded-xl p-3"
              >
                {bindSuccess}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-[11px] font-mono text-[#64748B]">
                {activeInvestor.accountBoundAt
                  ? `Bound on ${formatShortDate(activeInvestor.accountBoundAt)}`
                  : 'Verified for payouts'}
              </p>
              <button
                type="button"
                onClick={() => {
                  setBindError(null);
                  setBindSuccess(null);
                  setCurrentWithdrawPass('');
                  setBindWithdrawPass('');
                  setBindVerifyPass('');
                  setIsEditingBind(true);
                }}
                className="min-h-[40px] px-4 py-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-xs font-semibold text-[#0F172A] hover:bg-[#F1F5F9] transition-colors cursor-pointer"
              >
                Update Bound Account
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleBindSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="bind-phone-number"
                  className="block text-xs font-medium text-[#0F172A] mb-1.5"
                >
                  Phone Number <span className="text-[#B91C1C]">*</span>
                </label>
                <input
                  id="bind-phone-number"
                  type="tel"
                  required
                  value={bindPhone}
                  onChange={(e) => setBindPhone(e.target.value)}
                  placeholder="e.g., 0772123456"
                  className="w-full px-3.5 py-2.5 font-mono text-sm bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                />
              </div>

              <div>
                <label
                  htmlFor="bind-registered-name"
                  className="block text-xs font-medium text-[#0F172A] mb-1.5"
                >
                  Registered Name <span className="text-[#B91C1C]">*</span>
                </label>
                <input
                  id="bind-registered-name"
                  type="text"
                  required
                  minLength={2}
                  maxLength={60}
                  value={bindName}
                  onChange={(e) => setBindName(e.target.value)}
                  placeholder="Full name registered on Mobile Money"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                />
              </div>
            </div>

            {isWithdrawalAccountBound && (
              <div>
                <label
                  htmlFor="bind-current-withdraw-pass"
                  className="block text-xs font-medium text-[#0F172A] mb-1.5"
                >
                  Current Withdrawal Password <span className="text-[#B91C1C]">*</span>
                </label>
                <input
                  id="bind-current-withdraw-pass"
                  type={showBindPasswords ? 'text' : 'password'}
                  required
                  value={currentWithdrawPass}
                  onChange={(e) => setCurrentWithdrawPass(e.target.value)}
                  placeholder="Enter your existing withdrawal password"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="bind-withdraw-password"
                  className="block text-xs font-medium text-[#0F172A] mb-1.5"
                >
                  {isWithdrawalAccountBound ? 'New Withdrawal Password' : 'Withdrawal Password'}{' '}
                  <span className="text-[#B91C1C]">*</span>
                </label>
                <div className="relative">
                  <input
                    id="bind-withdraw-password"
                    type={showBindPasswords ? 'text' : 'password'}
                    required
                    minLength={4}
                    value={bindWithdrawPass}
                    onChange={(e) => setBindWithdrawPass(e.target.value)}
                    placeholder="At least 4 characters"
                    className="w-full px-3.5 py-2.5 pr-10 text-sm bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowBindPasswords((prev) => !prev)}
                    aria-label={
                      showBindPasswords
                        ? 'Hide withdrawal passwords'
                        : 'Show withdrawal passwords'
                    }
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B] cursor-pointer"
                  >
                    {showBindPasswords ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="bind-verify-password"
                  className="block text-xs font-medium text-[#0F172A] mb-1.5"
                >
                  Confirm Withdrawal Password <span className="text-[#B91C1C]">*</span>
                </label>
                <input
                  id="bind-verify-password"
                  type={showBindPasswords ? 'text' : 'password'}
                  required
                  minLength={4}
                  value={bindVerifyPass}
                  onChange={(e) => setBindVerifyPass(e.target.value)}
                  placeholder="Re-enter withdrawal password"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                />
              </div>
            </div>

            {bindError && (
              <p
                role="alert"
                className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-xl p-3"
              >
                {bindError}
              </p>
            )}

            {bindSuccess && (
              <p
                role="status"
                className="text-xs text-[#059669] bg-[#ECFDF5] border border-[#A7F3D0] rounded-xl p-3"
              >
                {bindSuccess}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="submit"
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#2563EB] text-white text-sm font-semibold hover:bg-[#1D4ED8] transition-colors cursor-pointer"
              >
                {isWithdrawalAccountBound ? 'Save Updated Account' : 'Save & Bind Account'}
              </button>
              {isWithdrawalAccountBound && isEditingBind && (
                <button
                  type="button"
                  onClick={() => {
                    setIsEditingBind(false);
                    setBindError(null);
                    setBindPhone(
                      activeInvestor.boundPhoneNumber || activeInvestor.phoneNumber || ''
                    );
                    setBindName(activeInvestor.boundName || '');
                  }}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl border border-[#E2E8F0] bg-white text-xs font-semibold text-[#475569] hover:bg-[#F8FAFC] cursor-pointer"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        )}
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
                { id: 'daily_income', label: 'Daily Income' },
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
            {filteredTransactions.map((tx) => {
              const status = tx.status ?? 'approved';
              return (
                <div
                  key={tx.id}
                  className="px-5 sm:px-6 py-3.5 flex items-center justify-between gap-4 hover:bg-[#F8FAFC]"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <p className="text-sm font-medium text-[#0F172A] truncate">{tx.title}</p>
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
                        {tx.type === 'daily_income'
                          ? 'Credited'
                          : tx.type === 'withdraw'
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
                    </div>
                    <p className="text-xs font-mono text-[#64748B] truncate">
                      {formatShortDate(tx.createdAt)}
                      {tx.referenceCode ? ` · ${tx.referenceCode}` : ''}
                      {tx.senderPhone ? ` · From ${tx.senderPhone}` : ''}
                      {tx.transactionId ? ` · TxID ${tx.transactionId}` : ''}
                      {tx.type === 'withdraw' && typeof tx.taxAmount === 'number'
                        ? ` · 15% Tax ${formatCurrency(tx.taxAmount)} · Net ${formatCurrency(tx.netAmount ?? tx.amount)}`
                        : ''}
                    </p>
                  </div>
                  <span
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
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {isAuthenticated && (
        <section className="pt-1">
          <button
            type="button"
            onClick={() => {
              signOutInvestor();
              onNavigate('register');
            }}
            className="w-full min-h-[48px] py-3 px-4 rounded-2xl border border-[#FECACA] bg-[#FEF2F2] text-sm font-semibold text-[#B91C1C] hover:bg-[#FEE2E2] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <LogOut className="w-4 h-4" aria-hidden="true" />
            Log Out
          </button>
        </section>
      )}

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
