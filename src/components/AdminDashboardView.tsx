import { useMemo, useState } from 'react';
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Ban,
  Check,
  ClipboardList,
  Eye,
  EyeOff,
  Gift,
  Lock,
  LogOut,
  Search,
  Shield,
  SlidersHorizontal,
  Snowflake,
  Trash2,
  Unlock,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { InvestorProfile } from '../types/investment';
import { openInvestorApp } from '../utils/appMode';
import {
  formatCurrency,
  formatShortDate,
  isTestUnlockEnabled,
  setTestUnlockEnabled,
} from '../utils/finance';

export function AdminDashboardView() {
  const {
    investors,
    holdings,
    transactions,
    vipPlans,
    isAdmin,
    adminHasPassword,
    setupAdminAccess,
    unlockAdminAccess,
    resetAdminAccess,
    signOutAdmin,
    adminGrantProductAndBonus,
    adminAdjustBalance,
    adminApproveTransaction,
    adminRejectTransaction,
    adminToggleBanInvestor,
    adminToggleFreezeWithdraw,
    adminRemoveHolding,
    adminRemoveAllInvestorHoldings,
    adminDeleteInvestor,
    adminDeleteAllAccounts,
  } = usePlatform();

  const investorAccounts = useMemo(
    () => investors.filter((inv) => inv.role !== 'admin'),
    [investors]
  );

  // Admin gate form state
  const [adminEmailInput, setAdminEmailInput] = useState('');
  const [adminPhoneInput, setAdminPhoneInput] = useState('');
  const [adminPasswordInput, setAdminPasswordInput] = useState('');
  const [adminVerifyPasswordInput, setAdminVerifyPasswordInput] = useState('');
  const [showAdminPassword, setShowAdminPassword] = useState(false);
  const [adminResetMode, setAdminResetMode] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Grant Free Product & Bonus state
  const [grantInvestorId, setGrantInvestorId] = useState<string>(investorAccounts[0]?.id ?? '');
  const [grantPlanId, setGrantPlanId] = useState<string>(vipPlans[0]?.id ?? '');
  const [grantBonusAmount, setGrantBonusAmount] = useState<string>('0');
  const [grantNote, setGrantNote] = useState<string>('');
  const [grantSuccess, setGrantSuccess] = useState<string | null>(null);
  const [grantError, setGrantError] = useState<string | null>(null);

  // Adjustments state
  const [adjustInvestorId, setAdjustInvestorId] = useState<string>(investorAccounts[0]?.id ?? '');
  const [adjustField, setAdjustField] = useState<'cashBalance' | 'todayEarnings'>('cashBalance');
  const [adjustMode, setAdjustMode] = useState<'credit' | 'debit'>('credit');
  const [adjustAmount, setAdjustAmount] = useState<string>('5000');
  const [adjustReason, setAdjustReason] = useState<string>('');
  const [adjustSuccess, setAdjustSuccess] = useState<string | null>(null);
  const [adjustError, setAdjustError] = useState<string | null>(null);

  // Investor directory search, moderation & review modal state
  const [searchQuery, setSearchQuery] = useState('');
  const [accountStatusFilter, setAccountStatusFilter] = useState<
    'all' | 'active' | 'banned' | 'frozen'
  >('all');
  const [selectedReviewInvestorId, setSelectedReviewInvestorId] = useState<string | null>(null);
  const [expandedRemovePlansInvestorId, setExpandedRemovePlansInvestorId] = useState<string | null>(
    null
  );
  const [confirmRemoveHoldingId, setConfirmRemoveHoldingId] = useState<string | null>(null);
  const [reviewHoldingSuccess, setReviewHoldingSuccess] = useState<string | null>(null);
  const [reviewHoldingError, setReviewHoldingError] = useState<string | null>(null);
  const [confirmDeleteInvestorId, setConfirmDeleteInvestorId] = useState<string | null>(null);
  const [confirmResetAll, setConfirmResetAll] = useState(false);
  const [isResettingAll, setIsResettingAll] = useState(false);
  const [accountMgmtSuccess, setAccountMgmtSuccess] = useState<string | null>(null);
  const [accountMgmtError, setAccountMgmtError] = useState<string | null>(null);

  const [depositApprovalSuccess, setDepositApprovalSuccess] = useState<string | null>(null);
  const [depositApprovalError, setDepositApprovalError] = useState<string | null>(null);
  const [withdrawApprovalSuccess, setWithdrawApprovalSuccess] = useState<string | null>(null);
  const [withdrawApprovalError, setWithdrawApprovalError] = useState<string | null>(null);
  const [testUnlockActive, setTestUnlockActive] = useState<boolean>(() => isTestUnlockEnabled());

  const effectiveGrantInvestorId = investorAccounts.some((i) => i.id === grantInvestorId)
    ? grantInvestorId
    : investorAccounts[0]?.id ?? '';
  const effectiveAdjustInvestorId = investorAccounts.some((i) => i.id === adjustInvestorId)
    ? adjustInvestorId
    : investorAccounts[0]?.id ?? '';

  const {
    totalInvestors,
    totalActiveInvestors,
    totalDeposit,
    totalWithdraw,
    pendingDeposits,
    pendingWithdrawals,
    investorMetricsMap,
  } = useMemo(() => {
    const activeVipCountByOwner = new Map<string, number>();
    const totalHoldingsCountByOwner = new Map<string, number>();
    for (const h of holdings) {
      totalHoldingsCountByOwner.set(h.ownerId, (totalHoldingsCountByOwner.get(h.ownerId) ?? 0) + 1);
      if (h.originType === 'vip_plan') {
        activeVipCountByOwner.set(h.ownerId, (activeVipCountByOwner.get(h.ownerId) ?? 0) + 1);
      }
    }

    let depositSum = 0;
    let withdrawSum = 0;
    const depositByOwner = new Map<string, number>();
    const pendingDepositByOwner = new Map<string, number>();
    const withdrawByOwner = new Map<string, number>();
    const pendingWithdrawByOwner = new Map<string, number>();
    const referralBonusByOwner = new Map<string, number>();
    const pendingDeps: typeof transactions = [];
    const pendingWdrs: typeof transactions = [];

    for (const tx of transactions) {
      const status = tx.status ?? 'approved';
      if (tx.type === 'deposit' && !tx.title.startsWith('Registration Bonus')) {
        if (status === 'approved') {
          depositSum += tx.amount;
          depositByOwner.set(tx.ownerId, (depositByOwner.get(tx.ownerId) ?? 0) + tx.amount);
        } else if (status === 'pending') {
          pendingDepositByOwner.set(
            tx.ownerId,
            (pendingDepositByOwner.get(tx.ownerId) ?? 0) + tx.amount
          );
          pendingDeps.push(tx);
        }
      } else if (tx.type === 'withdraw') {
        if (status === 'approved') {
          withdrawSum += tx.amount;
          withdrawByOwner.set(tx.ownerId, (withdrawByOwner.get(tx.ownerId) ?? 0) + tx.amount);
        } else if (status === 'pending') {
          pendingWithdrawByOwner.set(
            tx.ownerId,
            (pendingWithdrawByOwner.get(tx.ownerId) ?? 0) + tx.amount
          );
          pendingWdrs.push(tx);
        }
      } else if (tx.type === 'referral_bonus') {
        referralBonusByOwner.set(
          tx.ownerId,
          (referralBonusByOwner.get(tx.ownerId) ?? 0) + tx.amount
        );
      }
    }

    const byNewest = (a: (typeof transactions)[number], b: (typeof transactions)[number]) =>
      new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    pendingDeps.sort(byNewest);
    pendingWdrs.sort(byNewest);

    const activeInvestorIds = new Set<string>();
    for (const inv of investorAccounts) {
      if ((activeVipCountByOwner.get(inv.id) ?? 0) > 0) {
        activeInvestorIds.add(inv.id);
      }
    }

    const metrics = new Map<
      string,
      {
        activeVipCount: number;
        totalHoldingsCount: number;
        deposits: number;
        pendingDeposits: number;
        withdrawals: number;
        pendingWithdrawals: number;
        directReferrals: number;
        teamReferrals: number;
        referralEarnings: number;
      }
    >();

    for (const inv of investorAccounts) {
      const myCode = inv.myReferralCode.toUpperCase();
      const t1 = investors.filter(
        (m) => m.id !== inv.id && m.referralCode?.toUpperCase() === myCode
      );
      const t1Codes = new Set(t1.map((m) => m.myReferralCode.toUpperCase()));
      const t1Ids = new Set(t1.map((m) => m.id));
      const t2 = investors.filter(
        (m) =>
          m.id !== inv.id &&
          !t1Ids.has(m.id) &&
          m.referralCode &&
          t1Codes.has(m.referralCode.toUpperCase())
      );
      const t2Codes = new Set(t2.map((m) => m.myReferralCode.toUpperCase()));
      const t2Ids = new Set(t2.map((m) => m.id));
      const t3 = investors.filter(
        (m) =>
          m.id !== inv.id &&
          !t1Ids.has(m.id) &&
          !t2Ids.has(m.id) &&
          m.referralCode &&
          t2Codes.has(m.referralCode.toUpperCase())
      );

      metrics.set(inv.id, {
        activeVipCount: activeVipCountByOwner.get(inv.id) ?? 0,
        totalHoldingsCount: totalHoldingsCountByOwner.get(inv.id) ?? 0,
        deposits: depositByOwner.get(inv.id) ?? 0,
        pendingDeposits: pendingDepositByOwner.get(inv.id) ?? 0,
        withdrawals: withdrawByOwner.get(inv.id) ?? 0,
        pendingWithdrawals: pendingWithdrawByOwner.get(inv.id) ?? 0,
        directReferrals: t1.length,
        teamReferrals: t1.length + t2.length + t3.length,
        referralEarnings: referralBonusByOwner.get(inv.id) ?? 0,
      });
    }

    return {
      totalInvestors: investorAccounts.length,
      totalActiveInvestors: activeInvestorIds.size,
      totalDeposit: depositSum,
      totalWithdraw: withdrawSum,
      pendingDeposits: pendingDeps,
      pendingWithdrawals: pendingWdrs,
      investorMetricsMap: metrics,
    };
  }, [investorAccounts, investors, holdings, transactions]);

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
    return investorAccounts.filter((inv) => {
      const m = investorMetricsMap.get(inv.id);
      if (accountStatusFilter === 'active' && (m?.activeVipCount ?? 0) === 0) return false;
      if (accountStatusFilter === 'banned' && !inv.isBanned) return false;
      if (accountStatusFilter === 'frozen' && !inv.withdrawFrozen) return false;
      if (!q) return true;
      return (
        inv.name.toLowerCase().includes(q) ||
        inv.username.toLowerCase().includes(q) ||
        inv.phoneNumber.toLowerCase().includes(q) ||
        inv.myReferralCode.toLowerCase().includes(q)
      );
    });
  }, [investorAccounts, searchQuery, accountStatusFilter, investorMetricsMap]);

  const reviewInvestor = useMemo(
    () => investorAccounts.find((inv) => inv.id === selectedReviewInvestorId) ?? null,
    [investorAccounts, selectedReviewInvestorId]
  );

  const reviewDetails = useMemo(() => {
    if (!reviewInvestor) return null;
    const invHoldings = holdings
      .filter((h) => h.ownerId === reviewInvestor.id)
      .sort((a, b) => new Date(b.acquiredAt).getTime() - new Date(a.acquiredAt).getTime());
    const invTransactions = transactions
      .filter((t) => t.ownerId === reviewInvestor.id)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    const myCode = reviewInvestor.myReferralCode.toUpperCase();
    const tier1 = investors.filter(
      (m) => m.id !== reviewInvestor.id && m.referralCode?.toUpperCase() === myCode
    );
    const t1Codes = new Set(tier1.map((m) => m.myReferralCode.toUpperCase()));
    const t1Ids = new Set(tier1.map((m) => m.id));
    const tier2 = investors.filter(
      (m) =>
        m.id !== reviewInvestor.id &&
        !t1Ids.has(m.id) &&
        m.referralCode &&
        t1Codes.has(m.referralCode.toUpperCase())
    );
    const t2Codes = new Set(tier2.map((m) => m.myReferralCode.toUpperCase()));
    const t2Ids = new Set(tier2.map((m) => m.id));
    const tier3 = investors.filter(
      (m) =>
        m.id !== reviewInvestor.id &&
        !t1Ids.has(m.id) &&
        !t2Ids.has(m.id) &&
        m.referralCode &&
        t2Codes.has(m.referralCode.toUpperCase())
    );

    const referredByInvestor = reviewInvestor.referralCode
      ? investors.find(
          (m) => m.myReferralCode.toUpperCase() === reviewInvestor.referralCode?.toUpperCase()
        )
      : undefined;

    return {
      holdings: invHoldings,
      transactions: invTransactions,
      tier1,
      tier2,
      tier3,
      referredByInvestor,
    };
  }, [reviewInvestor, holdings, transactions, investors]);

  const handleGrantSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setGrantError(null);
    setGrantSuccess(null);

    const parsedBonus = Number(grantBonusAmount || '0');
    const res = adminGrantProductAndBonus({
      investorId: effectiveGrantInvestorId,
      planId: grantPlanId || undefined,
      bonusAmount: parsedBonus,
      note: grantNote,
    });

    if (!res.ok) {
      setGrantError(res.error ?? 'Could not grant free product or bonus.');
      return;
    }

    const targetLabel = investorNameById.get(effectiveGrantInvestorId) ?? 'investor';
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
      investorId: effectiveAdjustInvestorId,
      field: adjustField,
      mode: adjustMode,
      amount: parsedAmount,
      reason: adjustReason,
    });

    if (!res.ok) {
      setAdjustError(res.error ?? 'Could not apply adjustment.');
      return;
    }

    const targetLabel = investorNameById.get(effectiveAdjustInvestorId) ?? 'investor';
    const fieldLabel = adjustField === 'cashBalance' ? 'Account Balance' : "Today's Earnings";
    setAdjustSuccess(
      `Applied ${adjustMode === 'credit' ? '+' : '-'}${formatCurrency(parsedAmount)} ${fieldLabel} adjustment for ${targetLabel}.`
    );
    setAdjustReason('');
  };

  const selectedAdjustInvestor = investorAccounts.find((inv) => inv.id === effectiveAdjustInvestorId);

  const handleToggleBan = (inv: InvestorProfile) => {
    setAccountMgmtError(null);
    setAccountMgmtSuccess(null);
    const res = adminToggleBanInvestor(inv.id);
    if (!res.ok) {
      setAccountMgmtError(res.error ?? 'Could not update ban status.');
      return;
    }
    setAccountMgmtSuccess(
      res.data
        ? `Banned ${inv.name} (@${inv.username}). Sign-in and transactions are blocked.`
        : `Unbanned ${inv.name} (@${inv.username}). Account access restored.`
    );
  };

  const handleToggleFreezeWithdraw = (inv: InvestorProfile) => {
    setAccountMgmtError(null);
    setAccountMgmtSuccess(null);
    const res = adminToggleFreezeWithdraw(inv.id);
    if (!res.ok) {
      setAccountMgmtError(res.error ?? 'Could not update withdrawal freeze status.');
      return;
    }
    setAccountMgmtSuccess(
      res.data
        ? `Withdrawals frozen for ${inv.name} (@${inv.username}).`
        : `Withdrawals unfrozen for ${inv.name} (@${inv.username}).`
    );
  };

  const handleConfirmDeleteInvestor = (inv: InvestorProfile) => {
    setAccountMgmtError(null);
    setAccountMgmtSuccess(null);
    const res = adminDeleteInvestor(inv.id);
    if (!res.ok) {
      setAccountMgmtError(res.error ?? 'Could not delete investor account.');
      return;
    }
    setConfirmDeleteInvestorId(null);
    if (selectedReviewInvestorId === inv.id) {
      setSelectedReviewInvestorId(null);
    }
    setAccountMgmtSuccess(`Deleted investor account ${inv.name} (@${inv.username}).`);
  };

  const handleRemoveInvestorHolding = (
    holdingId: string,
    fundName: string,
    refundPrincipal: boolean
  ) => {
    setReviewHoldingError(null);
    setReviewHoldingSuccess(null);
    const res = adminRemoveHolding(holdingId, { refundPrincipal });
    if (!res.ok) {
      setReviewHoldingError(res.error ?? 'Could not remove VIP plan.');
      return;
    }
    setConfirmRemoveHoldingId(null);
    const msg = refundPrincipal
      ? `Removed ${fundName} and refunded principal to investor balance.`
      : `Removed ${fundName} from investor account.`;
    setReviewHoldingSuccess(msg);
    setAccountMgmtSuccess(msg);
  };

  const handleRemoveAllInvestorPlans = (
    inv: InvestorProfile,
    refundPrincipal: boolean
  ) => {
    setAccountMgmtError(null);
    setAccountMgmtSuccess(null);
    const res = adminRemoveAllInvestorHoldings(inv.id, { refundPrincipal });
    if (!res.ok) {
      setAccountMgmtError(res.error ?? 'Could not remove investor plans.');
      return;
    }
    setExpandedRemovePlansInvestorId(null);
    setAccountMgmtSuccess(
      refundPrincipal
        ? `Removed ${res.data ?? 0} plan(s) for ${inv.name} (@${inv.username}) and refunded principal to balance.`
        : `Removed ${res.data ?? 0} plan(s) for ${inv.name} (@${inv.username}).`
    );
  };

  const handleDeleteAllAccountsAndRefresh = async () => {
    setAccountMgmtError(null);
    setAccountMgmtSuccess(null);
    setIsResettingAll(true);
    const res = await adminDeleteAllAccounts({ resetAdminPassword: false });
    setIsResettingAll(false);
    if (!res.ok) {
      setAccountMgmtError(res.error ?? 'Could not reset platform accounts.');
      return;
    }
    setConfirmResetAll(false);
    setConfirmDeleteInvestorId(null);
    setSelectedReviewInvestorId(null);
    window.location.reload();
  };

  const handleApproveDeposit = (txId: string, label: string) => {
    setDepositApprovalError(null);
    setDepositApprovalSuccess(null);
    const res = adminApproveTransaction(txId);
    if (!res.ok) {
      setDepositApprovalError(res.error ?? 'Could not approve deposit.');
      return;
    }
    setDepositApprovalSuccess(`Approved ${label}. Investor balance credited.`);
  };

  const handleRejectDeposit = (txId: string, label: string) => {
    setDepositApprovalError(null);
    setDepositApprovalSuccess(null);
    const res = adminRejectTransaction(txId);
    if (!res.ok) {
      setDepositApprovalError(res.error ?? 'Could not reject deposit.');
      return;
    }
    setDepositApprovalSuccess(`Rejected ${label}.`);
  };

  const handleApproveWithdrawal = (txId: string, label: string) => {
    setWithdrawApprovalError(null);
    setWithdrawApprovalSuccess(null);
    const res = adminApproveTransaction(txId);
    if (!res.ok) {
      setWithdrawApprovalError(res.error ?? 'Could not approve withdrawal.');
      return;
    }
    setWithdrawApprovalSuccess(`Approved ${label}.`);
  };

  const handleRejectWithdrawal = (txId: string, label: string) => {
    setWithdrawApprovalError(null);
    setWithdrawApprovalSuccess(null);
    const res = adminRejectTransaction(txId);
    if (!res.ok) {
      setWithdrawApprovalError(res.error ?? 'Could not reject withdrawal.');
      return;
    }
    setWithdrawApprovalSuccess(`Rejected ${label} and refunded requested amount.`);
  };

  const handleAdminSetupSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    const res = setupAdminAccess(adminEmailInput, adminPasswordInput, adminVerifyPasswordInput);
    if (!res.ok) {
      setAuthError(res.error ?? 'Could not activate Admin account.');
      return;
    }
    setAdminPasswordInput('');
    setAdminVerifyPasswordInput('');
  };

  const handleAdminUnlockSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    const res = unlockAdminAccess(adminPasswordInput);
    if (!res.ok) {
      setAuthError(res.error ?? 'Incorrect Admin password.');
      return;
    }
    setAdminPasswordInput('');
  };

  const handleAdminResetSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    const res = resetAdminAccess(
      adminEmailInput,
      adminPhoneInput,
      adminPasswordInput,
      adminVerifyPasswordInput
    );
    if (!res.ok) {
      setAuthError(res.error ?? 'Could not reset Admin password.');
      return;
    }
    setAdminEmailInput('');
    setAdminPhoneInput('');
    setAdminPasswordInput('');
    setAdminVerifyPasswordInput('');
    setAdminResetMode(false);
  };

  if (!isAdmin) {
    return (
      <div className="max-w-md mx-auto px-4 sm:px-6 py-8 sm:py-12 pb-28 lg:pb-14">
        <div className="bg-white border border-[#93C5FD] rounded-2xl p-6 sm:p-7 shadow-sm space-y-5">
          <div className="flex items-center gap-3.5 border-b border-[#BFDBFE] pb-4">
            <span className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#1E40AF] to-[#2563EB] text-white flex items-center justify-center shrink-0">
              <Lock className="w-5 h-5" aria-hidden="true" />
            </span>
            <div>
              <h1 className="font-display text-2xl font-semibold text-[#0F172A]">
                {!adminHasPassword
                  ? 'Claim Admin Access'
                  : adminResetMode
                  ? 'Reset Admin Password'
                  : 'Admin Sign In'}
              </h1>
              <p className="text-xs text-[#64748B] mt-0.5">
                Restricted to Akera Rogers (Platform Admin)
              </p>
            </div>
          </div>

          {!adminHasPassword ? (
            <form onSubmit={handleAdminSetupSubmit} className="space-y-4">
              <p className="text-xs text-[#475569] leading-relaxed">
                Verify your owner email address and create your Admin password (8+ characters) to
                lock the Admin Dashboard exclusively to your account.
              </p>

              <div>
                <label htmlFor="admin-email" className="block text-xs font-medium text-[#0F172A] mb-1.5">
                  Admin Email Address
                </label>
                <input
                  id="admin-email"
                  type="email"
                  required
                  value={adminEmailInput}
                  onChange={(e) => setAdminEmailInput(e.target.value)}
                  placeholder="Enter your owner email"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                />
              </div>

              <div>
                <label htmlFor="admin-new-pass" className="block text-xs font-medium text-[#0F172A] mb-1.5">
                  Create Admin Password
                </label>
                <div className="relative">
                  <input
                    id="admin-new-pass"
                    type={showAdminPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={adminPasswordInput}
                    onChange={(e) => setAdminPasswordInput(e.target.value)}
                    placeholder="At least 8 characters"
                    className="w-full px-3.5 py-2.5 pr-10 text-sm bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowAdminPassword((p) => !p)}
                    aria-label={showAdminPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B] cursor-pointer"
                  >
                    {showAdminPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="admin-verify-pass" className="block text-xs font-medium text-[#0F172A] mb-1.5">
                  Verify Admin Password
                </label>
                <input
                  id="admin-verify-pass"
                  type={showAdminPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  value={adminVerifyPasswordInput}
                  onChange={(e) => setAdminVerifyPasswordInput(e.target.value)}
                  placeholder="Re-enter password"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                />
              </div>

              {authError && (
                <p
                  role="alert"
                  className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-xl p-3"
                >
                  {authError}
                </p>
              )}

              <button
                type="submit"
                className="w-full min-h-[44px] py-2.5 rounded-xl bg-[#2563EB] text-white text-sm font-semibold hover:bg-[#1D4ED8] transition-colors cursor-pointer"
              >
                Set Admin Password &amp; Open Dashboard
              </button>
            </form>
          ) : adminResetMode ? (
            <form onSubmit={handleAdminResetSubmit} className="space-y-4">
              <p className="text-xs text-[#475569] leading-relaxed">
                Verify your owner email address and registered Admin phone number to set a new
                Admin password and unlock the dashboard.
              </p>

              <div>
                <label htmlFor="admin-reset-email" className="block text-xs font-medium text-[#0F172A] mb-1.5">
                  Admin Owner Email
                </label>
                <input
                  id="admin-reset-email"
                  type="email"
                  required
                  value={adminEmailInput}
                  onChange={(e) => setAdminEmailInput(e.target.value)}
                  placeholder="Enter your registered owner email"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                />
              </div>

              <div>
                <label htmlFor="admin-reset-phone" className="block text-xs font-medium text-[#0F172A] mb-1.5">
                  Admin Phone Number
                </label>
                <input
                  id="admin-reset-phone"
                  type="tel"
                  required
                  value={adminPhoneInput}
                  onChange={(e) => setAdminPhoneInput(e.target.value)}
                  placeholder="Enter your registered Admin phone number"
                  className="w-full px-3.5 py-2.5 font-mono text-sm bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                />
              </div>

              <div>
                <label htmlFor="admin-reset-new-pass" className="block text-xs font-medium text-[#0F172A] mb-1.5">
                  New Admin Password
                </label>
                <div className="relative">
                  <input
                    id="admin-reset-new-pass"
                    type={showAdminPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={adminPasswordInput}
                    onChange={(e) => setAdminPasswordInput(e.target.value)}
                    placeholder="At least 8 characters"
                    className="w-full px-3.5 py-2.5 pr-10 text-sm bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowAdminPassword((p) => !p)}
                    aria-label={showAdminPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B] cursor-pointer"
                  >
                    {showAdminPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="admin-reset-verify-pass" className="block text-xs font-medium text-[#0F172A] mb-1.5">
                  Verify New Admin Password
                </label>
                <input
                  id="admin-reset-verify-pass"
                  type={showAdminPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  value={adminVerifyPasswordInput}
                  onChange={(e) => setAdminVerifyPasswordInput(e.target.value)}
                  placeholder="Re-enter new Admin password"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                />
              </div>

              {authError && (
                <p
                  role="alert"
                  className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-xl p-3"
                >
                  {authError}
                </p>
              )}

              <button
                type="submit"
                className="w-full min-h-[44px] py-2.5 rounded-xl bg-[#2563EB] text-white text-sm font-semibold hover:bg-[#1D4ED8] transition-colors cursor-pointer"
              >
                Reset Admin Password &amp; Unlock
              </button>

              <button
                type="button"
                onClick={() => {
                  setAdminResetMode(false);
                  setAuthError(null);
                  setAdminPasswordInput('');
                  setAdminVerifyPasswordInput('');
                }}
                className="w-full text-center text-xs font-medium text-[#2563EB] hover:underline underline-offset-4 py-1 cursor-pointer"
              >
                Back to Admin Sign In
              </button>
            </form>
          ) : (
            <form onSubmit={handleAdminUnlockSubmit} className="space-y-4">
              <p className="text-xs text-[#475569] leading-relaxed">
                Enter your Admin password for <span className="font-semibold text-[#0F172A]">Akera Rogers</span>{' '}
                (<span className="font-mono">0763369392</span>) to access the Admin Dashboard.
              </p>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="admin-unlock-pass" className="block text-xs font-medium text-[#0F172A]">
                    Admin Password
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setAdminResetMode(true);
                      setAuthError(null);
                      setAdminPasswordInput('');
                      setAdminVerifyPasswordInput('');
                    }}
                    className="text-xs font-medium text-[#2563EB] hover:underline underline-offset-4 cursor-pointer"
                  >
                    Forgot Admin password?
                  </button>
                </div>
                <div className="relative">
                  <input
                    id="admin-unlock-pass"
                    type={showAdminPassword ? 'text' : 'password'}
                    required
                    value={adminPasswordInput}
                    onChange={(e) => setAdminPasswordInput(e.target.value)}
                    placeholder="Enter your Admin password"
                    className="w-full px-3.5 py-2.5 pr-10 text-sm bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowAdminPassword((p) => !p)}
                    aria-label={showAdminPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B] cursor-pointer"
                  >
                    {showAdminPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {authError && (
                <p
                  role="alert"
                  className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-xl p-3"
                >
                  {authError}
                </p>
              )}

              <button
                type="submit"
                className="w-full min-h-[44px] py-2.5 rounded-xl bg-[#2563EB] text-white text-sm font-semibold hover:bg-[#1D4ED8] transition-colors cursor-pointer"
              >
                Unlock Admin Dashboard
              </button>
            </form>
          )}

          <button
            type="button"
            onClick={openInvestorApp}
            className="w-full min-h-[40px] py-2 rounded-xl border border-[#E2E8F0] text-xs font-semibold text-[#64748B] hover:text-[#0F172A] hover:bg-[#F8FAFC] transition-colors cursor-pointer"
          >
            Go to Investor App
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1160px] mx-auto px-4 sm:px-6 py-5 sm:py-8 space-y-6 pb-16">
      {/* Header */}
      <section className="bg-gradient-to-r from-[#1E3A8A] via-[#1D4ED8] to-[#2563EB] border border-[#1E40AF] text-white rounded-2xl p-5 sm:p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <span className="w-12 h-12 rounded-xl bg-white/15 border border-white/25 text-white flex items-center justify-center shrink-0">
            <Shield className="w-6 h-6" aria-hidden="true" />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-2xl sm:text-3xl font-semibold text-white">
                Admin Dashboard
              </h1>
              <span className="text-xs font-bold text-[#A7F3D0]">
                Admin: Akera Rogers
              </span>
            </div>
            <p className="text-xs sm:text-sm text-[#DBEAFE] mt-0.5">
              Platform overview, investor totals, free product &amp; bonus grants, and balance adjustments.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => {
              const next = !testUnlockActive;
              setTestUnlockEnabled(next);
              setTestUnlockActive(next);
            }}
            className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border text-xs font-semibold transition-colors min-h-[44px] cursor-pointer shadow-xs ${
              testUnlockActive
                ? 'border-[#FDE68A] bg-[#FEF3C7] text-[#92400E] hover:bg-[#FDE68A]'
                : 'border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46] hover:bg-[#D1FAE5]'
            }`}
          >
            {testUnlockActive ? (
              <Unlock className="w-4 h-4 shrink-0" aria-hidden="true" />
            ) : (
              <Lock className="w-4 h-4 shrink-0" aria-hidden="true" />
            )}
            {testUnlockActive ? 'Test Mode: Unlocked (Click to Lock)' : 'Launch Lock Active (Click to Test)'}
          </button>
          <button
            type="button"
            onClick={() => signOutAdmin()}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-[#FECACA] bg-white text-xs font-semibold text-[#B91C1C] hover:bg-[#FEF2F2] transition-colors min-h-[44px] cursor-pointer shadow-xs"
          >
            <LogOut className="w-4 h-4" aria-hidden="true" />
            Sign Out Admin
          </button>
        </div>
      </section>

      {/* 4 Platform Totals KPI Cards */}
      <section id="admin-overview" className="scroll-mt-20 grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-5">
        <div className="bg-gradient-to-br from-[#1E40AF] via-[#1D4ED8] to-[#2563EB] border border-[#1E40AF] text-white rounded-2xl p-4 sm:p-5 shadow-sm flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2">
            <span className="text-xs sm:text-sm font-medium text-[#DBEAFE]">
              Total Investors
            </span>
            <Users className="w-5 h-5 text-[#BFDBFE] shrink-0" aria-hidden="true" />
          </div>
          <div className="mt-3">
            <p className="font-mono text-2xl sm:text-3xl font-bold text-white tabular-nums">
              {totalInvestors}
            </p>
            <p className="mt-1 text-xs text-[#BFDBFE]">All registered accounts</p>
          </div>
        </div>

        <div className="bg-[#EFF6FF] border border-[#93C5FD] rounded-2xl p-4 sm:p-5 shadow-xs flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2">
            <span className="text-xs sm:text-sm font-semibold text-[#1E3A8A]">
              Total Active Investors
            </span>
            <UserCheck className="w-5 h-5 text-[#059669] shrink-0" aria-hidden="true" />
          </div>
          <div className="mt-3">
            <p className="font-mono text-2xl sm:text-3xl font-bold text-[#059669] tabular-nums">
              {totalActiveInvestors}
            </p>
            <p className="mt-1 text-xs text-[#1E40AF]/80">Accounts with active Bell</p>
          </div>
        </div>

        <div className="bg-[#EFF6FF] border border-[#93C5FD] rounded-2xl p-4 sm:p-5 shadow-xs flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2">
            <span className="text-xs sm:text-sm font-semibold text-[#1E3A8A]">
              Total Deposit
            </span>
            <ArrowDownToLine className="w-5 h-5 text-[#2563EB] shrink-0" aria-hidden="true" />
          </div>
          <div className="mt-3">
            <p className="font-mono text-lg sm:text-2xl font-bold text-[#1E3A8A] tabular-nums">
              {formatCurrency(totalDeposit)}
            </p>
            <p className="mt-1 text-xs text-[#1E40AF]/80">
              {pendingDeposits.length > 0
                ? `${pendingDeposits.length} pending approval`
                : 'Approved investor deposits'}
            </p>
          </div>
        </div>

        <div className="bg-[#EFF6FF] border border-[#93C5FD] rounded-2xl p-4 sm:p-5 shadow-xs flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2">
            <span className="text-xs sm:text-sm font-semibold text-[#1E3A8A]">
              Total Withdraw
            </span>
            <ArrowUpFromLine className="w-5 h-5 text-[#2563EB] shrink-0" aria-hidden="true" />
          </div>
          <div className="mt-3">
            <p className="font-mono text-lg sm:text-2xl font-bold text-[#1E3A8A] tabular-nums">
              {formatCurrency(totalWithdraw)}
            </p>
            <p className="mt-1 text-xs text-[#1E40AF]/80">
              {pendingWithdrawals.length > 0
                ? `${pendingWithdrawals.length} pending approval`
                : 'Approved withdrawals'}
            </p>
          </div>
        </div>
      </section>

      {/* Separate Pending Approvals: Pending Deposits + Pending Withdrawals */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Pending Deposit Approvals */}
        <section id="admin-deposits" className="scroll-mt-20 bg-white border border-[#93C5FD] rounded-2xl shadow-xs overflow-hidden flex flex-col">
          <div className="px-5 sm:px-6 py-4 border-b border-[#BFDBFE] bg-[#EFF6FF]/60 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-10 h-10 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center shrink-0">
                <ArrowDownToLine className="w-5 h-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 className="font-sans text-base font-bold text-[#0F172A]">
                  Pending Deposit Approvals ({pendingDeposits.length})
                </h2>
                <p className="text-xs text-[#64748B]">
                  Verify sender phone number &amp; Transaction ID before crediting balance.
                </p>
              </div>
            </div>
          </div>

          {(depositApprovalError || depositApprovalSuccess) && (
            <div className="px-5 sm:px-6 pt-4">
              {depositApprovalError && (
                <p
                  role="alert"
                  className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-xl p-3"
                >
                  {depositApprovalError}
                </p>
              )}
              {depositApprovalSuccess && (
                <p
                  role="status"
                  className="text-xs text-[#059669] bg-[#ECFDF5] border border-[#A7F3D0] rounded-xl p-3"
                >
                  {depositApprovalSuccess}
                </p>
              )}
            </div>
          )}

          {pendingDeposits.length === 0 ? (
            <div className="px-6 py-8 text-center text-sm text-[#64748B]">
              No pending deposit requests awaiting approval.
            </div>
          ) : (
            <div className="divide-y divide-[#E2E8F0]">
              {pendingDeposits.map((tx) => {
                const ownerLabel = investorNameById.get(tx.ownerId) ?? tx.ownerId;
                const actionSummary = `deposit of ${formatCurrency(tx.amount)} for ${ownerLabel}`;
                return (
                  <div
                    key={tx.id}
                    className="px-5 sm:px-6 py-4 space-y-3 hover:bg-[#F8FAFC] transition-colors"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-bold text-[#0F172A]">{ownerLabel}</span>
                      <span className="font-mono text-sm font-bold text-[#2563EB] tabular-nums">
                        +{formatCurrency(tx.amount)}
                      </span>
                    </div>

                    <div className="space-y-1 text-xs font-mono text-[#475569] tabular-nums">
                      <p>
                        Sender Number:{' '}
                        <span className="font-semibold text-[#0F172A]">
                          {tx.senderPhone ?? 'Not provided'}
                        </span>
                      </p>
                      <p>
                        Transaction ID:{' '}
                        <span className="font-semibold text-[#2563EB]">
                          {tx.transactionId ?? 'Not provided'}
                        </span>
                      </p>
                      {tx.depositChannel && <p>Channel: {tx.depositChannel}</p>}
                      <p className="text-[#64748B]">
                        {formatShortDate(tx.createdAt)}
                        {tx.referenceCode ? ` · ${tx.referenceCode}` : ''}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => handleApproveDeposit(tx.id, actionSummary)}
                        className="flex-1 min-h-[40px] px-3.5 py-2 rounded-xl bg-[#059669] text-white text-xs font-semibold hover:bg-[#047857] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        Approve Deposit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRejectDeposit(tx.id, actionSummary)}
                        className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C] text-xs font-semibold hover:bg-[#FEE2E2] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" aria-hidden="true" />
                        Reject
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Pending Withdrawal Approvals */}
        <section id="admin-withdrawals" className="scroll-mt-20 bg-white border border-[#93C5FD] rounded-2xl shadow-xs overflow-hidden flex flex-col">
          <div className="px-5 sm:px-6 py-4 border-b border-[#BFDBFE] bg-[#EFF6FF]/60 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-10 h-10 rounded-xl bg-[#FFFBEB] text-[#B45309] flex items-center justify-center shrink-0">
                <ArrowUpFromLine className="w-5 h-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 className="font-sans text-base font-bold text-[#0F172A]">
                  Pending Withdrawal Approvals ({pendingWithdrawals.length})
                </h2>
                <p className="text-xs text-[#64748B]">
                  Review and approve member withdrawals from 9:00 AM – 8:00 PM EAT (15% tax deducted).
                </p>
              </div>
            </div>
          </div>

          {(withdrawApprovalError || withdrawApprovalSuccess) && (
            <div className="px-5 sm:px-6 pt-4">
              {withdrawApprovalError && (
                <p
                  role="alert"
                  className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-xl p-3"
                >
                  {withdrawApprovalError}
                </p>
              )}
              {withdrawApprovalSuccess && (
                <p
                  role="status"
                  className="text-xs text-[#059669] bg-[#ECFDF5] border border-[#A7F3D0] rounded-xl p-3"
                >
                  {withdrawApprovalSuccess}
                </p>
              )}
            </div>
          )}

          {pendingWithdrawals.length === 0 ? (
            <div className="px-6 py-8 text-center text-sm text-[#64748B]">
              No pending withdrawal requests awaiting approval.
            </div>
          ) : (
            <div className="divide-y divide-[#E2E8F0]">
              {pendingWithdrawals.map((tx) => {
                const ownerLabel = investorNameById.get(tx.ownerId) ?? tx.ownerId;
                const tax = tx.taxAmount ?? Math.round(tx.amount * 0.15);
                const net = tx.netAmount ?? Math.max(0, tx.amount - tax);
                const actionSummary = `withdrawal of ${formatCurrency(tx.amount)} for ${ownerLabel}`;
                return (
                  <div
                    key={tx.id}
                    className="px-5 sm:px-6 py-4 space-y-3 hover:bg-[#F8FAFC] transition-colors"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-bold text-[#0F172A]">{ownerLabel}</span>
                      <span className="font-mono text-sm font-bold text-[#059669] tabular-nums">
                        Net {formatCurrency(net)}
                      </span>
                    </div>

                    <div className="space-y-1 text-xs font-mono text-[#475569] tabular-nums">
                      <p>
                        Requested:{' '}
                        <span className="font-semibold text-[#0F172A]">
                          {formatCurrency(tx.amount)}
                        </span>{' '}
                        · 15% Tax:{' '}
                        <span className="font-semibold text-[#B45309]">
                          -{formatCurrency(tax)}
                        </span>
                      </p>
                      <p>{tx.title}</p>
                      <p className="text-[#64748B]">
                        {formatShortDate(tx.createdAt)}
                        {tx.referenceCode ? ` · ${tx.referenceCode}` : ''}
                      </p>
                    </div>

                    <div className="space-y-2 pt-1">

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleApproveWithdrawal(tx.id, actionSummary)}
                          className="flex-1 min-h-[40px] px-3.5 py-2 rounded-xl bg-[#059669] text-white text-xs font-semibold hover:bg-[#047857] inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                        >
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          Approve &amp; Mark Paid
                        </button>

                        <button
                          type="button"
                          onClick={() => handleRejectWithdrawal(tx.id, actionSummary)}
                          className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C] text-xs font-semibold hover:bg-[#FEE2E2] inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                        >
                          <X className="w-3.5 h-3.5" aria-hidden="true" />
                          Reject &amp; Refund
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Admin Controls: Grant Free Product & Bonus + Adjustments */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Grant Free Product and Bonus */}
        <form
          id="admin-grants"
          onSubmit={handleGrantSubmit}
          className="scroll-mt-20 bg-white border border-[#E2E8F0] rounded-2xl p-5 sm:p-6 shadow-xs space-y-4"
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
              value={effectiveGrantInvestorId}
              onChange={(e) => setGrantInvestorId(e.target.value)}
              disabled={investorAccounts.length === 0}
              className="w-full px-3.5 py-2.5 text-sm bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB] disabled:opacity-60"
            >
              {investorAccounts.length === 0 ? (
                <option value="">No registered investors yet</option>
              ) : (
                investorAccounts.map((inv) => (
                  <option key={inv.id} value={inv.id}>
                    {inv.name} (@{inv.username}) · {formatCurrency(inv.cashBalance)}
                  </option>
                ))
              )}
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
          id="admin-adjustments"
          onSubmit={handleAdjustSubmit}
          className="scroll-mt-20 bg-white border border-[#E2E8F0] rounded-2xl p-5 sm:p-6 shadow-xs space-y-4"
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
              value={effectiveAdjustInvestorId}
              onChange={(e) => setAdjustInvestorId(e.target.value)}
              disabled={investorAccounts.length === 0}
              className="w-full px-3.5 py-2.5 text-sm bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB] disabled:opacity-60"
            >
              {investorAccounts.length === 0 ? (
                <option value="">No registered investors yet</option>
              ) : (
                investorAccounts.map((inv) => (
                  <option key={inv.id} value={inv.id}>
                    {inv.name} (@{inv.username}) · Bal {formatCurrency(inv.cashBalance)}
                  </option>
                ))
              )}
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
            className="w-full min-h-[44px] py-2.5 rounded-xl bg-[#2563EB] text-white text-sm font-semibold hover:bg-[#1D4ED8] transition-colors cursor-pointer"
          >
            Apply Adjustment
          </button>
        </form>
      </section>

      {/* Investor Account Management */}
      <section id="admin-investors" className="scroll-mt-20 bg-white border border-[#93C5FD] rounded-2xl shadow-xs overflow-hidden">
        <div className="px-5 sm:px-6 py-4 border-b border-[#BFDBFE] bg-[#EFF6FF]/50 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-sans text-base font-bold text-[#0F172A]">
                Investor Account Management ({filteredInvestors.length})
              </h2>
              <p className="text-xs text-[#64748B]">
                Review active VIP plans, referrals, deposits, and withdrawals, or freeze withdrawals,
                ban, or delete an investor account.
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
                placeholder="Search name, phone, referral..."
                aria-label="Search investors"
                className="w-full pl-9 pr-3 py-2 text-xs bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', label: 'All Accounts' },
                  { id: 'active', label: 'Active Plans' },
                  { id: 'frozen', label: 'Withdraw Frozen' },
                  { id: 'banned', label: 'Banned' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setAccountStatusFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border whitespace-nowrap cursor-pointer ${
                    accountStatusFilter === tab.id
                      ? 'bg-[#2563EB] text-white border-[#2563EB]'
                      : 'bg-white text-[#1E40AF] border-[#BFDBFE] hover:bg-[#EFF6FF]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {investorAccounts.length > 0 &&
              (confirmResetAll ? (
                <div className="inline-flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={isResettingAll}
                    onClick={() => void handleDeleteAllAccountsAndRefresh()}
                    className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#B91C1C] text-white text-xs font-semibold hover:bg-[#991B1B] disabled:opacity-60 whitespace-nowrap cursor-pointer"
                  >
                    {isResettingAll ? 'Deleting...' : 'Confirm Delete All & Refresh'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmResetAll(false)}
                    className="min-h-[36px] px-3 py-1.5 rounded-lg border border-[#E2E8F0] bg-white text-xs font-semibold text-[#64748B] hover:text-[#0F172A] whitespace-nowrap cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmResetAll(true)}
                  className="min-h-[36px] px-3 py-1.5 rounded-lg border border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C] text-xs font-semibold hover:bg-[#FEE2E2] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  Delete All Accounts &amp; Refresh
                </button>
              ))}
          </div>
        </div>

        {(accountMgmtError || accountMgmtSuccess) && (
          <div className="px-5 sm:px-6 pt-4">
            {accountMgmtError && (
              <p
                role="alert"
                className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-xl p-3"
              >
                {accountMgmtError}
              </p>
            )}
            {accountMgmtSuccess && (
              <p
                role="status"
                className="text-xs text-[#059669] bg-[#ECFDF5] border border-[#A7F3D0] rounded-xl p-3"
              >
                {accountMgmtSuccess}
              </p>
            )}
          </div>
        )}

        {filteredInvestors.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-[#64748B]">
            No investor accounts match your current search or filter.
          </div>
        ) : (
          <div className="divide-y divide-[#E2E8F0]">
            {filteredInvestors.map((inv) => {
              const m = investorMetricsMap.get(inv.id) ?? {
                activeVipCount: 0,
                totalHoldingsCount: 0,
                deposits: 0,
                pendingDeposits: 0,
                withdrawals: 0,
                pendingWithdrawals: 0,
                directReferrals: 0,
                teamReferrals: 0,
                referralEarnings: 0,
              };
              const isActiveInvestor = m.activeVipCount > 0;
              const isConfirmingDelete = confirmDeleteInvestorId === inv.id;
              const isRemovingPlans = expandedRemovePlansInvestorId === inv.id;
              const investorHoldings = isRemovingPlans
                ? holdings.filter((h) => h.ownerId === inv.id)
                : [];

              return (
                <div
                  key={inv.id}
                  className="px-5 sm:px-6 py-4 space-y-3 hover:bg-[#F8FAFC] transition-colors"
                >
                  <div className="flex flex-col xl:flex-row xl:items-start justify-between gap-4">
                    <div className="min-w-0 space-y-1.5">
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
                        {inv.withdrawFrozen && (
                          <span className="text-[11px] font-bold text-[#B45309]">
                            Withdraw Frozen
                          </span>
                        )}
                        {inv.isBanned && (
                          <span className="text-[11px] font-bold text-[#B91C1C]">Banned</span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono text-[#475569] tabular-nums">
                        <span>Balance: {formatCurrency(inv.cashBalance)}</span>
                        <span>Earnings: {formatCurrency(inv.todayEarnings)}</span>
                        <span>Active Plans: {m.activeVipCount}</span>
                        <span>
                          Referrals: {m.directReferrals} direct / {m.teamReferrals} team (
                          {inv.myReferralCode})
                        </span>
                        <span>
                          Total Deposit: {formatCurrency(m.deposits)}
                          {m.pendingDeposits > 0
                            ? ` (+${formatCurrency(m.pendingDeposits)} pending)`
                            : ''}
                        </span>
                        <span>
                          Total Withdraw: {formatCurrency(m.withdrawals)}
                          {m.pendingWithdrawals > 0
                            ? ` (+${formatCurrency(m.pendingWithdrawals)} pending)`
                            : ''}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setSelectedReviewInvestorId(inv.id)}
                        className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#2563EB] text-white text-xs font-semibold hover:bg-[#1D4ED8] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                      >
                        <ClipboardList className="w-3.5 h-3.5" aria-hidden="true" />
                        Review Activity
                      </button>

                      <button
                        type="button"
                        onClick={() => handleToggleFreezeWithdraw(inv)}
                        className={`min-h-[36px] px-3 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                          inv.withdrawFrozen
                            ? 'border-[#FDE68A] bg-[#FFFBEB] text-[#92400E] hover:bg-[#FEF3C7]'
                            : 'border-[#E2E8F0] bg-white text-[#475569] hover:bg-[#F8FAFC]'
                        }`}
                      >
                        <Snowflake className="w-3.5 h-3.5" aria-hidden="true" />
                        {inv.withdrawFrozen ? 'Unfreeze Withdraw' : 'Freeze Withdraw'}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleToggleBan(inv)}
                        className={`min-h-[36px] px-3 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                          inv.isBanned
                            ? 'border-[#A7F3D0] bg-[#ECFDF5] text-[#059669] hover:bg-[#D1FAE5]'
                            : 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C] hover:bg-[#FEE2E2]'
                        }`}
                      >
                        <Ban className="w-3.5 h-3.5" aria-hidden="true" />
                        {inv.isBanned ? 'Unban' : 'Ban'}
                      </button>

                      {isConfirmingDelete ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleConfirmDeleteInvestor(inv)}
                            className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#B91C1C] text-white text-xs font-semibold hover:bg-[#991B1B] whitespace-nowrap cursor-pointer"
                          >
                            Confirm Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteInvestorId(null)}
                            className="min-h-[36px] px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] bg-white text-xs font-semibold text-[#64748B] hover:text-[#0F172A] whitespace-nowrap cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteInvestorId(inv.id)}
                          className="min-h-[36px] px-3 py-1.5 rounded-lg border border-[#FECACA] bg-white text-[#B91C1C] text-xs font-semibold hover:bg-[#FEF2F2] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          Delete
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          setGrantInvestorId(inv.id);
                          setGrantSuccess(null);
                          setGrantError(null);
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="min-h-[36px] px-3 py-1.5 rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] text-[#059669] text-xs font-semibold hover:bg-[#D1FAE5] whitespace-nowrap cursor-pointer"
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
                        className="min-h-[36px] px-3 py-1.5 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] text-[#2563EB] text-xs font-semibold hover:bg-[#DBEAFE] whitespace-nowrap cursor-pointer"
                      >
                        Adjust
                      </button>

                      {m.totalHoldingsCount > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setExpandedRemovePlansInvestorId((prev) =>
                              prev === inv.id ? null : inv.id
                            );
                            setAccountMgmtError(null);
                            setAccountMgmtSuccess(null);
                          }}
                          className={`min-h-[36px] px-3 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                            isRemovingPlans
                              ? 'border-[#B91C1C] bg-[#B91C1C] text-white'
                              : 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C] hover:bg-[#FEE2E2]'
                          }`}
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          Remove Plans ({m.totalHoldingsCount})
                        </button>
                      )}
                    </div>
                  </div>

                  {isRemovingPlans && (
                    <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2]/60 p-3.5 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs font-bold text-[#991B1B]">
                          Remove Active Plans for {inv.name} ({investorHoldings.length})
                        </p>
                        <div className="flex flex-wrap items-center gap-2">
                          {investorHoldings.length > 0 && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleRemoveAllInvestorPlans(inv, false)}
                                className="min-h-[32px] px-2.5 py-1 rounded-lg bg-[#B91C1C] text-white text-xs font-semibold hover:bg-[#991B1B] cursor-pointer"
                              >
                                Remove All Only
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRemoveAllInvestorPlans(inv, true)}
                                className="min-h-[32px] px-2.5 py-1 rounded-lg bg-[#2563EB] text-white text-xs font-semibold hover:bg-[#1D4ED8] cursor-pointer"
                              >
                                Remove All + Refund
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => setExpandedRemovePlansInvestorId(null)}
                            className="min-h-[32px] px-2.5 py-1 rounded-lg border border-[#E2E8F0] bg-white text-xs font-semibold text-[#64748B] cursor-pointer"
                          >
                            Close
                          </button>
                        </div>
                      </div>

                      {investorHoldings.length === 0 ? (
                        <p className="text-xs text-[#64748B]">No active plans left.</p>
                      ) : (
                        <div className="bg-white border border-[#FECACA]/80 rounded-lg divide-y divide-[#E2E8F0]">
                          {investorHoldings.map((h) => (
                            <div
                              key={h.id}
                              className="px-3 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                            >
                              <div className="min-w-0">
                                <p className="font-semibold text-[#0F172A] truncate">
                                  {h.fundName}
                                </p>
                                <p className="font-mono text-[#64748B]">
                                  {formatCurrency(h.principalAmount)}
                                  {h.dailyEarnings
                                    ? ` · +${formatCurrency(h.dailyEarnings)}/day`
                                    : ''}
                                </p>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setAccountMgmtError(null);
                                    setAccountMgmtSuccess(null);
                                    const res = adminRemoveHolding(h.id, {
                                      refundPrincipal: false,
                                    });
                                    if (!res.ok) {
                                      setAccountMgmtError(
                                        res.error ?? 'Could not remove plan.'
                                      );
                                      return;
                                    }
                                    setAccountMgmtSuccess(
                                      `Removed ${h.fundName} from ${inv.name} (@${inv.username}).`
                                    );
                                  }}
                                  className="min-h-[32px] px-2.5 py-1 rounded-lg bg-[#B91C1C] text-white text-[11px] font-semibold hover:bg-[#991B1B] cursor-pointer"
                                >
                                  Remove
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setAccountMgmtError(null);
                                    setAccountMgmtSuccess(null);
                                    const res = adminRemoveHolding(h.id, {
                                      refundPrincipal: true,
                                    });
                                    if (!res.ok) {
                                      setAccountMgmtError(
                                        res.error ?? 'Could not remove plan.'
                                      );
                                      return;
                                    }
                                    setAccountMgmtSuccess(
                                      `Removed ${h.fundName} for ${inv.name} and refunded ${formatCurrency(h.principalAmount)}.`
                                    );
                                  }}
                                  className="min-h-[32px] px-2.5 py-1 rounded-lg bg-[#2563EB] text-white text-[11px] font-semibold hover:bg-[#1D4ED8] cursor-pointer"
                                >
                                  +Refund
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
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
                    ? tx.title.startsWith('Admin Removed')
                      ? 'Removed'
                      : `Free (${formatCurrency(tx.amount)})`
                    : `${tx.signedDelta > 0 ? '+' : ''}${formatCurrency(tx.signedDelta)}`}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Investor Account Activity Review Modal */}
      {reviewInvestor && reviewDetails && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="review-investor-title"
          className="fixed inset-0 z-50 bg-[#0F172A]/50 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="bg-white border border-[#E2E8F0] rounded-t-3xl sm:rounded-2xl max-w-3xl w-full p-5 sm:p-6 space-y-5 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4 border-b border-[#E2E8F0] pb-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                  <h2 id="review-investor-title" className="text-lg font-bold text-[#0F172A]">
                    {reviewInvestor.name} (@{reviewInvestor.username})
                  </h2>
                  {reviewInvestor.withdrawFrozen && (
                    <span className="text-xs font-bold text-[#B45309]">Withdraw Frozen</span>
                  )}
                  {reviewInvestor.isBanned && (
                    <span className="text-xs font-bold text-[#B91C1C]">Banned</span>
                  )}
                </div>
                <p className="text-xs font-mono text-[#64748B] mt-0.5">
                  Phone: {reviewInvestor.phoneNumber}
                  {reviewInvestor.email ? ` · ${reviewInvestor.email}` : ''}
                  {reviewInvestor.createdAt
                    ? ` · Joined ${formatShortDate(reviewInvestor.createdAt)}`
                    : ''}
                </p>
                {reviewInvestor.boundPhoneNumber && reviewInvestor.boundName && (
                  <p className="text-xs font-mono text-[#059669] mt-0.5">
                    Bound Payout: {reviewInvestor.boundName} ({reviewInvestor.boundPhoneNumber})
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  setSelectedReviewInvestorId(null);
                  setConfirmDeleteInvestorId(null);
                  setConfirmRemoveHoldingId(null);
                  setReviewHoldingSuccess(null);
                  setReviewHoldingError(null);
                }}
                aria-label="Close investor review"
                className="w-9 h-9 rounded-full border border-[#E2E8F0] flex items-center justify-center text-[#0F172A] shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Summary KPIs */}
            {(() => {
              const m = investorMetricsMap.get(reviewInvestor.id) ?? {
                activeVipCount: 0,
                totalHoldingsCount: 0,
                deposits: 0,
                pendingDeposits: 0,
                withdrawals: 0,
                pendingWithdrawals: 0,
                directReferrals: 0,
                teamReferrals: 0,
                referralEarnings: 0,
              };
              return (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                    <p className="text-[11px] text-[#64748B]">Account Balance</p>
                    <p className="font-mono text-sm font-bold text-[#0F172A] tabular-nums mt-0.5">
                      {formatCurrency(reviewInvestor.cashBalance)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                    <p className="text-[11px] text-[#64748B]">Total Deposit</p>
                    <p className="font-mono text-sm font-bold text-[#2563EB] tabular-nums mt-0.5">
                      {formatCurrency(m.deposits)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                    <p className="text-[11px] text-[#64748B]">Total Withdraw</p>
                    <p className="font-mono text-sm font-bold text-[#B45309] tabular-nums mt-0.5">
                      {formatCurrency(m.withdrawals)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                    <p className="text-[11px] text-[#64748B]">Referral Commissions</p>
                    <p className="font-mono text-sm font-bold text-[#059669] tabular-nums mt-0.5">
                      {formatCurrency(m.referralEarnings)}
                    </p>
                  </div>
                </div>
              );
            })()}

            {/* Moderation Controls inside Review */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => handleToggleFreezeWithdraw(reviewInvestor)}
                className={`min-h-[38px] px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                  reviewInvestor.withdrawFrozen
                    ? 'border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]'
                    : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#0F172A]'
                }`}
              >
                <Snowflake className="w-3.5 h-3.5" aria-hidden="true" />
                {reviewInvestor.withdrawFrozen ? 'Unfreeze Withdrawals' : 'Freeze Withdrawals'}
              </button>

              <button
                type="button"
                onClick={() => handleToggleBan(reviewInvestor)}
                className={`min-h-[38px] px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                  reviewInvestor.isBanned
                    ? 'border-[#A7F3D0] bg-[#ECFDF5] text-[#059669]'
                    : 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]'
                }`}
              >
                <Ban className="w-3.5 h-3.5" aria-hidden="true" />
                {reviewInvestor.isBanned ? 'Unban Account' : 'Ban Account'}
              </button>

              {confirmDeleteInvestorId === reviewInvestor.id ? (
                <div className="inline-flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleConfirmDeleteInvestor(reviewInvestor)}
                    className="min-h-[38px] px-3.5 py-2 rounded-xl bg-[#B91C1C] text-white text-xs font-semibold hover:bg-[#991B1B] cursor-pointer"
                  >
                    Confirm Delete Account
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteInvestorId(null)}
                    className="min-h-[38px] px-3 py-2 rounded-xl border border-[#E2E8F0] bg-white text-xs font-semibold text-[#64748B] cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteInvestorId(reviewInvestor.id)}
                  className="min-h-[38px] px-3.5 py-2 rounded-xl border border-[#FECACA] bg-white text-[#B91C1C] text-xs font-semibold hover:bg-[#FEF2F2] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  Delete Account
                </button>
              )}
            </div>

            {/* Active Plans & Holdings */}
            <div className="space-y-2">
              <h3 className="text-sm font-bold text-[#0F172A]">
                Active Plans &amp; Holdings ({reviewDetails.holdings.length})
              </h3>
              {reviewHoldingError && (
                <p
                  role="alert"
                  className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-xl p-2.5"
                >
                  {reviewHoldingError}
                </p>
              )}
              {reviewHoldingSuccess && (
                <p
                  role="status"
                  className="text-xs text-[#059669] bg-[#ECFDF5] border border-[#A7F3D0] rounded-xl p-2.5"
                >
                  {reviewHoldingSuccess}
                </p>
              )}
              {reviewDetails.holdings.length === 0 ? (
                <p className="text-xs text-[#64748B] border border-[#E2E8F0] rounded-xl p-3">
                  This investor has no active VIP plans or holdings.
                </p>
              ) : (
                <div className="border border-[#E2E8F0] rounded-xl divide-y divide-[#E2E8F0]">
                  {reviewDetails.holdings.map((h) => (
                    <div
                      key={h.id}
                      className="px-4 py-3 space-y-2.5 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="font-semibold text-[#0F172A]">{h.fundName}</p>
                          <p className="font-mono text-[#64748B]">
                            {h.originType === 'vip_plan' ? 'VIP Plan' : 'Direct Fund'} · Acquired{' '}
                            {formatShortDate(h.acquiredAt)}
                          </p>
                        </div>
                        <div className="flex items-center gap-3">
                          <div className="text-right font-mono tabular-nums">
                            <p className="font-bold text-[#0F172A]">
                              {formatCurrency(h.principalAmount)}
                            </p>
                            {h.dailyEarnings ? (
                              <p className="text-[#059669]">+{formatCurrency(h.dailyEarnings)} / day</p>
                            ) : null}
                          </div>
                          {confirmRemoveHoldingId !== h.id && (
                            <button
                              type="button"
                              onClick={() => {
                                setConfirmRemoveHoldingId(h.id);
                                setReviewHoldingError(null);
                                setReviewHoldingSuccess(null);
                              }}
                              className="min-h-[34px] px-2.5 py-1 rounded-lg border border-[#FECACA] bg-white text-[#B91C1C] font-semibold hover:bg-[#FEF2F2] inline-flex items-center gap-1 cursor-pointer shrink-0"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                              Remove
                            </button>
                          )}
                        </div>
                      </div>

                      {confirmRemoveHoldingId === h.id && (
                        <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-[#E2E8F0]">
                          <button
                            type="button"
                            onClick={() => handleRemoveInvestorHolding(h.id, h.fundName, false)}
                            className="min-h-[34px] px-3 py-1.5 rounded-lg bg-[#B91C1C] text-white font-semibold hover:bg-[#991B1B] cursor-pointer"
                          >
                            Remove Only
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveInvestorHolding(h.id, h.fundName, true)}
                            className="min-h-[34px] px-3 py-1.5 rounded-lg bg-[#2563EB] text-white font-semibold hover:bg-[#1D4ED8] cursor-pointer"
                          >
                            Remove + Refund ({formatCurrency(h.principalAmount)})
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmRemoveHoldingId(null)}
                            className="min-h-[34px] px-3 py-1.5 rounded-lg border border-[#E2E8F0] bg-white text-[#64748B] font-semibold cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Referrals */}
            <div className="space-y-2">
              <h3 className="text-sm font-bold text-[#0F172A]">
                Referrals ({reviewDetails.tier1.length} Direct ·{' '}
                {reviewDetails.tier1.length +
                  reviewDetails.tier2.length +
                  reviewDetails.tier3.length}{' '}
                Total Team)
              </h3>
              <div className="border border-[#E2E8F0] rounded-xl p-3.5 space-y-2 text-xs">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[#475569]">
                  <span>
                    Own Referral Code:{' '}
                    <strong className="text-[#2563EB]">{reviewInvestor.myReferralCode}</strong>
                  </span>
                  <span>
                    Referred By:{' '}
                    <strong className="text-[#0F172A]">
                      {reviewDetails.referredByInvestor
                        ? `${reviewDetails.referredByInvestor.name} (${reviewDetails.referredByInvestor.myReferralCode})`
                        : reviewInvestor.referralCode ?? 'Direct Signup'}
                    </strong>
                  </span>
                </div>
                {reviewDetails.tier1.length === 0 ? (
                  <p className="text-[#64748B]">No direct referrals registered yet.</p>
                ) : (
                  <div className="divide-y divide-[#E2E8F0] pt-1">
                    {reviewDetails.tier1.map((member) => {
                      const memberStats = investorMetricsMap.get(member.id);
                      return (
                        <div
                          key={member.id}
                          className="py-2 flex flex-wrap items-center justify-between gap-2 font-mono"
                        >
                          <span className="text-[#0F172A] font-semibold">
                            {member.name} (@{member.username}) · {member.phoneNumber}
                          </span>
                          <span className="text-[#475569]">
                            {(memberStats?.activeVipCount ?? 0) > 0
                              ? `${memberStats?.activeVipCount} Active VIP`
                              : 'No Active VIP'}{' '}
                            · Deposits {formatCurrency(memberStats?.deposits ?? 0)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Complete Account Transaction Activity */}
            <div className="space-y-2">
              <h3 className="text-sm font-bold text-[#0F172A]">
                Deposit, Withdraw &amp; Account Activity ({reviewDetails.transactions.length})
              </h3>
              {reviewDetails.transactions.length === 0 ? (
                <p className="text-xs text-[#64748B] border border-[#E2E8F0] rounded-xl p-3">
                  No transactions recorded for this investor.
                </p>
              ) : (
                <div className="border border-[#E2E8F0] rounded-xl divide-y divide-[#E2E8F0] max-h-64 overflow-y-auto">
                  {reviewDetails.transactions.map((tx) => {
                    const status = tx.status ?? 'approved';
                    const isApprovalTx = tx.type === 'deposit' || tx.type === 'withdraw';
                    return (
                      <div
                        key={tx.id}
                        className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-x-2">
                            <p className="font-semibold text-[#0F172A] truncate">{tx.title}</p>
                            {isApprovalTx && (
                              <span
                                className={`font-bold ${
                                  status === 'pending'
                                    ? 'text-[#B45309]'
                                    : status === 'rejected'
                                    ? 'text-[#B91C1C]'
                                    : 'text-[#059669]'
                                }`}
                              >
                                {status === 'pending'
                                  ? 'Pending'
                                  : status === 'rejected'
                                  ? 'Rejected'
                                  : 'Approved'}
                              </span>
                            )}
                          </div>
                          <p className="font-mono text-[#64748B] truncate">
                            {formatShortDate(tx.createdAt)}
                            {tx.transactionId ? ` · TxID ${tx.transactionId}` : ''}
                            {tx.senderPhone ? ` · From ${tx.senderPhone}` : ''}
                            {tx.type === 'withdraw' && typeof tx.taxAmount === 'number'
                              ? ` · 15% Tax ${formatCurrency(tx.taxAmount)} · Net ${formatCurrency(tx.netAmount ?? tx.amount)}`
                              : ''}
                          </p>
                        </div>
                        <span
                          className={`font-mono font-semibold tabular-nums shrink-0 ${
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
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
