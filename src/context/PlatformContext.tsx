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

interface PlatformPersistedState {
  activeInvestorId: string;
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
  activeHoldings: PortfolioHolding[];
  tier1Members: InvestorProfile[];
  tier2Members: InvestorProfile[];
  tier3Members: InvestorProfile[];
  teamMembers: InvestorProfile[];
  activeTransactions: LedgerTransaction[];
  switchInvestor: (investorId: string) => void;
  registerInvestor: (input: RegisterInvestorInput) => ActionResult<InvestorProfile>;
  signInInvestor: (phoneNumber: string, password: string) => ActionResult<InvestorProfile>;
  findInvestorByPhone: (phoneNumber: string) => InvestorProfile | undefined;
  resetPasswordByPhone: (
    phoneNumber: string,
    newPassword: string,
    verifyPassword: string
  ) => ActionResult<InvestorProfile>;
  canCheckInToday: boolean;
  dailyCheckInAmount: number;
  hasActiveBell: boolean;
  justLoggedIn: boolean;
  clearJustLoggedIn: () => void;
  performDailyCheckIn: () => ActionResult<number>;
  depositCash: (amount: number, methodLabel?: string) => ActionResult;
  withdrawCash: (amount: number, destination: string) => ActionResult;
  investVipPlan: (planId: string) => ActionResult<PortfolioHolding>;
  investDirect: (fundId: string, amount: number) => ActionResult<PortfolioHolding>;
  adminGrantProductAndBonus: (input: AdminGrantInput) => ActionResult;
  adminAdjustBalance: (input: AdminAdjustInput) => ActionResult;
  resetDemoPlatform: () => void;
}

const DAILY_CHECK_IN_REWARD = 300;
const REFERRAL_TIER_RATES = [0.2, 0.02, 0.01] as const;

function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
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
  return digits;
}

const STORAGE_KEY = 'bfg_platform_state_v6';

const createInitialState = (): PlatformPersistedState => ({
  activeInvestorId: 'inv-elena',
  investors: [
    {
      id: 'inv-elena',
      name: 'Elena Vance',
      username: 'elena_vance',
      phoneNumber: '+1 (415) 555-0148',
      email: 'elena.vance@bellfestival.example',
      myReferralCode: 'BELL-ELENA',
      password: 'demo-password',
      location: 'San Francisco, CA',
      cashBalance: 150000,
      todayEarnings: 6250,
      createdAt: '2026-03-10T09:00:00.000Z',
    },
    {
      id: 'inv-marcus',
      name: 'Marcus Bell',
      username: 'marcus_bell',
      phoneNumber: '+1 (617) 555-0192',
      email: 'marcus.bell@bellfestival.example',
      referralCode: 'BELL-ELENA',
      myReferralCode: 'BELL-MARCUS',
      password: 'demo-password',
      location: 'Boston, MA',
      cashBalance: 45000,
      todayEarnings: 3750,
      createdAt: '2026-05-15T11:20:00.000Z',
    },
    {
      id: 'inv-nadia',
      name: 'Nadia Okafor',
      username: 'nadia_okafor',
      phoneNumber: '+1 (312) 555-0174',
      email: 'nadia@bellfestival.example',
      referralCode: 'BELL-ELENA',
      myReferralCode: 'BELL-NADIA',
      password: 'demo-password',
      location: 'Chicago, IL',
      cashBalance: 22000,
      todayEarnings: 2500,
      createdAt: '2026-08-21T15:10:00.000Z',
    },
    {
      id: 'inv-david',
      name: 'David Kigozi',
      username: 'david_kigozi',
      phoneNumber: '+256 772 550 183',
      email: 'david.kigozi@bellfestival.example',
      referralCode: 'BELL-MARCUS',
      myReferralCode: 'BELL-DAVID',
      password: 'demo-password',
      location: 'Kampala',
      cashBalance: 38000,
      todayEarnings: 6250,
      createdAt: '2026-09-12T08:45:00.000Z',
    },
    {
      id: 'inv-sara',
      name: 'Sara Namono',
      username: 'sara_namono',
      phoneNumber: '+256 701 550 241',
      referralCode: 'BELL-DAVID',
      myReferralCode: 'BELL-SARA',
      password: 'demo-password',
      location: 'Entebbe',
      cashBalance: 18500,
      todayEarnings: 2500,
      createdAt: '2026-10-04T14:20:00.000Z',
    },
  ],
  holdings: [
    {
      id: 'hold-101',
      ownerId: 'inv-elena',
      fundId: 'vip-3-25000',
      fundName: 'VIP 3 · Silver Reserve',
      ticker: 'VIP3',
      riskTier: 'Balanced',
      principalAmount: 25000,
      currentValue: 31250,
      targetApy: 25,
      dailyEarnings: 6250,
      durationDays: 90,
      originType: 'vip_plan',
      acquiredAt: '2026-11-18T10:30:00.000Z',
    },
    {
      id: 'hold-102',
      ownerId: 'inv-elena',
      fundId: 'sovereign-winter-treasury',
      fundName: 'Sovereign Winter Treasury',
      ticker: 'BFGT',
      riskTier: 'Conservative',
      principalAmount: 40000,
      currentValue: 42080,
      targetApy: 5.2,
      originType: 'direct',
      acquiredAt: '2026-06-02T14:15:00.000Z',
    },
    {
      id: 'hold-103',
      ownerId: 'inv-marcus',
      fundId: 'vip-2-15000',
      fundName: 'VIP 2 · Bronze Chime',
      ticker: 'VIP2',
      riskTier: 'Balanced',
      principalAmount: 15000,
      currentValue: 18750,
      targetApy: 25,
      dailyEarnings: 3750,
      durationDays: 90,
      originType: 'vip_plan',
      acquiredAt: '2026-11-19T09:00:00.000Z',
    },
    {
      id: 'hold-104',
      ownerId: 'inv-nadia',
      fundId: 'vip-1-10000',
      fundName: 'VIP 1 · Starter Bell',
      ticker: 'VIP1',
      riskTier: 'Conservative',
      principalAmount: 10000,
      currentValue: 12500,
      targetApy: 25,
      dailyEarnings: 2500,
      durationDays: 90,
      originType: 'vip_plan',
      acquiredAt: '2026-11-21T12:00:00.000Z',
    },
    {
      id: 'hold-105',
      ownerId: 'inv-david',
      fundId: 'vip-3-25000',
      fundName: 'VIP 3 · Silver Reserve',
      ticker: 'VIP3',
      riskTier: 'Balanced',
      principalAmount: 25000,
      currentValue: 31250,
      targetApy: 25,
      dailyEarnings: 6250,
      durationDays: 90,
      originType: 'vip_plan',
      acquiredAt: '2026-11-22T10:15:00.000Z',
    },
    {
      id: 'hold-106',
      ownerId: 'inv-sara',
      fundId: 'vip-1-10000',
      fundName: 'VIP 1 · Starter Bell',
      ticker: 'VIP1',
      riskTier: 'Conservative',
      principalAmount: 10000,
      currentValue: 12500,
      targetApy: 25,
      dailyEarnings: 2500,
      durationDays: 90,
      originType: 'vip_plan',
      acquiredAt: '2026-11-23T15:30:00.000Z',
    },
  ],
  transactions: [
    {
      id: 'tx-1001',
      ownerId: 'inv-elena',
      type: 'deposit',
      title: 'Wallet Deposit · Mobile / Bank Transfer',
      amount: 209400,
      signedDelta: 209400,
      referenceCode: 'DEP-8410',
      createdAt: '2026-03-10T09:00:00.000Z',
    },
    {
      id: 'tx-1002',
      ownerId: 'inv-elena',
      type: 'invest',
      title: 'VIP 3 · Silver Reserve',
      fundName: 'Silver Reserve',
      amount: 25000,
      signedDelta: -25000,
      referenceCode: 'VIP3',
      createdAt: '2026-11-18T10:30:00.000Z',
    },
    {
      id: 'tx-1003',
      ownerId: 'inv-elena',
      type: 'referral_bonus',
      title: 'Tier 1 (20%) Commission · Marcus Bell (VIP 2)',
      amount: 3000,
      signedDelta: 3000,
      referenceCode: 'TIER1',
      createdAt: '2026-11-19T09:05:00.000Z',
    },
    {
      id: 'tx-1004',
      ownerId: 'inv-elena',
      type: 'referral_bonus',
      title: 'Tier 1 (20%) Commission · Nadia Okafor (VIP 1)',
      amount: 2000,
      signedDelta: 2000,
      referenceCode: 'TIER1',
      createdAt: '2026-11-21T12:05:00.000Z',
    },
    {
      id: 'tx-1005',
      ownerId: 'inv-elena',
      type: 'referral_bonus',
      title: 'Tier 2 (2%) Commission · David Kigozi (VIP 3)',
      amount: 500,
      signedDelta: 500,
      referenceCode: 'TIER2',
      createdAt: '2026-11-22T10:16:00.000Z',
    },
    {
      id: 'tx-1006',
      ownerId: 'inv-elena',
      type: 'referral_bonus',
      title: 'Tier 3 (1%) Commission · Sara Namono (VIP 1)',
      amount: 100,
      signedDelta: 100,
      referenceCode: 'TIER3',
      createdAt: '2026-11-23T15:31:00.000Z',
    },
    {
      id: 'tx-2001',
      ownerId: 'inv-marcus',
      type: 'deposit',
      title: 'Wallet Deposit · Bank Transfer',
      amount: 55000,
      signedDelta: 55000,
      referenceCode: 'DEP-3192',
      createdAt: '2026-05-15T11:20:00.000Z',
    },
    {
      id: 'tx-2002',
      ownerId: 'inv-marcus',
      type: 'invest',
      title: 'VIP 2 · Bronze Chime',
      fundName: 'Bronze Chime',
      amount: 15000,
      signedDelta: -15000,
      referenceCode: 'VIP2',
      createdAt: '2026-11-19T09:00:00.000Z',
    },
    {
      id: 'tx-2003',
      ownerId: 'inv-marcus',
      type: 'referral_bonus',
      title: 'Tier 1 (20%) Commission · David Kigozi (VIP 3)',
      amount: 5000,
      signedDelta: 5000,
      referenceCode: 'TIER1',
      createdAt: '2026-11-22T10:16:00.000Z',
    },
  ],
});

function loadInitialState(): PlatformPersistedState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw) as PlatformPersistedState;
    if (
      !parsed ||
      !Array.isArray(parsed.investors) ||
      parsed.investors.length === 0 ||
      !parsed.activeInvestorId
    ) {
      return createInitialState();
    }
    return parsed;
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

  const activeInvestor = useMemo(
    () => state.investors.find((inv) => inv.id === state.activeInvestorId) ?? state.investors[0],
    [state.investors, state.activeInvestorId]
  );

  const activeHoldings = useMemo(
    () =>
      state.holdings
        .filter((h) => h.ownerId === activeInvestor.id)
        .sort((a, b) => new Date(b.acquiredAt).getTime() - new Date(a.acquiredAt).getTime()),
    [state.holdings, activeInvestor.id]
  );

  const hasActiveBell = useMemo(
    () => activeHoldings.some((h) => h.originType === 'vip_plan'),
    [activeHoldings]
  );

  const { tier1Members, tier2Members, tier3Members, teamMembers } = useMemo(() => {
    const myCode = activeInvestor.myReferralCode.toUpperCase();
    const t1 = state.investors.filter(
      (inv) => inv.id !== activeInvestor.id && inv.referralCode?.toUpperCase() === myCode
    );
    const t1Codes = new Set(t1.map((m) => m.myReferralCode.toUpperCase()));
    const t1Ids = new Set(t1.map((m) => m.id));

    const t2 = state.investors.filter(
      (inv) =>
        inv.id !== activeInvestor.id &&
        !t1Ids.has(inv.id) &&
        inv.referralCode &&
        t1Codes.has(inv.referralCode.toUpperCase())
    );
    const t2Codes = new Set(t2.map((m) => m.myReferralCode.toUpperCase()));
    const t2Ids = new Set(t2.map((m) => m.id));

    const t3 = state.investors.filter(
      (inv) =>
        inv.id !== activeInvestor.id &&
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
  }, [state.investors, activeInvestor]);

  const activeTransactions = useMemo(
    () =>
      state.transactions
        .filter((t) => t.ownerId === activeInvestor.id)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    [state.transactions, activeInvestor.id]
  );

  const switchInvestor = (investorId: string) => {
    setState((prev) => {
      if (!prev.investors.some((i) => i.id === investorId)) return prev;
      return { ...prev, activeInvestorId: investorId };
    });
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
    if (!password) {
      return { ok: false, error: 'Please enter your password.' };
    }
    if (match.password && match.password !== password) {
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

  const depositCash = (amount: number, methodLabel = 'Wallet Deposit'): ActionResult => {
    if (!Number.isFinite(amount) || amount < 10000 || amount > 50000000) {
      return { ok: false, error: 'Enter a deposit between UGX 10,000 and UGX 50,000,000.' };
    }
    const cleanAmount = Math.round(amount * 100) / 100;
    const now = new Date().toISOString();
    const refCode = `DEP-${Math.floor(1000 + Math.random() * 9000)}`;

    setState((prev) => ({
      ...prev,
      investors: prev.investors.map((inv) =>
        inv.id === prev.activeInvestorId
          ? { ...inv, cashBalance: Math.round((inv.cashBalance + cleanAmount) * 100) / 100 }
          : inv
      ),
      transactions: [
        {
          id: `tx-${Date.now()}`,
          ownerId: prev.activeInvestorId,
          type: 'deposit',
          title: methodLabel,
          amount: cleanAmount,
          signedDelta: cleanAmount,
          referenceCode: refCode,
          createdAt: now,
        },
        ...prev.transactions,
      ],
    }));

    return { ok: true };
  };

  const withdrawCash = (amount: number, destination: string): ActionResult => {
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
    if (!Number.isFinite(amount) || amount < 5000) {
      return { ok: false, error: 'Minimum withdrawal amount is UGX 5,000.' };
    }
    const cleanAmount = Math.round(amount * 100) / 100;
    if (cleanAmount > activeInvestor.cashBalance) {
      return { ok: false, error: 'Withdrawal exceeds your available account balance.' };
    }
    const cleanDest = destination.trim() || activeInvestor.phoneNumber;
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
          title: `Withdrawal to ${cleanDest}`,
          amount: cleanAmount,
          signedDelta: -cleanAmount,
          referenceCode: refCode,
          createdAt: now,
        },
        ...prev.transactions,
      ],
    }));

    return { ok: true };
  };

  const investVipPlan = (planId: string): ActionResult<PortfolioHolding> => {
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
    const newHolding: PortfolioHolding = {
      id: `hold-${Date.now()}`,
      ownerId: activeInvestor.id,
      fundId: plan.id,
      fundName: `${plan.tierLabel} · ${plan.name}`,
      ticker: plan.tierLabel.replace(/\s+/g, ''),
      riskTier: plan.price >= 500000 ? 'Growth' : plan.price >= 40000 ? 'Balanced' : 'Conservative',
      principalAmount: plan.price,
      currentValue: plan.price + plan.dailyEarnings,
      targetApy: plan.dailyYieldPercent,
      dailyEarnings: plan.dailyEarnings,
      durationDays: plan.durationDays,
      originType: 'vip_plan',
      acquiredAt: now,
    };

    setState((prev) => {
      const deducted = prev.investors.map((inv) =>
        inv.id === prev.activeInvestorId
          ? {
              ...inv,
              cashBalance: Math.round((inv.cashBalance - plan.price) * 100) / 100,
              todayEarnings: Math.round((inv.todayEarnings + plan.dailyEarnings) * 100) / 100,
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
  const canCheckInToday = activeInvestor.lastCheckInDate !== todayDateKey;

  const performDailyCheckIn = (): ActionResult<number> => {
    const currentDayKey = getTodayDateKey();
    if (activeInvestor.lastCheckInDate === currentDayKey) {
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
              todayEarnings: Math.round((inv.todayEarnings + DAILY_CHECK_IN_REWARD) * 100) / 100,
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

  const adminGrantProductAndBonus = (input: AdminGrantInput): ActionResult => {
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
        currentValue: plan.price + plan.dailyEarnings,
        targetApy: plan.dailyYieldPercent,
        dailyEarnings: plan.dailyEarnings,
        durationDays: plan.durationDays,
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
              todayEarnings: Math.round(
                (inv.todayEarnings + (plan ? plan.dailyEarnings : 0)) * 100
              ) / 100,
            }
          : inv
      ),
      holdings: [...newHoldings, ...prev.holdings],
      transactions: [...newTxs, ...prev.transactions],
    }));

    return { ok: true };
  };

  const adminAdjustBalance = (input: AdminAdjustInput): ActionResult => {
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

  const resetDemoPlatform = () => {
    const fresh = createInitialState();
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
        activeHoldings,
        tier1Members,
        tier2Members,
        tier3Members,
        teamMembers,
        activeTransactions,
        canCheckInToday,
        dailyCheckInAmount: DAILY_CHECK_IN_REWARD,
        hasActiveBell,
        justLoggedIn,
        clearJustLoggedIn: () => setJustLoggedIn(false),
        switchInvestor,
        registerInvestor,
        signInInvestor,
        findInvestorByPhone,
        resetPasswordByPhone,
        performDailyCheckIn,
        depositCash,
        withdrawCash,
        investVipPlan,
        investDirect,
        adminGrantProductAndBonus,
        adminAdjustBalance,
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
