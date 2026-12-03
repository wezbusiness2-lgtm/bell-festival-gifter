import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { CURATED_FUNDS } from '../data/funds';
import { VIP_PLANS } from '../data/vipPlans';
import {
  InvestmentFund,
  InvestorProfile,
  LedgerTransaction,
  PortfolioHolding,
  VipPlan,
} from '../types/investment';
import {
  addDaysToUgandaDateKey,
  diffUgandaDateKeys,
  getUgandaDateKey,
  getWithdrawalWindowStatus,
  WITHDRAW_TAX_RATE,
} from '../utils/finance';

interface PlatformPersistedState {
  activeInvestorId: string;
  adminAuthenticated?: boolean;
  investors: InvestorProfile[];
  holdings: PortfolioHolding[];
  transactions: LedgerTransaction[];
}

export interface RegisterInvestorInput {
  username: string;
  phoneNumber: string;
  email?: string;
  referralCode?: string;
  password: string;
  verifyPassword: string;
}

export interface BindAccountInput {
  phoneNumber: string;
  registeredName: string;
  withdrawalPassword: string;
  verifyWithdrawalPassword: string;
  currentWithdrawalPassword?: string;
}

interface ActionResult<T = undefined> {
  ok: boolean;
  error?: string;
  data?: T;
}

export interface AdminGrantInput {
  investorId: string;
  planId?: string;
  bonusAmount?: number;
  note?: string;
}

export interface AdminAdjustInput {
  investorId: string;
  field: 'cashBalance' | 'todayEarnings';
  mode: 'credit' | 'debit';
  amount: number;
  reason?: string;
}

interface PlatformContextValue {
  funds: InvestmentFund[];
  vipPlans: VipPlan[];
  investors: InvestorProfile[];
  holdings: PortfolioHolding[];
  transactions: LedgerTransaction[];
  activeInvestor: InvestorProfile;
  isAuthenticated: boolean;
  activeHoldings: PortfolioHolding[];
  tier1Members: InvestorProfile[];
  tier2Members: InvestorProfile[];
  tier3Members: InvestorProfile[];
  teamMembers: InvestorProfile[];
  activeTransactions: LedgerTransaction[];
  switchInvestor: (investorId: string) => void;
  registerInvestor: (input: RegisterInvestorInput) => ActionResult<InvestorProfile>;
  signInInvestor: (phoneNumber: string, password: string) => ActionResult<InvestorProfile>;
  signOutInvestor: () => void;
  findInvestorByPhone: (phoneNumber: string) => InvestorProfile | undefined;
  resetPasswordByPhone: (
    phoneNumber: string,
    newPassword: string,
    verifyPassword: string
  ) => ActionResult<InvestorProfile>;
  canCheckInToday: boolean;
  dailyCheckInAmount: number;
  hasActiveBell: boolean;
  isWithdrawalAccountBound: boolean;
  isAdmin: boolean;
  adminHasPassword: boolean;
  justLoggedIn: boolean;
  clearJustLoggedIn: () => void;
  setupAdminAccess: (
    adminEmail: string,
    password: string,
    verifyPassword: string
  ) => ActionResult<InvestorProfile>;
  unlockAdminAccess: (password: string) => ActionResult<InvestorProfile>;
  resetAdminAccess: (
    adminEmail: string,
    adminPhone: string,
    newPassword: string,
    verifyPassword: string
  ) => ActionResult<InvestorProfile>;
  signOutAdmin: () => void;
  bindWithdrawalAccount: (input: BindAccountInput) => ActionResult<InvestorProfile>;
  performDailyCheckIn: () => ActionResult<number>;
  depositCash: (
    amount: number,
    methodLabel: string,
    senderPhone: string,
    transactionId: string
  ) => ActionResult;
  withdrawCash: (
    amount: number,
    destination: string,
    withdrawalPassword: string
  ) => ActionResult<{
    requestedAmount: number;
    taxAmount: number;
    netAmount: number;
  }>;
  investVipPlan: (planId: string) => ActionResult<PortfolioHolding>;
  investDirect: (fundId: string, amount: number) => ActionResult<PortfolioHolding>;
  adminGrantProductAndBonus: (input: AdminGrantInput) => ActionResult;
  adminAdjustBalance: (input: AdminAdjustInput) => ActionResult;
  adminApproveTransaction: (txId: string) => ActionResult;
  adminRejectTransaction: (txId: string) => ActionResult;
  adminToggleBanInvestor: (investorId: string) => ActionResult<boolean>;
  adminToggleFreezeWithdraw: (investorId: string) => ActionResult<boolean>;
  adminDeleteInvestor: (investorId: string) => ActionResult;
  adminDeleteAllAccounts: (options?: { resetAdminPassword?: boolean }) => ActionResult;
  resetDemoPlatform: () => void;
}

const DAILY_CHECK_IN_REWARD = 300;
const REFERRAL_TIER_RATES = [0.2, 0.02, 0.01] as const;

function getTodayDateKey(): string {
  return getUgandaDateKey();
}

function settleUgandaDailyIncome(
  prev: PlatformPersistedState,
  nowDate = new Date()
): PlatformPersistedState {
  const todayUgandaKey = getUgandaDateKey(nowDate);
  const investorById = new Map(prev.investors.map((inv) => [inv.id, inv]));

  const hasStaleTodayEarnings = prev.investors.some(
    (inv) => inv.todayEarnings > 0 && inv.lastEarningsUgandaDate !== todayUgandaKey
  );

  let hasPendingIncome = false;
  for (const h of prev.holdings) {
    if (h.originType !== 'vip_plan') continue;
    const owner = investorById.get(h.ownerId);
    if (!owner || owner.isBanned) continue;
    const durationDays = h.durationDays ?? 90;
    const daysCredited = h.daysCredited ?? 0;
    if (daysCredited >= durationDays) continue;
    const lastKey = h.lastCreditedUgandaDate ?? getUgandaDateKey(new Date(h.acquiredAt));
    if (diffUgandaDateKeys(lastKey, todayUgandaKey) > 0) {
      hasPendingIncome = true;
      break;
    }
  }

  if (!hasPendingIncome && !hasStaleTodayEarnings) {
    return prev;
  }

  const existingTxIds = new Set(prev.transactions.map((t) => t.id));
  const cashCredits = new Map<string, number>();
  const todayCredits = new Map<string, number>();
  const newTransactions: LedgerTransaction[] = [];

  const updatedHoldings = prev.holdings.map((h) => {
    if (h.originType !== 'vip_plan') return h;
    const owner = investorById.get(h.ownerId);
    if (!owner || owner.isBanned) return h;

    const durationDays = h.durationDays ?? 90;
    const daysCredited = h.daysCredited ?? 0;
    const remainingDays = Math.max(0, durationDays - daysCredited);
    if (remainingDays === 0) return h;

    const lastKey = h.lastCreditedUgandaDate ?? getUgandaDateKey(new Date(h.acquiredAt));
    const elapsedDays = diffUgandaDateKeys(lastKey, todayUgandaKey);
    const daysToCredit = Math.min(remainingDays, elapsedDays);
    if (daysToCredit <= 0) return h;

    const dailyPay = h.dailyEarnings ?? Math.round(h.principalAmount * 0.25);
    let totalAddedForHolding = 0;

    for (let step = 1; step <= daysToCredit; step++) {
      const dayNumber = daysCredited + step;
      const payoutDateKey = addDaysToUgandaDateKey(lastKey, step);
      const txId = `tx-daily-${h.id}-d${dayNumber}`;
      if (existingTxIds.has(txId)) continue;

      existingTxIds.add(txId);
      totalAddedForHolding += dailyPay;
      cashCredits.set(h.ownerId, (cashCredits.get(h.ownerId) ?? 0) + dailyPay);
      if (payoutDateKey === todayUgandaKey) {
        todayCredits.set(h.ownerId, (todayCredits.get(h.ownerId) ?? 0) + dailyPay);
      }

      newTransactions.push({
        id: txId,
        ownerId: h.ownerId,
        type: 'daily_income',
        title: `Daily Income (00:00 Uganda Time) · ${h.fundName} · Day ${dayNumber}/${durationDays}`,
        fundName: h.fundName,
        amount: dailyPay,
        signedDelta: dailyPay,
        referenceCode: `${payoutDateKey} 00:00 EAT`,
        createdAt: `${payoutDateKey}T00:00:00+03:00`,
      });
    }

    return {
      ...h,
      daysCredited: daysCredited + daysToCredit,
      lastCreditedUgandaDate: addDaysToUgandaDateKey(lastKey, daysToCredit),
      currentValue: Math.round((h.currentValue + totalAddedForHolding) * 100) / 100,
    };
  });

  const updatedInvestors = prev.investors.map((inv) => {
    const addCash = cashCredits.get(inv.id) ?? 0;
    const addToday = todayCredits.get(inv.id) ?? 0;
    const baseToday = inv.lastEarningsUgandaDate === todayUgandaKey ? inv.todayEarnings : 0;

    if (
      addCash === 0 &&
      addToday === 0 &&
      inv.todayEarnings === baseToday &&
      inv.lastEarningsUgandaDate === todayUgandaKey
    ) {
      return inv;
    }

    return {
      ...inv,
      cashBalance: Math.round((inv.cashBalance + addCash) * 100) / 100,
      todayEarnings: Math.round((baseToday + addToday) * 100) / 100,
      lastEarningsUgandaDate: todayUgandaKey,
    };
  });

  newTransactions.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  return {
    ...prev,
    investors: updatedInvestors,
    holdings: updatedHoldings,
    transactions: [...newTransactions, ...prev.transactions],
  };
}

function applyUplineReferralCommissions(
  investors: InvestorProfile[],
  investorId: string,
  investmentAmount: number,
  planLabel: string,
  now: string
): { updatedInvestors: InvestorProfile[]; bonusTransactions: LedgerTransaction[] } {
  const actor = investors.find((i) => i.id === investorId);
  if (!actor) return { updatedInvestors: investors, bonusTransactions: [] };

  const credits = new Map<string, number>();
  const bonusTransactions: LedgerTransaction[] = [];
  const visited = new Set<string>([investorId]);

  let currentCode = actor.referralCode?.toUpperCase();
  for (let tierIdx = 0; tierIdx < REFERRAL_TIER_RATES.length; tierIdx++) {
    if (!currentCode) break;
    const upline = investors.find(
      (inv) => inv.myReferralCode.toUpperCase() === currentCode && !visited.has(inv.id)
    );
    if (!upline) break;

    visited.add(upline.id);
    const rate = REFERRAL_TIER_RATES[tierIdx];
    const commission = Math.round(investmentAmount * rate);
    if (commission > 0) {
      credits.set(upline.id, (credits.get(upline.id) ?? 0) + commission);
      bonusTransactions.push({
        id: `tx-comm-${Date.now()}-t${tierIdx + 1}-${upline.id}`,
        ownerId: upline.id,
        type: 'referral_bonus',
        title: `Tier ${tierIdx + 1} (${Math.round(rate * 100)}%) Commission · ${actor.name} (${planLabel})`,
        amount: commission,
        signedDelta: commission,
        referenceCode: `TIER${tierIdx + 1}`,
        createdAt: now,
      });
    }
    currentCode = upline.referralCode?.toUpperCase();
  }

  const updatedInvestors = investors.map((inv) => {
    const add = credits.get(inv.id);
    return add ? { ...inv, cashBalance: Math.round((inv.cashBalance + add) * 100) / 100 } : inv;
  });

  return { updatedInvestors, bonusTransactions };
}

function normalizePhoneDigits(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 11 && digits.startsWith('1')) {
    return digits.slice(1);
  }
  if (digits.length === 12 && digits.startsWith('256')) {
    return `0${digits.slice(3)}`;
  }
  return digits;
}

const LEGACY_STORAGE_KEYS = [
  'bfg_platform_state',
  'bfg_platform_state_v1',
  'bfg_platform_state_v2',
  'bfg_platform_state_v3',
  'bfg_platform_state_v4',
  'bfg_platform_state_v5',
  'bfg_platform_state_v6',
  'bfg_platform_state_v7',
];
const STORAGE_KEY = 'bfg_platform_state_v8';
const ADMIN_ID = 'inv-akera';
const ADMIN_EMAIL = 'akerarogerswezroji@gmail.com';

const createAdminProfile = (): InvestorProfile => ({
  id: ADMIN_ID,
  name: 'Akera Rogers',
  username: 'akera_rogers',
  phoneNumber: '0763369392',
  email: ADMIN_EMAIL,
  myReferralCode: 'BELL-AKERA',
  location: 'Admin · Uganda',
  role: 'admin',
  cashBalance: 0,
  todayEarnings: 0,
  createdAt: '2026-01-01T08:00:00.000Z',
});

const GUEST_VISITOR_PROFILE: InvestorProfile = {
  id: '',
  name: 'Guest Visitor',
  username: 'guest',
  phoneNumber: '',
  myReferralCode: '',
  location: 'Not signed in',
  cashBalance: 0,
  todayEarnings: 0,
  createdAt: '',
};

const createInitialState = (existingAdmin?: InvestorProfile): PlatformPersistedState => ({
  activeInvestorId: '',
  adminAuthenticated: false,
  investors: [existingAdmin ? { ...createAdminProfile(), password: existingAdmin.password } : createAdminProfile()],
  holdings: [],
  transactions: [],
});

function clearLegacyPlatformStorage() {
  try {
    for (const key of LEGACY_STORAGE_KEYS) {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage access errors
  }
}

function loadInitialState(): PlatformPersistedState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      // Fresh start reset (v8): remove all prior account storage keys and start blank.
      clearLegacyPlatformStorage();
      return createInitialState();
    }

    const parsed = JSON.parse(raw) as PlatformPersistedState;
    if (!parsed || !Array.isArray(parsed.investors) || parsed.investors.length === 0) {
      return createInitialState();
    }
    const hasAdmin = parsed.investors.some((inv) => inv.id === ADMIN_ID || inv.role === 'admin');
    const normalizedInvestors = hasAdmin
      ? parsed.investors
      : [createAdminProfile(), ...parsed.investors];

    const validActiveId =
      typeof parsed.activeInvestorId === 'string' &&
      normalizedInvestors.some(
        (inv) =>
          inv.id === parsed.activeInvestorId &&
          inv.role !== 'admin' &&
          inv.id !== ADMIN_ID &&
          !inv.isBanned
      )
        ? parsed.activeInvestorId
        : '';

    return settleUgandaDailyIncome({
      activeInvestorId: validActiveId,
      adminAuthenticated: Boolean(parsed.adminAuthenticated),
      investors: normalizedInvestors,
      holdings: Array.isArray(parsed.holdings) ? parsed.holdings : [],
      transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
    });
  } catch {
    return createInitialState();
  }
}

const PlatformContext = createContext<PlatformContextValue | null>(null);

export function PlatformProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<PlatformPersistedState>(loadInitialState);
  const [justLoggedIn, setJustLoggedIn] = useState(false);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors cleanly
    }
  }, [state]);

  useEffect(() => {
    const runSettlement = () => {
      setState((prev) => settleUgandaDailyIncome(prev));
    };
    runSettlement();
    const timer = window.setInterval(runSettlement, 15000);
    const onFocus = () => runSettlement();
    window.addEventListener('focus', onFocus);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', onFocus);
    };
  }, []);

  const matchedInvestor = useMemo(
    () =>
      state.activeInvestorId
        ? state.investors.find(
            (inv) =>
              inv.id === state.activeInvestorId &&
              inv.role !== 'admin' &&
              inv.id !== ADMIN_ID
          ) ?? null
        : null,
    [state.investors, state.activeInvestorId]
  );

  const isAuthenticated = Boolean(matchedInvestor);
  const activeInvestor = matchedInvestor ?? GUEST_VISITOR_PROFILE;

  const activeHoldings = useMemo(
    () =>
      matchedInvestor
        ? state.holdings
            .filter((h) => h.ownerId === matchedInvestor.id)
            .sort((a, b) => new Date(b.acquiredAt).getTime() - new Date(a.acquiredAt).getTime())
        : [],
    [state.holdings, matchedInvestor]
  );

  const hasActiveBell = useMemo(
    () => activeHoldings.some((h) => h.originType === 'vip_plan'),
    [activeHoldings]
  );

  const isWithdrawalAccountBound = Boolean(
    matchedInvestor?.boundPhoneNumber &&
      matchedInvestor?.boundName &&
      matchedInvestor?.withdrawalPassword
  );

  const { tier1Members, tier2Members, tier3Members, teamMembers } = useMemo(() => {
    if (!matchedInvestor || !matchedInvestor.myReferralCode) {
      return {
        tier1Members: [],
        tier2Members: [],
        tier3Members: [],
        teamMembers: [],
      };
    }

    const myCode = matchedInvestor.myReferralCode.toUpperCase();
    const t1 = state.investors.filter(
      (inv) => inv.id !== matchedInvestor.id && inv.referralCode?.toUpperCase() === myCode
    );
    const t1Codes = new Set(t1.map((m) => m.myReferralCode.toUpperCase()));
    const t1Ids = new Set(t1.map((m) => m.id));

    const t2 = state.investors.filter(
      (inv) =>
        inv.id !== matchedInvestor.id &&
        !t1Ids.has(inv.id) &&
        inv.referralCode &&
        t1Codes.has(inv.referralCode.toUpperCase())
    );
    const t2Codes = new Set(t2.map((m) => m.myReferralCode.toUpperCase()));
    const t2Ids = new Set(t2.map((m) => m.id));

    const t3 = state.investors.filter(
      (inv) =>
        inv.id !== matchedInvestor.id &&
        !t1Ids.has(inv.id) &&
        !t2Ids.has(inv.id) &&
        inv.referralCode &&
        t2Codes.has(inv.referralCode.toUpperCase())
    );

    return {
      tier1Members: t1,
      tier2Members: t2,
      tier3Members: t3,
      teamMembers: [...t1, ...t2, ...t3],
    };
  }, [state.investors, matchedInvestor]);

  const activeTransactions = useMemo(
    () =>
      matchedInvestor
        ? state.transactions
            .filter((t) => t.ownerId === matchedInvestor.id)
            .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        : [],
    [state.transactions, matchedInvestor]
  );

  const switchInvestor = (investorId: string) => {
    setState((prev) => {
      const target = prev.investors.find((i) => i.id === investorId);
      if (!target || target.role === 'admin' || target.isBanned) return prev;
      return { ...prev, activeInvestorId: investorId };
    });
  };

  const signOutInvestor = () => {
    setJustLoggedIn(false);
    setState((prev) => ({ ...prev, activeInvestorId: '' }));
  };

  const registerInvestor = (input: RegisterInvestorInput): ActionResult<InvestorProfile> => {
    const username = input.username.trim();
    const phoneNumber = input.phoneNumber.trim();
    const email = input.email?.trim() ?? '';
    const referralCode = input.referralCode?.trim().toUpperCase() ?? '';
    const password = input.password;
    const verifyPassword = input.verifyPassword;

    if (!/^[a-zA-Z0-9_.-]{3,32}$/.test(username)) {
      return {
        ok: false,
        error: 'Username must be 3–32 characters using letters, numbers, dots, or underscores.',
      };
    }

    if (state.investors.some((inv) => inv.username.toLowerCase() === username.toLowerCase())) {
      return { ok: false, error: 'That username is already registered. Please choose another.' };
    }

    const digitsOnly = phoneNumber.replace(/\D/g, '');
    if (digitsOnly.length < 7 || digitsOnly.length > 15) {
      return { ok: false, error: 'Please enter a valid phone number (7 to 15 digits).' };
    }

    const normalizedNewPhone = normalizePhoneDigits(phoneNumber);
    if (
      state.investors.some(
        (inv) => normalizePhoneDigits(inv.phoneNumber) === normalizedNewPhone
      )
    ) {
      return {
        ok: false,
        error: 'That phone number is already registered to an investor account.',
      };
    }

    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return { ok: false, error: 'Please enter a valid email address or leave it blank.' };
    }

    if (referralCode && !/^[A-Z0-9_-]{3,24}$/.test(referralCode)) {
      return {
        ok: false,
        error: 'Referral code must be 3–24 alphanumeric characters or left blank.',
      };
    }

    if (password.length < 8) {
      return { ok: false, error: 'Password must be at least 8 characters long.' };
    }

    if (password !== verifyPassword) {
      return { ok: false, error: 'Passwords do not match. Please verify your password.' };
    }

    const now = new Date().toISOString();
    const hasReferral = referralCode.length > 0;
    const openingBalance = 3000;
    const newId = `inv-${Date.now()}`;
    const myReferralCode = `BELL-${username.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 8)}`;

    const newInvestor: InvestorProfile = {
      id: newId,
      name: username,
      username,
      phoneNumber,
      email: email || undefined,
      referralCode: referralCode || undefined,
      myReferralCode,
      password,
      location: 'Registered Investor',
      cashBalance: openingBalance,
      todayEarnings: 0,
      createdAt: now,
    };

    const welcomeTx: LedgerTransaction = {
      id: `tx-${Date.now()}`,
      ownerId: newId,
      type: 'deposit',
      title: hasReferral
        ? `Registration Bonus (Referred via ${referralCode})`
        : 'Registration Bonus',
      amount: openingBalance,
      signedDelta: openingBalance,
      referenceCode: hasReferral ? referralCode : 'REG3000',
      createdAt: now,
    };

    // Credit referrer if referralCode matches an existing investor's myReferralCode
    const referrer = hasReferral
      ? state.investors.find(
          (inv) => inv.myReferralCode.toUpperCase() === referralCode
        )
      : undefined;

    const referrerBonusTx: LedgerTransaction | null = referrer
      ? {
          id: `tx-ref-${Date.now()}`,
          ownerId: referrer.id,
          type: 'referral_bonus',
          title: `Team Referral Bonus (${username})`,
          amount: 2500,
          signedDelta: 2500,
          referenceCode: referralCode,
          createdAt: now,
        }
      : null;

    setState((prev) => ({
      ...prev,
      activeInvestorId: newId,
      investors: prev.investors
        .map((inv) =>
          referrer && inv.id === referrer.id
            ? { ...inv, cashBalance: inv.cashBalance + 2500 }
            : inv
        )
        .concat(newInvestor),
      transactions: referrerBonusTx
        ? [welcomeTx, referrerBonusTx, ...prev.transactions]
        : [welcomeTx, ...prev.transactions],
    }));

    return { ok: true, data: newInvestor };
  };

  const findInvestorByPhone = (phoneNumber: string): InvestorProfile | undefined => {
    const cleanDigits = normalizePhoneDigits(phoneNumber);
    if (cleanDigits.length < 7) return undefined;
    return state.investors.find(
      (inv) => normalizePhoneDigits(inv.phoneNumber) === cleanDigits
    );
  };

  const signInInvestor = (phoneNumber: string, password: string): ActionResult<InvestorProfile> => {
    const cleanDigits = normalizePhoneDigits(phoneNumber);
    if (cleanDigits.length < 7) {
      return { ok: false, error: 'Please enter your registered phone number.' };
    }
    const match = state.investors.find(
      (inv) => normalizePhoneDigits(inv.phoneNumber) === cleanDigits
    );
    if (!match) {
      return { ok: false, error: 'No investor account is registered with that phone number.' };
    }
    if (match.role === 'admin' || match.id === ADMIN_ID) {
      return {
        ok: false,
        error: 'Administrator accounts can only sign in through the dedicated Admin App.',
      };
    }
    if (match.isBanned) {
      return {
        ok: false,
        error: 'This investor account has been banned by the Administrator.',
      };
    }
    if (!password) {
      return { ok: false, error: 'Please enter your password.' };
    }
    if (!match.password || match.password !== password) {
      return {
        ok: false,
        error:
          'Incorrect password. Use "Forgot password?" below to reset automatically with your registered phone number.',
      };
    }

    setState((prev) => ({ ...prev, activeInvestorId: match.id }));
    setJustLoggedIn(true);
    return { ok: true, data: match };
  };

  const resetPasswordByPhone = (
    phoneNumber: string,
    newPassword: string,
    verifyPassword: string
  ): ActionResult<InvestorProfile> => {
    const match = findInvestorByPhone(phoneNumber);
    if (!match) {
      return {
        ok: false,
        error: 'No registered investor account matches that phone number.',
      };
    }
    if (match.role === 'admin' || match.id === ADMIN_ID) {
      return {
        ok: false,
        error: 'Administrator password recovery is only available inside the dedicated Admin App.',
      };
    }
    if (match.isBanned) {
      return {
        ok: false,
        error: 'This investor account has been banned by the Administrator.',
      };
    }
    if (newPassword.length < 8) {
      return { ok: false, error: 'New password must be at least 8 characters long.' };
    }
    if (newPassword !== verifyPassword) {
      return { ok: false, error: 'Passwords do not match. Please verify your new password.' };
    }

    const updatedInvestor: InvestorProfile = {
      ...match,
      password: newPassword,
    };

    setState((prev) => ({
      ...prev,
      activeInvestorId: match.id,
      investors: prev.investors.map((inv) =>
        inv.id === match.id ? updatedInvestor : inv
      ),
    }));

    return { ok: true, data: updatedInvestor };
  };

  const bindWithdrawalAccount = (input: BindAccountInput): ActionResult<InvestorProfile> => {
    if (!matchedInvestor) {
      return {
        ok: false,
        error: 'Please register or log in before binding your withdrawal account.',
      };
    }
    if (matchedInvestor.isBanned) {
      return {
        ok: false,
        error: 'This account is banned and cannot bind payout details.',
      };
    }

    const cleanPhone = input.phoneNumber.trim();
    const digitsOnly = cleanPhone.replace(/\D/g, '');
    if (digitsOnly.length < 7 || digitsOnly.length > 15) {
      return {
        ok: false,
        error: 'Please enter a valid payout phone number (7 to 15 digits).',
      };
    }

    const cleanName = input.registeredName.trim();
    if (cleanName.length < 2 || cleanName.length > 60) {
      return {
        ok: false,
        error: 'Please enter the registered account name (2 to 60 characters).',
      };
    }

    if (matchedInvestor.withdrawalPassword) {
      if (!input.currentWithdrawalPassword) {
        return {
          ok: false,
          error: 'Enter your current withdrawal password to update bound account details.',
        };
      }
      if (input.currentWithdrawalPassword !== matchedInvestor.withdrawalPassword) {
        return {
          ok: false,
          error: 'Current withdrawal password is incorrect.',
        };
      }
    }

    if (input.withdrawalPassword.length < 4) {
      return {
        ok: false,
        error: 'Withdrawal password must be at least 4 characters long.',
      };
    }

    if (input.withdrawalPassword !== input.verifyWithdrawalPassword) {
      return {
        ok: false,
        error: 'Withdrawal passwords do not match. Please verify your withdrawal password.',
      };
    }

    const now = new Date().toISOString();
    const updatedInvestor: InvestorProfile = {
      ...matchedInvestor,
      boundPhoneNumber: cleanPhone,
      boundName: cleanName,
      withdrawalPassword: input.withdrawalPassword,
      accountBoundAt: matchedInvestor.accountBoundAt ?? now,
    };

    setState((prev) => ({
      ...prev,
      investors: prev.investors.map((inv) =>
        inv.id === matchedInvestor.id ? updatedInvestor : inv
      ),
    }));

    return { ok: true, data: updatedInvestor };
  };

  const depositCash = (
    amount: number,
    methodLabel: string,
    senderPhone: string,
    transactionId: string
  ): ActionResult => {
    if (!matchedInvestor) {
      return { ok: false, error: 'Please register or log in before submitting a deposit.' };
    }
    if (matchedInvestor.isBanned) {
      return { ok: false, error: 'This account is banned and cannot submit deposits.' };
    }
    if (!Number.isFinite(amount) || amount < 10000 || amount > 50000000) {
      return { ok: false, error: 'Enter a deposit between UGX 10,000 and UGX 50,000,000.' };
    }

    const cleanPhone = senderPhone.trim();
    const phoneDigits = cleanPhone.replace(/\D/g, '');
    if (phoneDigits.length < 7 || phoneDigits.length > 15) {
      return {
        ok: false,
        error: 'Enter the valid mobile number (7–15 digits) you used to send the deposit.',
      };
    }

    const cleanTxId = transactionId.trim();
    if (cleanTxId.length < 4) {
      return {
        ok: false,
        error: 'Enter the Transaction ID from your MTN or Airtel confirmation SMS.',
      };
    }

    const duplicateTx = state.transactions.some(
      (t) =>
        t.type === 'deposit' &&
        t.status !== 'rejected' &&
        t.transactionId?.toUpperCase() === cleanTxId.toUpperCase()
    );
    if (duplicateTx) {
      return {
        ok: false,
        error: 'This Transaction ID has already been submitted for deposit review.',
      };
    }

    const cleanAmount = Math.round(amount * 100) / 100;
    const now = new Date().toISOString();

    setState((prev) => ({
      ...prev,
      transactions: [
        {
          id: `tx-${Date.now()}`,
          ownerId: prev.activeInvestorId,
          type: 'deposit',
          title: `Deposit via ${methodLabel} · From ${cleanPhone}`,
          amount: cleanAmount,
          signedDelta: cleanAmount,
          referenceCode: cleanTxId,
          status: 'pending',
          senderPhone: cleanPhone,
          depositChannel: methodLabel,
          transactionId: cleanTxId,
          createdAt: now,
        },
        ...prev.transactions,
      ],
    }));

    return { ok: true };
  };

  const withdrawCash = (
    amount: number,
    destination: string,
    withdrawalPassword: string
  ): ActionResult<{ requestedAmount: number; taxAmount: number; netAmount: number }> => {
    if (!matchedInvestor) {
      return { ok: false, error: 'Please register or log in before requesting a withdrawal.' };
    }
    if (matchedInvestor.isBanned) {
      return { ok: false, error: 'This account is banned and cannot submit withdrawals.' };
    }
    if (activeInvestor.withdrawFrozen) {
      return {
        ok: false,
        error: 'Withdrawals are currently frozen on this account by the Administrator.',
      };
    }
    const hasActiveVip = state.holdings.some(
      (h) => h.ownerId === activeInvestor.id && h.originType === 'vip_plan'
    );
    if (!hasActiveVip) {
      return {
        ok: false,
        error:
          'Withdrawals are only eligible for accounts with an active Bell (VIP plan). Activate a VIP plan first.',
      };
    }

    if (
      !matchedInvestor.boundPhoneNumber ||
      !matchedInvestor.boundName ||
      !matchedInvestor.withdrawalPassword
    ) {
      return {
        ok: false,
        error:
          'Please bind your payout account (phone number, registered name, and withdrawal password) in My account before withdrawing.',
      };
    }

    if (!withdrawalPassword || withdrawalPassword !== matchedInvestor.withdrawalPassword) {
      return {
        ok: false,
        error: 'Incorrect withdrawal password. Please check your bound withdrawal password.',
      };
    }

    const windowStatus = getWithdrawalWindowStatus();
    if (!windowStatus.isOpen) {
      return {
        ok: false,
        error: `Withdrawals are only allowed between ${windowStatus.windowLabel} (current time: ${windowStatus.currentTimeLabel}).`,
      };
    }

    if (!Number.isFinite(amount) || amount < 5000) {
      return { ok: false, error: 'Minimum withdrawal amount is UGX 5,000.' };
    }
    const cleanAmount = Math.round(amount * 100) / 100;
    if (cleanAmount > activeInvestor.cashBalance) {
      return { ok: false, error: 'Withdrawal exceeds your available account balance.' };
    }

    const taxAmount = Math.round(cleanAmount * WITHDRAW_TAX_RATE);
    const netAmount = Math.round((cleanAmount - taxAmount) * 100) / 100;
    const cleanDest = destination.trim() || matchedInvestor.boundPhoneNumber;
    const now = new Date().toISOString();
    const refCode = `WDR-${Math.floor(1000 + Math.random() * 9000)}`;

    setState((prev) => ({
      ...prev,
      investors: prev.investors.map((inv) =>
        inv.id === prev.activeInvestorId
          ? { ...inv, cashBalance: Math.round((inv.cashBalance - cleanAmount) * 100) / 100 }
          : inv
      ),
      transactions: [
        {
          id: `tx-${Date.now()}`,
          ownerId: prev.activeInvestorId,
          type: 'withdraw',
          title: `Withdrawal to ${cleanDest} (${matchedInvestor.boundName})`,
          amount: cleanAmount,
          signedDelta: -cleanAmount,
          referenceCode: refCode,
          status: 'pending',
          taxAmount,
          netAmount,
          createdAt: now,
        },
        ...prev.transactions,
      ],
    }));

    return {
      ok: true,
      data: {
        requestedAmount: cleanAmount,
        taxAmount,
        netAmount,
      },
    };
  };

  const investVipPlan = (planId: string): ActionResult<PortfolioHolding> => {
    if (!matchedInvestor) {
      return { ok: false, error: 'Please register or log in before activating a VIP plan.' };
    }
    if (matchedInvestor.isBanned) {
      return { ok: false, error: 'This account is banned and cannot activate plans.' };
    }
    const plan = VIP_PLANS.find((p) => p.id === planId);
    if (!plan) return { ok: false, error: 'Selected VIP plan was not found.' };

    if (plan.price > activeInvestor.cashBalance) {
      return {
        ok: false,
        error: `Insufficient balance for ${plan.tierLabel}. Deposit at least ${
          'UGX ' + Math.round(plan.price - activeInvestor.cashBalance).toLocaleString('en-US')
        } more.`,
      };
    }

    const now = new Date().toISOString();
    const todayUgandaKey = getUgandaDateKey();
    const newHolding: PortfolioHolding = {
      id: `hold-${Date.now()}`,
      ownerId: activeInvestor.id,
      fundId: plan.id,
      fundName: `${plan.tierLabel} · ${plan.name}`,
      ticker: plan.tierLabel.replace(/\s+/g, ''),
      riskTier: plan.price >= 500000 ? 'Growth' : plan.price >= 40000 ? 'Balanced' : 'Conservative',
      principalAmount: plan.price,
      currentValue: plan.price,
      targetApy: plan.dailyYieldPercent,
      dailyEarnings: plan.dailyEarnings,
      durationDays: plan.durationDays,
      daysCredited: 0,
      lastCreditedUgandaDate: todayUgandaKey,
      originType: 'vip_plan',
      acquiredAt: now,
    };

    setState((prev) => {
      const deducted = prev.investors.map((inv) =>
        inv.id === prev.activeInvestorId
          ? {
              ...inv,
              cashBalance: Math.round((inv.cashBalance - plan.price) * 100) / 100,
              todayEarnings:
                inv.lastEarningsUgandaDate === todayUgandaKey ? inv.todayEarnings : 0,
              lastEarningsUgandaDate: todayUgandaKey,
            }
          : inv
      );
      const { updatedInvestors, bonusTransactions } = applyUplineReferralCommissions(
        deducted,
        prev.activeInvestorId,
        plan.price,
        plan.tierLabel,
        now
      );

      return {
        ...prev,
        investors: updatedInvestors,
        holdings: [newHolding, ...prev.holdings],
        transactions: [
          {
            id: `tx-${Date.now()}`,
            ownerId: prev.activeInvestorId,
            type: 'invest',
            title: `Activated ${plan.tierLabel} · ${plan.name}`,
            fundName: plan.name,
            amount: plan.price,
            signedDelta: -plan.price,
            referenceCode: plan.tierLabel.replace(/\s+/g, ''),
            createdAt: now,
          },
          ...bonusTransactions,
          ...prev.transactions,
        ],
      };
    });

    return { ok: true, data: newHolding };
  };

  const investDirect = (fundId: string, amount: number): ActionResult<PortfolioHolding> => {
    if (!matchedInvestor) {
      return { ok: false, error: 'Please register or log in before allocating funds.' };
    }
    if (matchedInvestor.isBanned) {
      return { ok: false, error: 'This account is banned and cannot allocate funds.' };
    }
    const fund = CURATED_FUNDS.find((f) => f.id === fundId);
    if (!fund) return { ok: false, error: 'Selected fund was not found.' };

    if (!Number.isFinite(amount) || amount < fund.minInvestment) {
      return {
        ok: false,
        error: `Minimum allocation for ${fund.name} is UGX ${fund.minInvestment.toLocaleString('en-US')}.`,
      };
    }

    const cleanAmount = Math.round(amount * 100) / 100;
    if (cleanAmount > activeInvestor.cashBalance) {
      return {
        ok: false,
        error: 'Insufficient available balance. Use Deposit on My page first.',
      };
    }

    const now = new Date().toISOString();
    const newHolding: PortfolioHolding = {
      id: `hold-${Date.now()}`,
      ownerId: activeInvestor.id,
      fundId: fund.id,
      fundName: fund.name,
      ticker: fund.ticker,
      riskTier: fund.riskTier,
      principalAmount: cleanAmount,
      currentValue: cleanAmount,
      targetApy: fund.targetApy,
      originType: 'direct',
      acquiredAt: now,
    };

    setState((prev) => {
      const deducted = prev.investors.map((inv) =>
        inv.id === prev.activeInvestorId
          ? { ...inv, cashBalance: Math.round((inv.cashBalance - cleanAmount) * 100) / 100 }
          : inv
      );
      const { updatedInvestors, bonusTransactions } = applyUplineReferralCommissions(
        deducted,
        prev.activeInvestorId,
        cleanAmount,
        fund.ticker,
        now
      );

      return {
        ...prev,
        investors: updatedInvestors,
        holdings: [newHolding, ...prev.holdings],
        transactions: [
          {
            id: `tx-${Date.now()}`,
            ownerId: prev.activeInvestorId,
            type: 'invest',
            title: 'Direct Fund Allocation',
            fundName: fund.name,
            amount: cleanAmount,
            signedDelta: -cleanAmount,
            referenceCode: fund.ticker,
            createdAt: now,
          },
          ...bonusTransactions,
          ...prev.transactions,
        ],
      };
    });

    return { ok: true, data: newHolding };
  };

  const todayDateKey = getTodayDateKey();
  const canCheckInToday = Boolean(matchedInvestor && matchedInvestor.lastCheckInDate !== todayDateKey);

  const performDailyCheckIn = (): ActionResult<number> => {
    if (!matchedInvestor) {
      return { ok: false, error: 'Please register or log in to claim daily check-in.' };
    }
    if (matchedInvestor.isBanned) {
      return { ok: false, error: 'This account is banned and cannot claim daily check-in.' };
    }
    const currentDayKey = getTodayDateKey();
    if (matchedInvestor.lastCheckInDate === currentDayKey) {
      return {
        ok: false,
        error: 'You have already claimed your daily check-in today. Come back tomorrow.',
      };
    }

    const now = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      investors: prev.investors.map((inv) =>
        inv.id === prev.activeInvestorId
          ? {
              ...inv,
              cashBalance: Math.round((inv.cashBalance + DAILY_CHECK_IN_REWARD) * 100) / 100,
              todayEarnings:
                Math.round(
                  ((inv.lastEarningsUgandaDate === currentDayKey ? inv.todayEarnings : 0) +
                    DAILY_CHECK_IN_REWARD) *
                    100
                ) / 100,
              lastEarningsUgandaDate: currentDayKey,
              lastCheckInDate: currentDayKey,
            }
          : inv
      ),
      transactions: [
        {
          id: `tx-checkin-${Date.now()}`,
          ownerId: prev.activeInvestorId,
          type: 'check_in',
          title: 'Daily Check-In Bonus',
          amount: DAILY_CHECK_IN_REWARD,
          signedDelta: DAILY_CHECK_IN_REWARD,
          referenceCode: currentDayKey,
          createdAt: now,
        },
        ...prev.transactions,
      ],
    }));

    return { ok: true, data: DAILY_CHECK_IN_REWARD };
  };

  const adminProfile = useMemo(
    () => state.investors.find((inv) => inv.role === 'admin' || inv.id === ADMIN_ID),
    [state.investors]
  );
  const isAdmin = Boolean(state.adminAuthenticated && adminProfile);
  const adminHasPassword = Boolean(adminProfile?.password);

  const setupAdminAccess = (
    adminEmail: string,
    password: string,
    verifyPassword: string
  ): ActionResult<InvestorProfile> => {
    if (!adminProfile) {
      return { ok: false, error: 'Admin profile is unavailable.' };
    }
    if (adminProfile.password) {
      return { ok: false, error: 'Admin password is already set. Please sign in.' };
    }
    if (adminEmail.trim().toLowerCase() !== ADMIN_EMAIL) {
      return {
        ok: false,
        error: 'The email entered does not match the registered Admin account email.',
      };
    }
    if (password.length < 8) {
      return { ok: false, error: 'Admin password must be at least 8 characters long.' };
    }
    if (password !== verifyPassword) {
      return { ok: false, error: 'Passwords do not match. Please verify your password.' };
    }

    const updatedAdmin: InvestorProfile = {
      ...adminProfile,
      password,
    };

    setState((prev) => ({
      ...prev,
      adminAuthenticated: true,
      investors: prev.investors.map((inv) =>
        inv.id === updatedAdmin.id ? updatedAdmin : inv
      ),
    }));

    return { ok: true, data: updatedAdmin };
  };

  const unlockAdminAccess = (password: string): ActionResult<InvestorProfile> => {
    if (!adminProfile || !adminProfile.password) {
      return { ok: false, error: 'Set up your Admin password first.' };
    }
    if (adminProfile.password !== password) {
      return { ok: false, error: 'Incorrect Admin password.' };
    }
    setState((prev) => ({ ...prev, adminAuthenticated: true }));
    return { ok: true, data: adminProfile };
  };

  const resetAdminAccess = (
    adminEmail: string,
    adminPhone: string,
    newPassword: string,
    verifyPassword: string
  ): ActionResult<InvestorProfile> => {
    if (!adminProfile) {
      return { ok: false, error: 'Admin profile is unavailable.' };
    }
    if (adminEmail.trim().toLowerCase() !== ADMIN_EMAIL) {
      return {
        ok: false,
        error: 'The email entered does not match the registered Admin owner email.',
      };
    }
    const cleanPhone = normalizePhoneDigits(adminPhone);
    if (!cleanPhone || cleanPhone !== normalizePhoneDigits(adminProfile.phoneNumber)) {
      return {
        ok: false,
        error: 'The phone number entered does not match the registered Admin phone number.',
      };
    }
    if (newPassword.length < 8) {
      return { ok: false, error: 'New Admin password must be at least 8 characters long.' };
    }
    if (newPassword !== verifyPassword) {
      return { ok: false, error: 'Passwords do not match. Please verify your new Admin password.' };
    }

    const updatedAdmin: InvestorProfile = {
      ...adminProfile,
      password: newPassword,
    };

    setState((prev) => ({
      ...prev,
      adminAuthenticated: true,
      investors: prev.investors.map((inv) =>
        inv.id === updatedAdmin.id ? updatedAdmin : inv
      ),
    }));

    return { ok: true, data: updatedAdmin };
  };

  const signOutAdmin = () => {
    setState((prev) => ({ ...prev, adminAuthenticated: false }));
  };

  const adminGrantProductAndBonus = (input: AdminGrantInput): ActionResult => {
    if (!isAdmin) {
      return { ok: false, error: 'Admin privileges are required for this action.' };
    }
    const target = state.investors.find((inv) => inv.id === input.investorId);
    if (!target) {
      return { ok: false, error: 'Selected investor account was not found.' };
    }

    const plan = input.planId ? VIP_PLANS.find((p) => p.id === input.planId) : undefined;
    if (input.planId && !plan) {
      return { ok: false, error: 'Selected VIP plan product was not found.' };
    }

    const rawBonus = input.bonusAmount ?? 0;
    const cleanBonus = Number.isFinite(rawBonus) && rawBonus > 0 ? Math.round(rawBonus * 100) / 100 : 0;

    if (!plan && cleanBonus <= 0) {
      return {
        ok: false,
        error: 'Select a free VIP product and/or enter a positive bonus amount.',
      };
    }

    const now = new Date().toISOString();
    const todayUgandaKey = getUgandaDateKey();
    const cleanNote = input.note?.trim();
    const newHoldings: PortfolioHolding[] = [];
    const newTxs: LedgerTransaction[] = [];

    if (plan) {
      newHoldings.push({
        id: `hold-admin-${Date.now()}`,
        ownerId: target.id,
        fundId: plan.id,
        fundName: `${plan.tierLabel} · ${plan.name}`,
        ticker: plan.tierLabel.replace(/\s+/g, ''),
        riskTier:
          plan.price >= 500000 ? 'Growth' : plan.price >= 40000 ? 'Balanced' : 'Conservative',
        principalAmount: plan.price,
        currentValue: plan.price,
        targetApy: plan.dailyYieldPercent,
        dailyEarnings: plan.dailyEarnings,
        durationDays: plan.durationDays,
        daysCredited: 0,
        lastCreditedUgandaDate: todayUgandaKey,
        originType: 'vip_plan',
        acquiredAt: now,
      });

      newTxs.push({
        id: `tx-admin-prod-${Date.now()}`,
        ownerId: target.id,
        type: 'admin_bonus',
        title: cleanNote
          ? `Free ${plan.tierLabel} · ${cleanNote}`
          : `Free Product Grant (${plan.tierLabel} · ${plan.name})`,
        fundName: plan.name,
        amount: plan.price,
        signedDelta: 0,
        referenceCode: `GFT-${plan.tierLabel.replace(/\s+/g, '')}`,
        createdAt: now,
      });
    }

    if (cleanBonus > 0) {
      newTxs.push({
        id: `tx-admin-bonus-${Date.now() + 1}`,
        ownerId: target.id,
        type: 'admin_bonus',
        title: cleanNote ? `Admin Bonus · ${cleanNote}` : 'Admin Bonus Credit',
        amount: cleanBonus,
        signedDelta: cleanBonus,
        referenceCode: `BON-${Math.floor(1000 + Math.random() * 9000)}`,
        createdAt: now,
      });
    }

    setState((prev) => ({
      ...prev,
      investors: prev.investors.map((inv) =>
        inv.id === target.id
          ? {
              ...inv,
              cashBalance: Math.round((inv.cashBalance + cleanBonus) * 100) / 100,
              todayEarnings:
                inv.lastEarningsUgandaDate === todayUgandaKey ? inv.todayEarnings : 0,
              lastEarningsUgandaDate: todayUgandaKey,
            }
          : inv
      ),
      holdings: [...newHoldings, ...prev.holdings],
      transactions: [...newTxs, ...prev.transactions],
    }));

    return { ok: true };
  };

  const adminAdjustBalance = (input: AdminAdjustInput): ActionResult => {
    if (!isAdmin) {
      return { ok: false, error: 'Admin privileges are required for this action.' };
    }
    const target = state.investors.find((inv) => inv.id === input.investorId);
    if (!target) {
      return { ok: false, error: 'Selected investor account was not found.' };
    }
    if (!Number.isFinite(input.amount) || input.amount <= 0) {
      return { ok: false, error: 'Enter a valid adjustment amount greater than UGX 0.' };
    }

    const cleanAmount = Math.round(input.amount * 100) / 100;
    const currentValue =
      input.field === 'cashBalance' ? target.cashBalance : target.todayEarnings;

    if (input.mode === 'debit' && cleanAmount > currentValue) {
      return {
        ok: false,
        error: `Debit exceeds investor's current ${
          input.field === 'cashBalance' ? 'Account Balance' : "Today's Earnings"
        }.`,
      };
    }

    const signedDelta = input.mode === 'credit' ? cleanAmount : -cleanAmount;
    const nextValue = Math.round((currentValue + signedDelta) * 100) / 100;
    const fieldLabel = input.field === 'cashBalance' ? 'Account Balance' : "Today's Earnings";
    const reasonText = input.reason?.trim() || `${input.mode === 'credit' ? 'Credit' : 'Debit'} ${fieldLabel}`;
    const now = new Date().toISOString();

    setState((prev) => ({
      ...prev,
      investors: prev.investors.map((inv) =>
        inv.id === target.id
          ? {
              ...inv,
              [input.field]: nextValue,
              ...(input.field === 'todayEarnings'
                ? { lastEarningsUgandaDate: getUgandaDateKey() }
                : {}),
            }
          : inv
      ),
      transactions: [
        {
          id: `tx-adj-${Date.now()}`,
          ownerId: target.id,
          type: 'admin_adjustment',
          title: `Admin Adjustment (${fieldLabel}): ${reasonText}`,
          amount: cleanAmount,
          signedDelta,
          referenceCode: `ADJ-${Math.floor(1000 + Math.random() * 9000)}`,
          createdAt: now,
        },
        ...prev.transactions,
      ],
    }));

    return { ok: true };
  };

  const adminApproveTransaction = (txId: string): ActionResult => {
    if (!isAdmin) {
      return { ok: false, error: 'Admin privileges are required for this action.' };
    }
    const targetTx = state.transactions.find((t) => t.id === txId);
    if (!targetTx) {
      return { ok: false, error: 'Transaction record was not found.' };
    }
    if (targetTx.status !== 'pending') {
      return { ok: false, error: 'Only pending transactions can be approved.' };
    }
    if (targetTx.type !== 'deposit' && targetTx.type !== 'withdraw') {
      return { ok: false, error: 'Only deposit and withdrawal requests require approval.' };
    }

    const now = new Date().toISOString();

    setState((prev) => ({
      ...prev,
      investors:
        targetTx.type === 'deposit'
          ? prev.investors.map((inv) =>
              inv.id === targetTx.ownerId
                ? {
                    ...inv,
                    cashBalance: Math.round((inv.cashBalance + targetTx.amount) * 100) / 100,
                  }
                : inv
            )
          : prev.investors,
      transactions: prev.transactions.map((t) =>
        t.id === txId ? { ...t, status: 'approved', reviewedAt: now } : t
      ),
    }));

    return { ok: true };
  };

  const adminRejectTransaction = (txId: string): ActionResult => {
    if (!isAdmin) {
      return { ok: false, error: 'Admin privileges are required for this action.' };
    }
    const targetTx = state.transactions.find((t) => t.id === txId);
    if (!targetTx) {
      return { ok: false, error: 'Transaction record was not found.' };
    }
    if (targetTx.status !== 'pending') {
      return { ok: false, error: 'Only pending transactions can be rejected.' };
    }
    if (targetTx.type !== 'deposit' && targetTx.type !== 'withdraw') {
      return { ok: false, error: 'Only deposit and withdrawal requests can be rejected.' };
    }

    const now = new Date().toISOString();

    setState((prev) => ({
      ...prev,
      investors:
        targetTx.type === 'withdraw'
          ? prev.investors.map((inv) =>
              inv.id === targetTx.ownerId
                ? {
                    ...inv,
                    cashBalance: Math.round((inv.cashBalance + targetTx.amount) * 100) / 100,
                  }
                : inv
            )
          : prev.investors,
      transactions: prev.transactions.map((t) =>
        t.id === txId ? { ...t, status: 'rejected', reviewedAt: now } : t
      ),
    }));

    return { ok: true };
  };

  const adminToggleBanInvestor = (investorId: string): ActionResult<boolean> => {
    if (!isAdmin) {
      return { ok: false, error: 'Admin privileges are required for this action.' };
    }
    const target = state.investors.find((inv) => inv.id === investorId);
    if (!target || target.role === 'admin') {
      return { ok: false, error: 'Selected investor account cannot be banned.' };
    }

    const nextBanned = !target.isBanned;
    const now = new Date().toISOString();

    setState((prev) => ({
      ...prev,
      investors: prev.investors.map((inv) =>
        inv.id === investorId
          ? {
              ...inv,
              isBanned: nextBanned,
              bannedAt: nextBanned ? now : undefined,
            }
          : inv
      ),
    }));

    return { ok: true, data: nextBanned };
  };

  const adminToggleFreezeWithdraw = (investorId: string): ActionResult<boolean> => {
    if (!isAdmin) {
      return { ok: false, error: 'Admin privileges are required for this action.' };
    }
    const target = state.investors.find((inv) => inv.id === investorId);
    if (!target || target.role === 'admin') {
      return { ok: false, error: 'Selected investor account was not found.' };
    }

    const nextFrozen = !target.withdrawFrozen;
    const now = new Date().toISOString();

    setState((prev) => ({
      ...prev,
      investors: prev.investors.map((inv) =>
        inv.id === investorId
          ? {
              ...inv,
              withdrawFrozen: nextFrozen,
              withdrawFrozenAt: nextFrozen ? now : undefined,
            }
          : inv
      ),
    }));

    return { ok: true, data: nextFrozen };
  };

  const adminDeleteInvestor = (investorId: string): ActionResult => {
    if (!isAdmin) {
      return { ok: false, error: 'Admin privileges are required for this action.' };
    }
    const target = state.investors.find((inv) => inv.id === investorId);
    if (!target || target.role === 'admin') {
      return { ok: false, error: 'Selected investor account cannot be deleted.' };
    }

    setState((prev) => ({
      ...prev,
      investors: prev.investors.filter((inv) => inv.id !== investorId),
      holdings: prev.holdings.filter((h) => h.ownerId !== investorId),
      transactions: prev.transactions.filter((t) => t.ownerId !== investorId),
    }));

    return { ok: true };
  };

  const adminDeleteAllAccounts = (
    options?: { resetAdminPassword?: boolean }
  ): ActionResult => {
    if (!isAdmin) {
      return { ok: false, error: 'Admin privileges are required for this action.' };
    }
    const resetAdminPassword = Boolean(options?.resetAdminPassword);
    clearLegacyPlatformStorage();
    const freshState: PlatformPersistedState = {
      ...createInitialState(resetAdminPassword ? undefined : adminProfile),
      adminAuthenticated: !resetAdminPassword,
    };
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(freshState));
    } catch {
      // Ignore storage quota errors cleanly
    }
    setState(freshState);
    return { ok: true };
  };

  const resetDemoPlatform = () => {
    clearLegacyPlatformStorage();
    const fresh = createInitialState();
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    } catch {
      // Ignore storage quota errors cleanly
    }
    setState(fresh);
  };

  return (
    <PlatformContext.Provider
      value={{
        funds: CURATED_FUNDS,
        vipPlans: VIP_PLANS,
        investors: state.investors,
        holdings: state.holdings,
        transactions: state.transactions,
        activeInvestor,
        isAuthenticated,
        activeHoldings,
        tier1Members,
        tier2Members,
        tier3Members,
        teamMembers,
        activeTransactions,
        canCheckInToday,
        dailyCheckInAmount: DAILY_CHECK_IN_REWARD,
        hasActiveBell,
        isWithdrawalAccountBound,
        isAdmin,
        adminHasPassword,
        justLoggedIn,
        clearJustLoggedIn: () => setJustLoggedIn(false),
        setupAdminAccess,
        unlockAdminAccess,
        resetAdminAccess,
        signOutAdmin,
        switchInvestor,
        registerInvestor,
        signInInvestor,
        signOutInvestor,
        findInvestorByPhone,
        resetPasswordByPhone,
        bindWithdrawalAccount,
        performDailyCheckIn,
        depositCash,
        withdrawCash,
        investVipPlan,
        investDirect,
        adminGrantProductAndBonus,
        adminAdjustBalance,
        adminApproveTransaction,
        adminRejectTransaction,
        adminToggleBanInvestor,
        adminToggleFreezeWithdraw,
        adminDeleteInvestor,
        adminDeleteAllAccounts,
        resetDemoPlatform,
      }}
    >
      {children}
    </PlatformContext.Provider>
  );
}

export function usePlatform() {
  const ctx = useContext(PlatformContext);
  if (!ctx) {
    throw new Error('usePlatform must be used within PlatformProvider');
  }
  return ctx;
}
