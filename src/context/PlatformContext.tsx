import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  collection,
  deleteField,
  doc,
  limit,
  onSnapshot,
  query,
  runTransaction,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { CURATED_FUNDS } from '../data/funds';
import { VIP_PLANS } from '../data/vipPlans';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  sanitizeFirestoreDoc,
} from '../firebase';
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
  MAX_DAILY_WITHDRAWALS,
  WITHDRAW_TAX_RATE,
} from '../utils/finance';

export const DEFAULT_PLATFORM_REFERRAL_CODE = 'BELL-AKERA';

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
  referralCode: string;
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

export type PesaJetProvider = 'mtn' | 'airtel';

export interface PesaJetConfigStatus {
  configured: boolean;
  webhookConfigured: boolean;
  loaded: boolean;
}

export interface PesaJetCollectionInitResult {
  transactionId: string;
  firestoreTxId: string;
  status: string;
  amount: number;
  provider: PesaJetProvider;
  phoneNumber: string;
  reference: string;
}

export interface PesaJetStatusResult {
  transactionId: string;
  status: string;
  amount: number;
  provider: PesaJetProvider;
  reference: string;
  failureReason: string | null;
  settled: boolean;
}

export interface PesaJetPayoutResult {
  transactionId: string;
  status: string;
  amount: number;
  provider: PesaJetProvider;
  phoneNumber: string;
}

interface PlatformContextValue {
  funds: InvestmentFund[];
  vipPlans: VipPlan[];
  investors: InvestorProfile[];
  holdings: PortfolioHolding[];
  transactions: LedgerTransaction[];
  activeInvestor: InvestorProfile;
  isAuthenticated: boolean;
  isCloudReady: boolean;
  authReady: boolean;
  firebaseUser: User | null;
  isFirebaseSignedIn: boolean;
  isFirebaseAdminVerified: boolean;
  signInWithGoogle: () => Promise<ActionResult<{ uid: string; email: string | null }>>;
  signOutFirebase: () => Promise<void>;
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
  findInvestorByReferralCode: (code: string) => InvestorProfile | undefined;
  resetPasswordByPhone: (
    phoneNumber: string,
    newPassword: string,
    verifyPassword: string
  ) => ActionResult<InvestorProfile>;
  canCheckInToday: boolean;
  dailyCheckInAmount: number;
  hasActiveBell: boolean;
  planPurchasableBalance: number;
  unspentRegistrationBonus: number;
  isWithdrawalAccountBound: boolean;
  todayWithdrawCount: number;
  maxDailyWithdrawals: number;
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
    txId: string;
    referenceCode: string;
    requestedAmount: number;
    taxAmount: number;
    netAmount: number;
  }>;
  autoWithdrawCash: (
    amount: number,
    withdrawalPassword: string,
    provider?: PesaJetProvider
  ) => Promise<
    ActionResult<{
      requestedAmount: number;
      taxAmount: number;
      netAmount: number;
      mode: 'auto' | 'pending';
      transactionId?: string;
      provider?: PesaJetProvider;
      phoneNumber?: string;
    }>
  >;
  investVipPlan: (planId: string) => ActionResult<PortfolioHolding>;
  investDirect: (fundId: string, amount: number) => ActionResult<PortfolioHolding>;
  adminGrantProductAndBonus: (input: AdminGrantInput) => ActionResult;
  adminAdjustBalance: (input: AdminAdjustInput) => ActionResult;
  adminApproveTransaction: (txId: string) => ActionResult;
  adminRejectTransaction: (txId: string) => ActionResult;
  adminToggleBanInvestor: (investorId: string) => ActionResult<boolean>;
  adminToggleFreezeWithdraw: (investorId: string) => ActionResult<boolean>;
  adminDeleteInvestor: (investorId: string) => ActionResult;
  adminDeleteAllAccounts: (options?: { resetAdminPassword?: boolean }) => Promise<ActionResult>;
  resetDemoPlatform: () => Promise<void>;
  pesajetConfig: PesaJetConfigStatus;
  hasAdminPayoutToken: boolean;
  authorizeAdminPayoutSession: (password: string) => Promise<ActionResult>;
  initiatePesaJetDeposit: (
    amount: number,
    phoneNumber: string,
    provider?: PesaJetProvider
  ) => Promise<ActionResult<PesaJetCollectionInitResult>>;
  checkPesaJetDepositStatus: (transactionId: string) => Promise<ActionResult<PesaJetStatusResult>>;
  adminSendPesaJetPayout: (
    txId: string,
    provider?: PesaJetProvider
  ) => Promise<ActionResult<PesaJetPayoutResult>>;
}

const DAILY_CHECK_IN_REWARD = 300;
const REFERRAL_TIER_RATES = [0.2, 0.02, 0.01] as const;

const INVESTOR_OPT_STRING_KEYS = [
  'authUid',
  'email',
  'boundPhoneNumber',
  'boundName',
  'withdrawalPassword',
  'accountBoundAt',
  'password',
  'referralCode',
  'lastEarningsUgandaDate',
  'lastCheckInDate',
  'bannedAt',
  'withdrawFrozenAt',
] as const;

const TX_OPT_STRING_KEYS = [
  'fundName',
  'referenceCode',
  'senderPhone',
  'depositChannel',
  'transactionId',
  'reviewedAt',
] as const;

const HOLDING_OPT_STRING_KEYS = ['lastCreditedUgandaDate'] as const;

function makeUniqueSuffix(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function getTodayDateKey(): string {
  return getUgandaDateKey();
}

interface DailyIncomeSettlementResult {
  nextState: PlatformPersistedState;
  changedInvestors: InvestorProfile[];
  changedHoldings: PortfolioHolding[];
  createdTransactions: LedgerTransaction[];
}

function settleUgandaDailyIncome(
  prev: PlatformPersistedState,
  nowDate = new Date()
): DailyIncomeSettlementResult {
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
    return {
      nextState: prev,
      changedInvestors: [],
      changedHoldings: [],
      createdTransactions: [],
    };
  }

  const existingTxIds = new Set(prev.transactions.map((t) => t.id));
  const cashCredits = new Map<string, number>();
  const todayCredits = new Map<string, number>();
  const newTransactions: LedgerTransaction[] = [];
  const changedHoldings: PortfolioHolding[] = [];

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
        title: `Daily Income (00:00 EAT) · ${h.fundName} · Day ${dayNumber}/${durationDays}`.slice(
          0,
          200
        ),
        fundName: h.fundName,
        amount: dailyPay,
        signedDelta: dailyPay,
        referenceCode: `${payoutDateKey} 00:00 EAT`,
        createdAt: `${payoutDateKey}T00:00:00+03:00`,
      });
    }

    if (totalAddedForHolding === 0) {
      return h;
    }

    const updatedHolding: PortfolioHolding = {
      ...h,
      daysCredited: daysCredited + daysToCredit,
      lastCreditedUgandaDate: addDaysToUgandaDateKey(lastKey, daysToCredit),
      currentValue: Math.round((h.currentValue + totalAddedForHolding) * 100) / 100,
    };
    changedHoldings.push(updatedHolding);
    return updatedHolding;
  });

  const changedInvestors: InvestorProfile[] = [];
  const updatedInvestors = prev.investors.map((inv) => {
    const addCash = cashCredits.get(inv.id) ?? 0;
    const addToday = todayCredits.get(inv.id) ?? 0;
    const baseToday = inv.lastEarningsUgandaDate === todayUgandaKey ? inv.todayEarnings : 0;

    if (addCash === 0 && addToday === 0 && inv.todayEarnings === baseToday) {
      return inv;
    }

    const updatedInv: InvestorProfile = {
      ...inv,
      cashBalance: Math.round((inv.cashBalance + addCash) * 100) / 100,
      todayEarnings: Math.round((baseToday + addToday) * 100) / 100,
      lastEarningsUgandaDate: todayUgandaKey,
    };
    changedInvestors.push(updatedInv);
    return updatedInv;
  });

  newTransactions.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  return {
    nextState: {
      ...prev,
      investors: updatedInvestors,
      holdings: updatedHoldings,
      transactions: [...newTransactions, ...prev.transactions],
    },
    changedInvestors,
    changedHoldings,
    createdTransactions: newTransactions,
  };
}

function getUnspentRegistrationBonus(
  transactions: LedgerTransaction[],
  investorId: string,
  currentCashBalance: number
): number {
  const ordered = transactions
    .filter(
      (tx) =>
        tx.ownerId === investorId &&
        tx.status !== 'rejected' &&
        !(tx.type === 'deposit' && tx.status === 'pending')
    )
    .slice()
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

  let runningBalance = 0;
  let regRemaining = 0;

  for (const tx of ordered) {
    runningBalance = Math.max(0, runningBalance + tx.signedDelta);
    if (tx.title.startsWith('Registration Bonus')) {
      regRemaining += tx.amount;
    } else {
      regRemaining = Math.min(regRemaining, runningBalance);
    }
  }

  return Math.max(0, Math.min(currentCashBalance, Math.round(regRemaining * 100) / 100));
}

function getPlanPurchasableBalance(
  transactions: LedgerTransaction[],
  investorId: string,
  currentCashBalance: number
): number {
  const unspentReg = getUnspentRegistrationBonus(transactions, investorId, currentCashBalance);
  return Math.max(0, Math.round((currentCashBalance - unspentReg) * 100) / 100);
}

function getCommissionableInvestmentAmount(
  transactions: LedgerTransaction[],
  investorId: string,
  investAmount: number,
  currentCashBalance: number
): number {
  const approvedDepositTotal = transactions
    .filter(
      (tx) =>
        tx.ownerId === investorId &&
        tx.type === 'deposit' &&
        (tx.status ?? 'approved') === 'approved' &&
        !tx.title.startsWith('Registration Bonus')
    )
    .reduce((sum, tx) => sum + tx.amount, 0);

  if (approvedDepositTotal <= 0) {
    return 0;
  }

  const ordered = transactions
    .filter(
      (tx) =>
        tx.ownerId === investorId &&
        tx.status !== 'rejected' &&
        !(tx.type === 'deposit' && tx.status === 'pending')
    )
    .slice()
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

  let runningBalance = 0;
  let regRemaining = 0;

  for (const tx of ordered) {
    if (tx.title.startsWith('Registration Bonus')) {
      regRemaining += tx.amount;
    } else if (tx.type === 'invest') {
      const nonRegAvail = Math.max(0, runningBalance - regRemaining);
      const usedFromReg = Math.max(0, tx.amount - nonRegAvail);
      regRemaining = Math.max(0, regRemaining - usedFromReg);
    }
    runningBalance = Math.max(0, runningBalance + tx.signedDelta);
  }

  const nonRegAvailableNow = Math.max(0, currentCashBalance - regRemaining);
  return Math.max(0, Math.min(investAmount, Math.round(nonRegAvailableNow * 100) / 100));
}

function applyUplineReferralCommissions(
  investors: InvestorProfile[],
  investorId: string,
  investmentAmount: number,
  planLabel: string,
  now: string
): {
  updatedInvestors: InvestorProfile[];
  creditedUplines: InvestorProfile[];
  bonusTransactions: LedgerTransaction[];
} {
  if (investmentAmount <= 0) {
    return { updatedInvestors: investors, creditedUplines: [], bonusTransactions: [] };
  }
  const actor = investors.find((i) => i.id === investorId);
  if (!actor) return { updatedInvestors: investors, creditedUplines: [], bonusTransactions: [] };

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
        id: `tx-comm-${makeUniqueSuffix()}-t${tierIdx + 1}-${upline.id}`,
        ownerId: upline.id,
        type: 'referral_bonus',
        title: `Tier ${tierIdx + 1} (${Math.round(rate * 100)}%) Commission · ${actor.name} (${planLabel})`.slice(
          0,
          200
        ),
        amount: commission,
        signedDelta: commission,
        referenceCode: `TIER${tierIdx + 1}`,
        createdAt: now,
      });
    }
    currentCode = upline.referralCode?.toUpperCase();
  }

  const creditedUplines: InvestorProfile[] = [];
  const updatedInvestors = investors.map((inv) => {
    const add = credits.get(inv.id);
    if (!add) return inv;
    const nextInv = { ...inv, cashBalance: Math.round((inv.cashBalance + add) * 100) / 100 };
    creditedUplines.push(nextInv);
    return nextInv;
  });

  return { updatedInvestors, creditedUplines, bonusTransactions };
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
  'bfg_platform_state_v8',
];
const SESSION_STORAGE_KEY = 'bfg_session_v9';
const ADMIN_ID = 'inv-akera';
const ADMIN_EMAIL = 'akerarogerswezroji@gmail.com';

const createAdminProfile = (): InvestorProfile => ({
  id: ADMIN_ID,
  name: 'Akera Rogers',
  username: 'akera_rogers',
  phoneNumber: '0763369392',
  email: ADMIN_EMAIL,
  myReferralCode: DEFAULT_PLATFORM_REFERRAL_CODE,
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

function clearLegacyPlatformStorage() {
  try {
    for (const key of LEGACY_STORAGE_KEYS) {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage access errors
  }
}

interface StoredSession {
  activeInvestorId: string;
  adminAuthenticated: boolean;
}

function loadStoredSession(): StoredSession {
  clearLegacyPlatformStorage();
  try {
    const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) {
      return { activeInvestorId: '', adminAuthenticated: false };
    }
    const parsed = JSON.parse(raw) as Partial<StoredSession>;
    return {
      activeInvestorId: typeof parsed.activeInvestorId === 'string' ? parsed.activeInvestorId : '',
      adminAuthenticated: Boolean(parsed.adminAuthenticated),
    };
  } catch {
    return { activeInvestorId: '', adminAuthenticated: false };
  }
}

function saveStoredSession(session: StoredSession) {
  try {
    window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

const PlatformContext = createContext<PlatformContextValue | null>(null);

export function PlatformProvider({ children }: { children: React.ReactNode }) {
  const initialSession = useMemo(() => loadStoredSession(), []);

  const [state, setState] = useState<PlatformPersistedState>(() => ({
    activeInvestorId: initialSession.activeInvestorId,
    adminAuthenticated: initialSession.adminAuthenticated,
    investors: [createAdminProfile()],
    holdings: [],
    transactions: [],
  }));

  const stateRef = useRef(state);
  stateRef.current = state;

  const [investorsLoaded, setInvestorsLoaded] = useState(false);
  const [holdingsLoaded, setHoldingsLoaded] = useState(false);
  const [transactionsLoaded, setTransactionsLoaded] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(() => auth.currentUser);
  const [authReady, setAuthReady] = useState(false);
  const [justLoggedIn, setJustLoggedIn] = useState(false);
  const [asyncError, setAsyncError] = useState<Error | null>(null);
  const [adminApiToken, setAdminApiToken] = useState<string | null>(null);
  const [pesajetConfig, setPesajetConfig] = useState<PesaJetConfigStatus>({
    configured: false,
    webhookConfigured: false,
    loaded: false,
  });
  const seededAdminRef = useRef(false);
  const settlingRef = useRef(false);

  if (asyncError) {
    throw asyncError;
  }

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  const isFirebaseSignedIn = Boolean(firebaseUser && firebaseUser.emailVerified);
  const isFirebaseAdminVerified = Boolean(
    firebaseUser &&
      firebaseUser.emailVerified &&
      firebaseUser.email?.toLowerCase() === ADMIN_EMAIL
  );

  const signInWithGoogle = async (): Promise<
    ActionResult<{ uid: string; email: string | null }>
  > => {
    try {
      const credential = await signInWithPopup(auth, googleProvider);
      const user = credential.user;
      if (!user.emailVerified) {
        return {
          ok: false,
          error: 'Please use a verified Google account to sign in.',
        };
      }
      setFirebaseUser(user);
      setAuthReady(true);
      return { ok: true, data: { uid: user.uid, email: user.email } };
    } catch (error) {
      const code =
        typeof error === 'object' && error !== null && 'code' in error
          ? String((error as { code?: unknown }).code)
          : '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return { ok: false, error: 'Google sign-in was cancelled. Please try again.' };
      }
      if (code === 'auth/unauthorized-domain') {
        const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
        return {
          ok: false,
          error: `Domain "${host}" is not yet in Firebase Authentication Authorized Domains. Add it in Firebase Console → Authentication → Settings → Authorized domains.`,
        };
      }
      if (code === 'auth/popup-blocked') {
        return {
          ok: false,
          error: 'Popup was blocked by your browser. Please allow popups and try again.',
        };
      }
      return {
        ok: false,
        error:
          error instanceof Error
            ? error.message
            : 'Could not complete Google sign-in. Please try again.',
      };
    }
  };

  const signOutFirebase = async (): Promise<void> => {
    try {
      await signOut(auth);
    } catch {
      // Ignore sign-out errors
    }
    setAdminApiToken(null);
    setJustLoggedIn(false);
    setState((prev) => ({
      ...prev,
      activeInvestorId: '',
      adminAuthenticated: false,
    }));
  };

  useEffect(() => {
    let active = true;
    fetch('/api/pesajet/config')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { configured?: boolean; webhookConfigured?: boolean } | null) => {
        if (!active) return;
        setPesajetConfig({
          configured: Boolean(data?.configured),
          webhookConfigured: Boolean(data?.webhookConfigured),
          loaded: true,
        });
      })
      .catch(() => {
        if (!active) return;
        setPesajetConfig({ configured: false, webhookConfigured: false, loaded: true });
      });
    return () => {
      active = false;
    };
  }, []);

  const isCloudReady = investorsLoaded && holdingsLoaded && transactionsLoaded;

  const captureAsyncError = (error: unknown, operationType: OperationType, path: string) => {
    try {
      handleFirestoreError(error, operationType, path);
    } catch (wrapped) {
      setAsyncError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
    }
  };

  // Persist local browser session IDs separately from shared Firestore state
  useEffect(() => {
    saveStoredSession({
      activeInvestorId: state.activeInvestorId,
      adminAuthenticated: Boolean(state.adminAuthenticated),
    });
  }, [state.activeInvestorId, state.adminAuthenticated]);

  // Real-time Firestore listeners (strictly gated on verified Firebase Auth)
  useEffect(() => {
    if (!authReady || !firebaseUser || !firebaseUser.emailVerified) {
      setInvestorsLoaded(false);
      setHoldingsLoaded(false);
      setTransactionsLoaded(false);
      return;
    }

    const activeUid = firebaseUser.uid;
    const isAdminEmailUser = firebaseUser.email?.toLowerCase() === ADMIN_EMAIL;

    const unsubInvestors = onSnapshot(
      query(collection(db, 'investors'), limit(2000)),
      (snapshot) => {
        const docs = snapshot.docs.map((d) => d.data() as InvestorProfile);
        const hasAdmin = docs.some((inv) => inv.id === ADMIN_ID || inv.role === 'admin');
        if (!hasAdmin && !seededAdminRef.current && isAdminEmailUser) {
          seededAdminRef.current = true;
          const baseAdmin: InvestorProfile = {
            ...createAdminProfile(),
            authUid: activeUid,
          };
          setDoc(
            doc(db, 'investors', ADMIN_ID),
            sanitizeFirestoreDoc(baseAdmin, INVESTOR_OPT_STRING_KEYS)
          ).catch((err) => captureAsyncError(err, OperationType.CREATE, `investors/${ADMIN_ID}`));
        }
        const normalizedInvestors = hasAdmin ? docs : [createAdminProfile(), ...docs];

        setState((prev) => {
          const validActiveId =
            prev.activeInvestorId &&
            normalizedInvestors.some(
              (inv) =>
                inv.id === prev.activeInvestorId &&
                inv.role !== 'admin' &&
                inv.id !== ADMIN_ID &&
                !inv.isBanned &&
                (!inv.authUid || inv.authUid === activeUid)
            )
              ? prev.activeInvestorId
              : '';

          return {
            ...prev,
            activeInvestorId: validActiveId,
            investors: normalizedInvestors,
          };
        });
        setInvestorsLoaded(true);
      },
      (error) => captureAsyncError(error, OperationType.LIST, 'investors')
    );

    const unsubHoldings = onSnapshot(
      query(collection(db, 'holdings'), limit(2000)),
      (snapshot) => {
        const docs = snapshot.docs.map((d) => d.data() as PortfolioHolding);
        setState((prev) => ({
          ...prev,
          holdings: docs,
        }));
        setHoldingsLoaded(true);
      },
      (error) => captureAsyncError(error, OperationType.LIST, 'holdings')
    );

    const unsubTransactions = onSnapshot(
      query(collection(db, 'transactions'), limit(2000)),
      (snapshot) => {
        const docs = snapshot.docs.map((d) => d.data() as LedgerTransaction);
        setState((prev) => ({
          ...prev,
          transactions: docs,
        }));
        setTransactionsLoaded(true);
      },
      (error) => captureAsyncError(error, OperationType.LIST, 'transactions')
    );

    return () => {
      unsubInvestors();
      unsubHoldings();
      unsubTransactions();
    };
  }, [authReady, firebaseUser?.uid, firebaseUser?.email, firebaseUser?.emailVerified]);

  // Automatic 00:00 Uganda Time (EAT) daily income settlement synced to Firestore
  useEffect(() => {
    if (!isCloudReady || !authReady || !firebaseUser || !firebaseUser.emailVerified) return;

    const currentAuthUid = firebaseUser.uid;
    const isAdminEmailUser = firebaseUser.email?.toLowerCase() === ADMIN_EMAIL;

    const runSettlement = async () => {
      if (settlingRef.current) return;
      const currentSnapshot = stateRef.current;
      const preview = settleUgandaDailyIncome(currentSnapshot);
      if (
        preview.changedInvestors.length === 0 &&
        preview.changedHoldings.length === 0 &&
        preview.createdTransactions.length === 0
      ) {
        return;
      }

      // Scope settlement to authorized owner (or all holdings when signed in as verified Admin)
      const activeOwner = currentSnapshot.investors.find(
        (inv) => inv.id === currentSnapshot.activeInvestorId
      );
      const allowedOwnerId =
        !isAdminEmailUser && activeOwner && activeOwner.authUid === currentAuthUid
          ? activeOwner.id
          : null;

      if (!isAdminEmailUser && !allowedOwnerId) {
        return;
      }

      const targetHoldings = preview.changedHoldings
        .filter((h) => isAdminEmailUser || h.ownerId === allowedOwnerId)
        .slice(0, 20);
      const targetHoldingIds = new Set(targetHoldings.map((h) => h.id));
      const targetTxs = preview.createdTransactions
        .filter((tx) => {
          const matched = /^tx-daily-(.+)-d\d+$/.exec(tx.id);
          return matched ? targetHoldingIds.has(matched[1]) : false;
        })
        .slice(0, 120);
      const affectedOwnerIds = new Set([
        ...targetHoldings.map((h) => h.ownerId),
        ...preview.changedInvestors
          .filter((inv) => isAdminEmailUser || inv.id === allowedOwnerId)
          .map((inv) => inv.id),
      ]);
      const targetInvestorIds = Array.from(affectedOwnerIds).slice(0, 40);

      if (targetHoldings.length === 0 && targetInvestorIds.length === 0) {
        return;
      }

      settlingRef.current = true;
      try {
        await runTransaction(db, async (trx) => {
          const nowDate = new Date();
          const todayUgandaKey = getUgandaDateKey(nowDate);

          const holdingRefs = targetHoldings.map((h) => doc(db, 'holdings', h.id));
          const txRefs = targetTxs.map((tx) => doc(db, 'transactions', tx.id));
          const investorRefs = targetInvestorIds.map((id) => doc(db, 'investors', id));

          const [holdingSnaps, txSnaps, investorSnaps] = await Promise.all([
            Promise.all(holdingRefs.map((ref) => trx.get(ref))),
            Promise.all(txRefs.map((ref) => trx.get(ref))),
            Promise.all(investorRefs.map((ref) => trx.get(ref))),
          ]);

          const existingRemoteTxIds = new Set<string>();
          for (const snap of txSnaps) {
            if (snap.exists()) existingRemoteTxIds.add(snap.id);
          }

          const remoteInvestors = new Map<string, InvestorProfile>();
          for (const snap of investorSnaps) {
            if (snap.exists()) {
              remoteInvestors.set(snap.id, snap.data() as InvestorProfile);
            }
          }

          const cashCredits = new Map<string, number>();
          const todayCredits = new Map<string, number>();
          const holdingUpdates: Array<{
            ref: ReturnType<typeof doc>;
            data: { daysCredited: number; lastCreditedUgandaDate: string; currentValue: number };
          }> = [];
          const txCreates: LedgerTransaction[] = [];

          for (let idx = 0; idx < holdingSnaps.length; idx++) {
            const snap = holdingSnaps[idx];
            if (!snap.exists()) continue;
            const h = snap.data() as PortfolioHolding;
            if (h.originType !== 'vip_plan') continue;
            const owner = remoteInvestors.get(h.ownerId);
            if (!owner || owner.isBanned) continue;

            const durationDays = h.durationDays ?? 90;
            const daysCredited = h.daysCredited ?? 0;
            const remainingDays = Math.max(0, durationDays - daysCredited);
            if (remainingDays === 0) continue;

            const lastKey = h.lastCreditedUgandaDate ?? getUgandaDateKey(new Date(h.acquiredAt));
            const elapsedDays = diffUgandaDateKeys(lastKey, todayUgandaKey);
            const daysToCredit = Math.min(remainingDays, elapsedDays);
            if (daysToCredit <= 0) continue;

            const dailyPay = h.dailyEarnings ?? Math.round(h.principalAmount * 0.25);
            let totalAddedForHolding = 0;
            let newlyCreditedDays = 0;

            for (let step = 1; step <= daysToCredit; step++) {
              const dayNumber = daysCredited + step;
              const payoutDateKey = addDaysToUgandaDateKey(lastKey, step);
              const txId = `tx-daily-${h.id}-d${dayNumber}`;
              if (existingRemoteTxIds.has(txId)) continue;
              if (txCreates.length >= 120) break;

              existingRemoteTxIds.add(txId);
              newlyCreditedDays += 1;
              totalAddedForHolding += dailyPay;
              cashCredits.set(h.ownerId, (cashCredits.get(h.ownerId) ?? 0) + dailyPay);
              if (payoutDateKey === todayUgandaKey) {
                todayCredits.set(h.ownerId, (todayCredits.get(h.ownerId) ?? 0) + dailyPay);
              }

              txCreates.push({
                id: txId,
                ownerId: h.ownerId,
                type: 'daily_income',
                title: `Daily Income (00:00 EAT) · ${h.fundName} · Day ${dayNumber}/${durationDays}`.slice(
                  0,
                  200
                ),
                fundName: h.fundName,
                amount: dailyPay,
                signedDelta: dailyPay,
                referenceCode: `${payoutDateKey} 00:00 EAT`,
                createdAt: `${payoutDateKey}T00:00:00+03:00`,
              });
            }

            if (totalAddedForHolding > 0 && newlyCreditedDays > 0) {
              holdingUpdates.push({
                ref: doc(db, 'holdings', h.id),
                data: {
                  daysCredited: daysCredited + newlyCreditedDays,
                  lastCreditedUgandaDate: addDaysToUgandaDateKey(lastKey, newlyCreditedDays),
                  currentValue: Math.round((h.currentValue + totalAddedForHolding) * 100) / 100,
                },
              });
            }
          }

          const investorUpdates: Array<{
            ref: ReturnType<typeof doc>;
            data: { cashBalance: number; todayEarnings: number; lastEarningsUgandaDate: string };
          }> = [];

          for (const inv of remoteInvestors.values()) {
            const addCash = cashCredits.get(inv.id) ?? 0;
            const addToday = todayCredits.get(inv.id) ?? 0;
            const baseToday = inv.lastEarningsUgandaDate === todayUgandaKey ? inv.todayEarnings : 0;

            if (addCash === 0 && addToday === 0 && inv.todayEarnings === baseToday) {
              continue;
            }

            investorUpdates.push({
              ref: doc(db, 'investors', inv.id),
              data: {
                cashBalance: Math.round((inv.cashBalance + addCash) * 100) / 100,
                todayEarnings: Math.round((baseToday + addToday) * 100) / 100,
                lastEarningsUgandaDate: todayUgandaKey,
              },
            });
          }

          for (const hu of holdingUpdates) {
            trx.update(hu.ref, hu.data);
          }
          for (const tx of txCreates) {
            trx.set(
              doc(db, 'transactions', tx.id),
              sanitizeFirestoreDoc(tx, TX_OPT_STRING_KEYS)
            );
          }
          for (const iu of investorUpdates) {
            trx.update(iu.ref, iu.data);
          }
        });
      } catch (error) {
        captureAsyncError(error, OperationType.WRITE, 'daily_income_settlement');
      } finally {
        settlingRef.current = false;
      }
    };

    void runSettlement();
    const timer = window.setInterval(() => void runSettlement(), 15000);
    const onFocus = () => void runSettlement();
    window.addEventListener('focus', onFocus);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', onFocus);
    };
  }, [
    isCloudReady,
    authReady,
    firebaseUser?.uid,
    firebaseUser?.email,
    firebaseUser?.emailVerified,
    state.activeInvestorId,
    state.holdings.length,
    state.investors.length,
  ]);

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

  const unspentRegistrationBonus = useMemo(
    () =>
      matchedInvestor
        ? getUnspentRegistrationBonus(
            state.transactions,
            matchedInvestor.id,
            matchedInvestor.cashBalance
          )
        : 0,
    [state.transactions, matchedInvestor]
  );

  const planPurchasableBalance = useMemo(
    () =>
      matchedInvestor
        ? Math.max(
            0,
            Math.round((matchedInvestor.cashBalance - unspentRegistrationBonus) * 100) / 100
          )
        : 0,
    [matchedInvestor, unspentRegistrationBonus]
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

  const findInvestorByReferralCode = (code: string): InvestorProfile | undefined => {
    const clean = code.trim().toUpperCase();
    if (clean.length < 3) return undefined;
    return stateRef.current.investors.find(
      (inv) => inv.myReferralCode.toUpperCase() === clean
    );
  };

  const registerInvestor = (input: RegisterInvestorInput): ActionResult<InvestorProfile> => {
    if (!firebaseUser || !firebaseUser.emailVerified) {
      return {
        ok: false,
        error: 'Please click "Continue with Google" first to verify your Firebase Auth session.',
      };
    }

    const current = stateRef.current;
    const username = input.username.trim();
    const phoneNumber = input.phoneNumber.trim();
    const email = input.email?.trim() ?? '';
    const referralCode = input.referralCode.trim().toUpperCase();
    const password = input.password;
    const verifyPassword = input.verifyPassword;

    if (!/^[a-zA-Z0-9_.-]{3,32}$/.test(username)) {
      return {
        ok: false,
        error: 'Username must be 3–32 characters using letters, numbers, dots, or underscores.',
      };
    }

    if (current.investors.some((inv) => inv.username.toLowerCase() === username.toLowerCase())) {
      return { ok: false, error: 'That username is already registered. Please choose another.' };
    }

    const digitsOnly = phoneNumber.replace(/\D/g, '');
    if (digitsOnly.length < 7 || digitsOnly.length > 15) {
      return { ok: false, error: 'Please enter a valid phone number (7 to 15 digits).' };
    }

    const normalizedNewPhone = normalizePhoneDigits(phoneNumber);
    if (
      current.investors.some(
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

    if (!referralCode) {
      return {
        ok: false,
        error: 'Referral code is compulsory. Enter an invitation referral code to register.',
      };
    }

    if (!/^[A-Z0-9_-]{3,24}$/.test(referralCode)) {
      return {
        ok: false,
        error: 'Referral code must be 3–24 uppercase letters, numbers, hyphens, or underscores.',
      };
    }

    if (password.length < 8) {
      return { ok: false, error: 'Password must be at least 8 characters long.' };
    }

    if (password !== verifyPassword) {
      return { ok: false, error: 'Passwords do not match. Please verify your password.' };
    }

    const now = new Date().toISOString();
    const openingBalance = 3000;
    const newId = `inv-${makeUniqueSuffix()}`;
    const cleanAlpha = username.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 8);
    const codeSeed = cleanAlpha || Math.random().toString(36).slice(2, 6).toUpperCase();
    const myReferralCode = `BELL-${codeSeed}`.slice(0, 24);

    const newInvestor: InvestorProfile = {
      id: newId,
      authUid: firebaseUser.uid,
      name: username,
      username,
      phoneNumber,
      ...(email ? { email } : {}),
      referralCode,
      myReferralCode,
      password,
      location: 'Registered Investor',
      role: 'investor',
      cashBalance: openingBalance,
      todayEarnings: 0,
      createdAt: now,
    };

    const welcomeTx: LedgerTransaction = {
      id: `tx-${makeUniqueSuffix()}`,
      ownerId: newId,
      type: 'admin_bonus',
      title: `Registration Bonus (Referred via ${referralCode})`,
      amount: openingBalance,
      signedDelta: openingBalance,
      referenceCode: referralCode,
      createdAt: now,
    };

    setState((prev) => ({
      ...prev,
      activeInvestorId: newId,
      investors: prev.investors.concat(newInvestor),
      transactions: [welcomeTx, ...prev.transactions],
    }));

    const batch = writeBatch(db);
    batch.set(
      doc(db, 'investors', newId),
      sanitizeFirestoreDoc(newInvestor, INVESTOR_OPT_STRING_KEYS)
    );
    batch.set(
      doc(db, 'transactions', welcomeTx.id),
      sanitizeFirestoreDoc(welcomeTx, TX_OPT_STRING_KEYS)
    );
    batch
      .commit()
      .catch((err) => captureAsyncError(err, OperationType.WRITE, `investors/${newId}`));

    return { ok: true, data: newInvestor };
  };

  const findInvestorByPhone = (phoneNumber: string): InvestorProfile | undefined => {
    const cleanDigits = normalizePhoneDigits(phoneNumber);
    if (cleanDigits.length < 7) return undefined;
    return stateRef.current.investors.find(
      (inv) => normalizePhoneDigits(inv.phoneNumber) === cleanDigits
    );
  };

  const signInInvestor = (phoneNumber: string, password: string): ActionResult<InvestorProfile> => {
    if (!firebaseUser || !firebaseUser.emailVerified) {
      return {
        ok: false,
        error: 'Please click "Continue with Google" first to verify your Firebase Auth session.',
      };
    }

    const cleanDigits = normalizePhoneDigits(phoneNumber);
    if (cleanDigits.length < 7) {
      return { ok: false, error: 'Please enter your registered phone number.' };
    }
    const match = stateRef.current.investors.find(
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
    if (match.authUid && match.authUid !== firebaseUser.uid) {
      return {
        ok: false,
        error: `This investor account (@${match.username}) is linked to another Google account. Switch to that Google account to sign in.`,
      };
    }

    const nextMatch = match.authUid ? match : { ...match, authUid: firebaseUser.uid };
    if (!match.authUid) {
      updateDoc(doc(db, 'investors', match.id), { authUid: firebaseUser.uid }).catch((err) =>
        captureAsyncError(err, OperationType.UPDATE, `investors/${match.id}`)
      );
    }

    setState((prev) => ({
      ...prev,
      activeInvestorId: match.id,
      investors: match.authUid
        ? prev.investors
        : prev.investors.map((inv) => (inv.id === match.id ? nextMatch : inv)),
    }));
    setJustLoggedIn(true);
    return { ok: true, data: nextMatch };
  };

  const resetPasswordByPhone = (
    phoneNumber: string,
    newPassword: string,
    verifyPassword: string
  ): ActionResult<InvestorProfile> => {
    if (!firebaseUser || !firebaseUser.emailVerified) {
      return {
        ok: false,
        error: 'Please click "Continue with Google" first to verify your Firebase Auth session.',
      };
    }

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
    if (match.authUid && match.authUid !== firebaseUser.uid) {
      return {
        ok: false,
        error: `This investor account (@${match.username}) is linked to another Google account. Switch to that Google account to reset its password.`,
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
      authUid: match.authUid ?? firebaseUser.uid,
      password: newPassword,
    };

    setState((prev) => ({
      ...prev,
      activeInvestorId: match.id,
      investors: prev.investors.map((inv) => (inv.id === match.id ? updatedInvestor : inv)),
    }));

    const persistReset = async () => {
      if (!match.authUid) {
        await updateDoc(doc(db, 'investors', match.id), { authUid: firebaseUser.uid });
      }
      await updateDoc(doc(db, 'investors', match.id), { password: newPassword });
    };
    persistReset().catch((err) =>
      captureAsyncError(err, OperationType.UPDATE, `investors/${match.id}`)
    );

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
    const boundAt = matchedInvestor.accountBoundAt ?? now;
    const updatedInvestor: InvestorProfile = {
      ...matchedInvestor,
      boundPhoneNumber: cleanPhone,
      boundName: cleanName,
      withdrawalPassword: input.withdrawalPassword,
      accountBoundAt: boundAt,
    };

    setState((prev) => ({
      ...prev,
      investors: prev.investors.map((inv) =>
        inv.id === matchedInvestor.id ? updatedInvestor : inv
      ),
    }));

    updateDoc(doc(db, 'investors', matchedInvestor.id), {
      boundPhoneNumber: cleanPhone,
      boundName: cleanName,
      withdrawalPassword: input.withdrawalPassword,
      accountBoundAt: boundAt,
    }).catch((err) =>
      captureAsyncError(err, OperationType.UPDATE, `investors/${matchedInvestor.id}`)
    );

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

    const duplicateTx = stateRef.current.transactions.some(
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
    const newTx: LedgerTransaction = {
      id: `tx-${makeUniqueSuffix()}`,
      ownerId: matchedInvestor.id,
      type: 'deposit',
      title: `Deposit via ${methodLabel} · From ${cleanPhone}`.slice(0, 200),
      amount: cleanAmount,
      signedDelta: cleanAmount,
      referenceCode: cleanTxId,
      status: 'pending',
      senderPhone: cleanPhone,
      depositChannel: methodLabel,
      transactionId: cleanTxId,
      createdAt: now,
    };

    setState((prev) => ({
      ...prev,
      transactions: [newTx, ...prev.transactions],
    }));

    setDoc(
      doc(db, 'transactions', newTx.id),
      sanitizeFirestoreDoc(newTx, TX_OPT_STRING_KEYS)
    ).catch((err) => captureAsyncError(err, OperationType.CREATE, `transactions/${newTx.id}`));

    return { ok: true };
  };

  const withdrawCash = (
    amount: number,
    destination: string,
    withdrawalPassword: string
  ): ActionResult<{
    txId: string;
    referenceCode: string;
    requestedAmount: number;
    taxAmount: number;
    netAmount: number;
  }> => {
    if (!matchedInvestor) {
      return { ok: false, error: 'Please register or log in before requesting a withdrawal.' };
    }
    if (matchedInvestor.isBanned) {
      return { ok: false, error: 'This account is banned and cannot submit withdrawals.' };
    }
    if (matchedInvestor.withdrawFrozen) {
      return {
        ok: false,
        error: 'Withdrawals are currently frozen on this account by the Administrator.',
      };
    }
    const hasActiveVip = stateRef.current.holdings.some(
      (h) => h.ownerId === matchedInvestor.id && h.originType === 'vip_plan'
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
        error: `Withdrawals are only accepted from 9:00 AM to 8:00 PM Uganda Time (EAT). Current time: ${windowStatus.currentTimeLabel}.`,
      };
    }

    const todayKey = getTodayDateKey();
    const dailyWithdraws = stateRef.current.transactions.filter((tx) => {
      if (tx.ownerId !== matchedInvestor.id || tx.type !== 'withdraw' || tx.status === 'rejected') {
        return false;
      }
      const dt = new Date(tx.createdAt);
      return !Number.isNaN(dt.getTime()) && getUgandaDateKey(dt) === todayKey;
    }).length;

    if (dailyWithdraws >= MAX_DAILY_WITHDRAWALS) {
      return {
        ok: false,
        error: `Daily limit reached: only ${MAX_DAILY_WITHDRAWALS} withdrawals are allowed per day. Please try again tomorrow after 00:00 EAT.`,
      };
    }

    if (!Number.isFinite(amount) || amount < 5000) {
      return { ok: false, error: 'Minimum withdrawal amount is UGX 5,000.' };
    }
    const cleanAmount = Math.round(amount * 100) / 100;
    if (cleanAmount > matchedInvestor.cashBalance) {
      return { ok: false, error: 'Withdrawal exceeds your available account balance.' };
    }

    const taxAmount = Math.round(cleanAmount * WITHDRAW_TAX_RATE);
    const netAmount = Math.round((cleanAmount - taxAmount) * 100) / 100;
    const cleanDest = destination.trim() || matchedInvestor.boundPhoneNumber;
    const now = new Date().toISOString();
    const refCode = `WDR-${Math.floor(1000 + Math.random() * 9000)}`;
    const nextBalance = Math.round((matchedInvestor.cashBalance - cleanAmount) * 100) / 100;

    const newTx: LedgerTransaction = {
      id: `tx-${makeUniqueSuffix()}`,
      ownerId: matchedInvestor.id,
      type: 'withdraw',
      title: `Withdrawal to ${cleanDest} (${matchedInvestor.boundName})`.slice(0, 200),
      amount: cleanAmount,
      signedDelta: -cleanAmount,
      referenceCode: refCode,
      status: 'pending',
      taxAmount,
      netAmount,
      createdAt: now,
    };

    setState((prev) => ({
      ...prev,
      investors: prev.investors.map((inv) =>
        inv.id === matchedInvestor.id ? { ...inv, cashBalance: nextBalance } : inv
      ),
      transactions: [newTx, ...prev.transactions],
    }));

    const batch = writeBatch(db);
    batch.update(doc(db, 'investors', matchedInvestor.id), { cashBalance: nextBalance });
    batch.set(doc(db, 'transactions', newTx.id), sanitizeFirestoreDoc(newTx, TX_OPT_STRING_KEYS));
    batch
      .commit()
      .catch((err) => captureAsyncError(err, OperationType.WRITE, `transactions/${newTx.id}`));

    return {
      ok: true,
      data: {
        txId: newTx.id,
        referenceCode: refCode,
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

    const unspentReg = getUnspentRegistrationBonus(
      stateRef.current.transactions,
      matchedInvestor.id,
      matchedInvestor.cashBalance
    );
    const purchasableBalance = Math.max(
      0,
      Math.round((matchedInvestor.cashBalance - unspentReg) * 100) / 100
    );

    if (plan.price > purchasableBalance) {
      const shortfall = Math.round(plan.price - purchasableBalance);
      return {
        ok: false,
        error:
          unspentReg > 0 && plan.price <= matchedInvestor.cashBalance
            ? `Registration bonus (UGX ${Math.round(unspentReg).toLocaleString(
                'en-US'
              )}) cannot be used as a top-up to purchase ${plan.tierLabel}. Deposit at least UGX ${shortfall.toLocaleString(
                'en-US'
              )} more.`
            : `Insufficient deposit/earned balance for ${plan.tierLabel}. Deposit at least UGX ${shortfall.toLocaleString(
                'en-US'
              )} more.${
                unspentReg > 0
                  ? ` (Registration bonus of UGX ${Math.round(unspentReg).toLocaleString(
                      'en-US'
                    )} cannot be used to purchase plans.)`
                  : ''
              }`,
      };
    }

    const now = new Date().toISOString();
    const todayUgandaKey = getUgandaDateKey();
    const newHolding: PortfolioHolding = {
      id: `hold-${makeUniqueSuffix()}`,
      ownerId: matchedInvestor.id,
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

    const nextBalance = Math.round((matchedInvestor.cashBalance - plan.price) * 100) / 100;
    const nextTodayEarnings =
      matchedInvestor.lastEarningsUgandaDate === todayUgandaKey ? matchedInvestor.todayEarnings : 0;

    const deducted = stateRef.current.investors.map((inv) =>
      inv.id === matchedInvestor.id
        ? {
            ...inv,
            cashBalance: nextBalance,
            todayEarnings: nextTodayEarnings,
            lastEarningsUgandaDate: todayUgandaKey,
          }
        : inv
    );

    const commissionableAmount = getCommissionableInvestmentAmount(
      stateRef.current.transactions,
      matchedInvestor.id,
      plan.price,
      matchedInvestor.cashBalance
    );

    const { updatedInvestors, creditedUplines, bonusTransactions } = applyUplineReferralCommissions(
      deducted,
      matchedInvestor.id,
      commissionableAmount,
      plan.tierLabel,
      now
    );

    const investTx: LedgerTransaction = {
      id: `tx-${makeUniqueSuffix()}`,
      ownerId: matchedInvestor.id,
      type: 'invest',
      title: `Activated ${plan.tierLabel} · ${plan.name}`.slice(0, 200),
      fundName: plan.name,
      amount: plan.price,
      signedDelta: -plan.price,
      referenceCode: plan.tierLabel.replace(/\s+/g, ''),
      createdAt: now,
    };

    setState((prev) => ({
      ...prev,
      investors: updatedInvestors,
      holdings: [newHolding, ...prev.holdings],
      transactions: [investTx, ...bonusTransactions, ...prev.transactions],
    }));

    const batch = writeBatch(db);
    batch.update(doc(db, 'investors', matchedInvestor.id), {
      cashBalance: nextBalance,
      todayEarnings: nextTodayEarnings,
      lastEarningsUgandaDate: todayUgandaKey,
    });
    for (const upline of creditedUplines) {
      batch.update(doc(db, 'investors', upline.id), {
        cashBalance: upline.cashBalance,
      });
    }
    batch.set(
      doc(db, 'holdings', newHolding.id),
      sanitizeFirestoreDoc(newHolding, HOLDING_OPT_STRING_KEYS)
    );
    batch.set(
      doc(db, 'transactions', investTx.id),
      sanitizeFirestoreDoc(investTx, TX_OPT_STRING_KEYS)
    );
    for (const btx of bonusTransactions) {
      batch.set(doc(db, 'transactions', btx.id), sanitizeFirestoreDoc(btx, TX_OPT_STRING_KEYS));
    }
    batch
      .commit()
      .catch((err) => captureAsyncError(err, OperationType.WRITE, `holdings/${newHolding.id}`));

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
    const purchasableBalance = getPlanPurchasableBalance(
      stateRef.current.transactions,
      matchedInvestor.id,
      matchedInvestor.cashBalance
    );
    if (cleanAmount > purchasableBalance) {
      return {
        ok: false,
        error:
          'Insufficient deposit/earned balance. Registration bonus cannot be used as a top-up to purchase plans.',
      };
    }

    const now = new Date().toISOString();
    const newHolding: PortfolioHolding = {
      id: `hold-${makeUniqueSuffix()}`,
      ownerId: matchedInvestor.id,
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

    const nextBalance = Math.round((matchedInvestor.cashBalance - cleanAmount) * 100) / 100;
    const deducted = stateRef.current.investors.map((inv) =>
      inv.id === matchedInvestor.id ? { ...inv, cashBalance: nextBalance } : inv
    );

    const commissionableAmount = getCommissionableInvestmentAmount(
      stateRef.current.transactions,
      matchedInvestor.id,
      cleanAmount,
      matchedInvestor.cashBalance
    );

    const { updatedInvestors, creditedUplines, bonusTransactions } = applyUplineReferralCommissions(
      deducted,
      matchedInvestor.id,
      commissionableAmount,
      fund.ticker,
      now
    );

    const investTx: LedgerTransaction = {
      id: `tx-${makeUniqueSuffix()}`,
      ownerId: matchedInvestor.id,
      type: 'invest',
      title: 'Direct Fund Allocation',
      fundName: fund.name,
      amount: cleanAmount,
      signedDelta: -cleanAmount,
      referenceCode: fund.ticker,
      createdAt: now,
    };

    setState((prev) => ({
      ...prev,
      investors: updatedInvestors,
      holdings: [newHolding, ...prev.holdings],
      transactions: [investTx, ...bonusTransactions, ...prev.transactions],
    }));

    const batch = writeBatch(db);
    batch.update(doc(db, 'investors', matchedInvestor.id), { cashBalance: nextBalance });
    for (const upline of creditedUplines) {
      batch.update(doc(db, 'investors', upline.id), { cashBalance: upline.cashBalance });
    }
    batch.set(
      doc(db, 'holdings', newHolding.id),
      sanitizeFirestoreDoc(newHolding, HOLDING_OPT_STRING_KEYS)
    );
    batch.set(
      doc(db, 'transactions', investTx.id),
      sanitizeFirestoreDoc(investTx, TX_OPT_STRING_KEYS)
    );
    for (const btx of bonusTransactions) {
      batch.set(doc(db, 'transactions', btx.id), sanitizeFirestoreDoc(btx, TX_OPT_STRING_KEYS));
    }
    batch
      .commit()
      .catch((err) => captureAsyncError(err, OperationType.WRITE, `holdings/${newHolding.id}`));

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
    const nextBalance =
      Math.round((matchedInvestor.cashBalance + DAILY_CHECK_IN_REWARD) * 100) / 100;
    const nextTodayEarnings =
      Math.round(
        ((matchedInvestor.lastEarningsUgandaDate === currentDayKey
          ? matchedInvestor.todayEarnings
          : 0) +
          DAILY_CHECK_IN_REWARD) *
          100
      ) / 100;

    const checkInTx: LedgerTransaction = {
      id: `tx-checkin-${makeUniqueSuffix()}`,
      ownerId: matchedInvestor.id,
      type: 'check_in',
      title: 'Daily Check-In Bonus',
      amount: DAILY_CHECK_IN_REWARD,
      signedDelta: DAILY_CHECK_IN_REWARD,
      referenceCode: currentDayKey,
      createdAt: now,
    };

    setState((prev) => ({
      ...prev,
      investors: prev.investors.map((inv) =>
        inv.id === matchedInvestor.id
          ? {
              ...inv,
              cashBalance: nextBalance,
              todayEarnings: nextTodayEarnings,
              lastEarningsUgandaDate: currentDayKey,
              lastCheckInDate: currentDayKey,
            }
          : inv
      ),
      transactions: [checkInTx, ...prev.transactions],
    }));

    const batch = writeBatch(db);
    batch.update(doc(db, 'investors', matchedInvestor.id), {
      cashBalance: nextBalance,
      todayEarnings: nextTodayEarnings,
      lastEarningsUgandaDate: currentDayKey,
      lastCheckInDate: currentDayKey,
    });
    batch.set(
      doc(db, 'transactions', checkInTx.id),
      sanitizeFirestoreDoc(checkInTx, TX_OPT_STRING_KEYS)
    );
    batch
      .commit()
      .catch((err) => captureAsyncError(err, OperationType.WRITE, `transactions/${checkInTx.id}`));

    return { ok: true, data: DAILY_CHECK_IN_REWARD };
  };

  const adminProfile = useMemo(
    () => state.investors.find((inv) => inv.role === 'admin' || inv.id === ADMIN_ID),
    [state.investors]
  );
  const isAdmin = Boolean(state.adminAuthenticated && adminProfile && isFirebaseAdminVerified);
  const adminHasPassword = Boolean(adminProfile?.password);

  const acquireAdminApiToken = async (password: string): Promise<ActionResult<string>> => {
    try {
      const response = await fetch('/api/admin/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const data = (await response.json()) as { ok?: boolean; token?: string; error?: string };
      if (!response.ok || !data.ok || !data.token) {
        return { ok: false, error: data.error ?? 'Failed to authorize Admin API session.' };
      }
      setAdminApiToken(data.token);
      return { ok: true, data: data.token };
    } catch {
      return { ok: false, error: 'Could not reach server to authorize Admin payout session.' };
    }
  };

  const authorizeAdminPayoutSession = async (password: string): Promise<ActionResult> => {
    if (!isAdmin) {
      return { ok: false, error: 'Admin privileges are required.' };
    }
    const res = await acquireAdminApiToken(password);
    return res.ok ? { ok: true } : { ok: false, error: res.error };
  };

  const setupAdminAccess = (
    adminEmail: string,
    password: string,
    verifyPassword: string
  ): ActionResult<InvestorProfile> => {
    if (!isFirebaseAdminVerified || !firebaseUser) {
      return {
        ok: false,
        error: `Please sign in with Google (${ADMIN_EMAIL}) first before claiming Admin access.`,
      };
    }
    const currentAdmin =
      stateRef.current.investors.find((inv) => inv.role === 'admin' || inv.id === ADMIN_ID) ??
      createAdminProfile();

    if (currentAdmin.password) {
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
      ...currentAdmin,
      authUid: firebaseUser.uid,
      password,
    };

    setState((prev) => {
      const exists = prev.investors.some((inv) => inv.id === updatedAdmin.id);
      return {
        ...prev,
        adminAuthenticated: true,
        investors: exists
          ? prev.investors.map((inv) => (inv.id === updatedAdmin.id ? updatedAdmin : inv))
          : [updatedAdmin, ...prev.investors],
      };
    });

    setDoc(
      doc(db, 'investors', ADMIN_ID),
      sanitizeFirestoreDoc(updatedAdmin, INVESTOR_OPT_STRING_KEYS),
      { merge: true }
    )
      .then(() => acquireAdminApiToken(password))
      .catch((err) => captureAsyncError(err, OperationType.UPDATE, `investors/${ADMIN_ID}`));

    return { ok: true, data: updatedAdmin };
  };

  const unlockAdminAccess = (password: string): ActionResult<InvestorProfile> => {
    if (!isFirebaseAdminVerified || !firebaseUser) {
      return {
        ok: false,
        error: `Please sign in with Google (${ADMIN_EMAIL}) first to unlock the Admin dashboard.`,
      };
    }
    if (!adminProfile || !adminProfile.password) {
      return { ok: false, error: 'Set up your Admin password first.' };
    }
    if (adminProfile.password !== password) {
      return { ok: false, error: 'Incorrect Admin password.' };
    }
    if (adminProfile.authUid !== firebaseUser.uid) {
      updateDoc(doc(db, 'investors', ADMIN_ID), { authUid: firebaseUser.uid }).catch((err) =>
        captureAsyncError(err, OperationType.UPDATE, `investors/${ADMIN_ID}`)
      );
    }
    setState((prev) => ({ ...prev, adminAuthenticated: true }));
    void acquireAdminApiToken(password);
    return { ok: true, data: adminProfile };
  };

  const resetAdminAccess = (
    adminEmail: string,
    adminPhone: string,
    newPassword: string,
    verifyPassword: string
  ): ActionResult<InvestorProfile> => {
    if (!isFirebaseAdminVerified || !firebaseUser) {
      return {
        ok: false,
        error: `Please sign in with Google (${ADMIN_EMAIL}) first to reset your Admin password.`,
      };
    }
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
      authUid: firebaseUser.uid,
      password: newPassword,
    };

    setState((prev) => ({
      ...prev,
      adminAuthenticated: true,
      investors: prev.investors.map((inv) => (inv.id === updatedAdmin.id ? updatedAdmin : inv)),
    }));

    updateDoc(doc(db, 'investors', ADMIN_ID), {
      password: newPassword,
      authUid: firebaseUser.uid,
    })
      .then(() => acquireAdminApiToken(newPassword))
      .catch((err) => captureAsyncError(err, OperationType.UPDATE, `investors/${ADMIN_ID}`));

    return { ok: true, data: updatedAdmin };
  };

  const signOutAdmin = () => {
    setAdminApiToken(null);
    setState((prev) => ({ ...prev, adminAuthenticated: false }));
  };

  const adminGrantProductAndBonus = (input: AdminGrantInput): ActionResult => {
    if (!isAdmin) {
      return { ok: false, error: 'Admin privileges are required for this action.' };
    }
    const target = stateRef.current.investors.find((inv) => inv.id === input.investorId);
    if (!target) {
      return { ok: false, error: 'Selected investor account was not found.' };
    }

    const plan = input.planId ? VIP_PLANS.find((p) => p.id === input.planId) : undefined;
    if (input.planId && !plan) {
      return { ok: false, error: 'Selected VIP plan product was not found.' };
    }

    const rawBonus = input.bonusAmount ?? 0;
    const cleanBonus =
      Number.isFinite(rawBonus) && rawBonus > 0 ? Math.round(rawBonus * 100) / 100 : 0;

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
        id: `hold-admin-${makeUniqueSuffix()}`,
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
        id: `tx-admin-prod-${makeUniqueSuffix()}`,
        ownerId: target.id,
        type: 'admin_bonus',
        title: (cleanNote
          ? `Free ${plan.tierLabel} · ${cleanNote}`
          : `Free Product Grant (${plan.tierLabel} · ${plan.name})`
        ).slice(0, 200),
        fundName: plan.name,
        amount: plan.price,
        signedDelta: 0,
        referenceCode: `GFT-${plan.tierLabel.replace(/\s+/g, '')}`,
        createdAt: now,
      });
    }

    if (cleanBonus > 0) {
      newTxs.push({
        id: `tx-admin-bonus-${makeUniqueSuffix()}`,
        ownerId: target.id,
        type: 'admin_bonus',
        title: (cleanNote ? `Admin Bonus · ${cleanNote}` : 'Admin Bonus Credit').slice(0, 200),
        amount: cleanBonus,
        signedDelta: cleanBonus,
        referenceCode: `BON-${Math.floor(1000 + Math.random() * 9000)}`,
        createdAt: now,
      });
    }

    const nextBalance = Math.round((target.cashBalance + cleanBonus) * 100) / 100;
    const nextToday =
      target.lastEarningsUgandaDate === todayUgandaKey ? target.todayEarnings : 0;

    setState((prev) => ({
      ...prev,
      investors: prev.investors.map((inv) =>
        inv.id === target.id
          ? {
              ...inv,
              cashBalance: nextBalance,
              todayEarnings: nextToday,
              lastEarningsUgandaDate: todayUgandaKey,
            }
          : inv
      ),
      holdings: [...newHoldings, ...prev.holdings],
      transactions: [...newTxs, ...prev.transactions],
    }));

    const batch = writeBatch(db);
    batch.update(doc(db, 'investors', target.id), {
      cashBalance: nextBalance,
      todayEarnings: nextToday,
      lastEarningsUgandaDate: todayUgandaKey,
    });
    for (const h of newHoldings) {
      batch.set(doc(db, 'holdings', h.id), sanitizeFirestoreDoc(h, HOLDING_OPT_STRING_KEYS));
    }
    for (const tx of newTxs) {
      batch.set(doc(db, 'transactions', tx.id), sanitizeFirestoreDoc(tx, TX_OPT_STRING_KEYS));
    }
    batch
      .commit()
      .catch((err) => captureAsyncError(err, OperationType.WRITE, `investors/${target.id}`));

    return { ok: true };
  };

  const adminAdjustBalance = (input: AdminAdjustInput): ActionResult => {
    if (!isAdmin) {
      return { ok: false, error: 'Admin privileges are required for this action.' };
    }
    const target = stateRef.current.investors.find((inv) => inv.id === input.investorId);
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
    const reasonText =
      input.reason?.trim() || `${input.mode === 'credit' ? 'Credit' : 'Debit'} ${fieldLabel}`;
    const now = new Date().toISOString();
    const todayKey = getUgandaDateKey();

    const adjTx: LedgerTransaction = {
      id: `tx-adj-${makeUniqueSuffix()}`,
      ownerId: target.id,
      type: 'admin_adjustment',
      title: `Admin Adjustment (${fieldLabel}): ${reasonText}`.slice(0, 200),
      amount: cleanAmount,
      signedDelta,
      referenceCode: `ADJ-${Math.floor(1000 + Math.random() * 9000)}`,
      createdAt: now,
    };

    setState((prev) => ({
      ...prev,
      investors: prev.investors.map((inv) =>
        inv.id === target.id
          ? {
              ...inv,
              [input.field]: nextValue,
              ...(input.field === 'todayEarnings' ? { lastEarningsUgandaDate: todayKey } : {}),
            }
          : inv
      ),
      transactions: [adjTx, ...prev.transactions],
    }));

    const batch = writeBatch(db);
    batch.update(doc(db, 'investors', target.id), {
      [input.field]: nextValue,
      ...(input.field === 'todayEarnings' ? { lastEarningsUgandaDate: todayKey } : {}),
    });
    batch.set(doc(db, 'transactions', adjTx.id), sanitizeFirestoreDoc(adjTx, TX_OPT_STRING_KEYS));
    batch
      .commit()
      .catch((err) => captureAsyncError(err, OperationType.WRITE, `investors/${target.id}`));

    return { ok: true };
  };

  const adminApproveTransaction = (txId: string): ActionResult => {
    if (!isAdmin) {
      return { ok: false, error: 'Admin privileges are required for this action.' };
    }
    const targetTx = stateRef.current.transactions.find((t) => t.id === txId);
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
    const owner = stateRef.current.investors.find((inv) => inv.id === targetTx.ownerId);
    const nextBalance =
      targetTx.type === 'deposit' && owner
        ? Math.round((owner.cashBalance + targetTx.amount) * 100) / 100
        : undefined;

    setState((prev) => ({
      ...prev,
      investors:
        targetTx.type === 'deposit' && nextBalance !== undefined
          ? prev.investors.map((inv) =>
              inv.id === targetTx.ownerId ? { ...inv, cashBalance: nextBalance } : inv
            )
          : prev.investors,
      transactions: prev.transactions.map((t) =>
        t.id === txId ? { ...t, status: 'approved', reviewedAt: now } : t
      ),
    }));

    const batch = writeBatch(db);
    if (targetTx.type === 'deposit' && owner && nextBalance !== undefined) {
      batch.update(doc(db, 'investors', owner.id), { cashBalance: nextBalance });
    }
    batch.update(doc(db, 'transactions', txId), { status: 'approved', reviewedAt: now });
    batch
      .commit()
      .catch((err) => captureAsyncError(err, OperationType.UPDATE, `transactions/${txId}`));

    return { ok: true };
  };

  const adminRejectTransaction = (txId: string): ActionResult => {
    if (!isAdmin) {
      return { ok: false, error: 'Admin privileges are required for this action.' };
    }
    const targetTx = stateRef.current.transactions.find((t) => t.id === txId);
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
    const owner = stateRef.current.investors.find((inv) => inv.id === targetTx.ownerId);
    const nextBalance =
      targetTx.type === 'withdraw' && owner
        ? Math.round((owner.cashBalance + targetTx.amount) * 100) / 100
        : undefined;

    setState((prev) => ({
      ...prev,
      investors:
        targetTx.type === 'withdraw' && nextBalance !== undefined
          ? prev.investors.map((inv) =>
              inv.id === targetTx.ownerId ? { ...inv, cashBalance: nextBalance } : inv
            )
          : prev.investors,
      transactions: prev.transactions.map((t) =>
        t.id === txId ? { ...t, status: 'rejected', reviewedAt: now } : t
      ),
    }));

    const batch = writeBatch(db);
    if (targetTx.type === 'withdraw' && owner && nextBalance !== undefined) {
      batch.update(doc(db, 'investors', owner.id), { cashBalance: nextBalance });
    }
    batch.update(doc(db, 'transactions', txId), { status: 'rejected', reviewedAt: now });
    batch
      .commit()
      .catch((err) => captureAsyncError(err, OperationType.UPDATE, `transactions/${txId}`));

    return { ok: true };
  };

  const adminToggleBanInvestor = (investorId: string): ActionResult<boolean> => {
    if (!isAdmin) {
      return { ok: false, error: 'Admin privileges are required for this action.' };
    }
    const target = stateRef.current.investors.find((inv) => inv.id === investorId);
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

    updateDoc(doc(db, 'investors', investorId), {
      isBanned: nextBanned,
      bannedAt: nextBanned ? now : deleteField(),
    }).catch((err) => captureAsyncError(err, OperationType.UPDATE, `investors/${investorId}`));

    return { ok: true, data: nextBanned };
  };

  const adminToggleFreezeWithdraw = (investorId: string): ActionResult<boolean> => {
    if (!isAdmin) {
      return { ok: false, error: 'Admin privileges are required for this action.' };
    }
    const target = stateRef.current.investors.find((inv) => inv.id === investorId);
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

    updateDoc(doc(db, 'investors', investorId), {
      withdrawFrozen: nextFrozen,
      withdrawFrozenAt: nextFrozen ? now : deleteField(),
    }).catch((err) => captureAsyncError(err, OperationType.UPDATE, `investors/${investorId}`));

    return { ok: true, data: nextFrozen };
  };

  const adminDeleteInvestor = (investorId: string): ActionResult => {
    if (!isAdmin) {
      return { ok: false, error: 'Admin privileges are required for this action.' };
    }
    const target = stateRef.current.investors.find((inv) => inv.id === investorId);
    if (!target || target.role === 'admin') {
      return { ok: false, error: 'Selected investor account cannot be deleted.' };
    }

    const holdingsToDelete = stateRef.current.holdings.filter((h) => h.ownerId === investorId);
    const txsToDelete = stateRef.current.transactions.filter((t) => t.ownerId === investorId);

    setState((prev) => ({
      ...prev,
      investors: prev.investors.filter((inv) => inv.id !== investorId),
      holdings: prev.holdings.filter((h) => h.ownerId !== investorId),
      transactions: prev.transactions.filter((t) => t.ownerId !== investorId),
    }));

    const batch = writeBatch(db);
    batch.delete(doc(db, 'investors', investorId));
    for (const h of holdingsToDelete) {
      batch.delete(doc(db, 'holdings', h.id));
    }
    for (const tx of txsToDelete) {
      batch.delete(doc(db, 'transactions', tx.id));
    }
    batch
      .commit()
      .catch((err) => captureAsyncError(err, OperationType.DELETE, `investors/${investorId}`));

    return { ok: true };
  };

  const commitChunkedDeletes = async (refs: ReturnType<typeof doc>[]) => {
    const CHUNK_SIZE = 400;
    for (let i = 0; i < refs.length; i += CHUNK_SIZE) {
      const batch = writeBatch(db);
      for (const ref of refs.slice(i, i + CHUNK_SIZE)) {
        batch.delete(ref);
      }
      await batch.commit();
    }
  };

  const adminDeleteAllAccounts = async (
    options?: { resetAdminPassword?: boolean }
  ): Promise<ActionResult> => {
    if (!isAdmin) {
      return { ok: false, error: 'Admin privileges are required for this action.' };
    }
    const resetAdminPassword = Boolean(options?.resetAdminPassword);
    clearLegacyPlatformStorage();

    const current = stateRef.current;
    const refsToDelete = [
      ...current.investors
        .filter((inv) => inv.id !== ADMIN_ID && inv.role !== 'admin')
        .map((inv) => doc(db, 'investors', inv.id)),
      ...current.holdings.map((h) => doc(db, 'holdings', h.id)),
      ...current.transactions.map((t) => doc(db, 'transactions', t.id)),
    ];

    try {
      await commitChunkedDeletes(refsToDelete);
      if (resetAdminPassword) {
        await updateDoc(doc(db, 'investors', ADMIN_ID), {
          password: deleteField(),
          cashBalance: 0,
          todayEarnings: 0,
        });
      } else {
        await updateDoc(doc(db, 'investors', ADMIN_ID), {
          cashBalance: 0,
          todayEarnings: 0,
        });
      }
    } catch (error) {
      captureAsyncError(error, OperationType.DELETE, 'investors');
      return { ok: false, error: 'Failed to delete all accounts from cloud storage.' };
    }

    const nextAdmin = {
      ...createAdminProfile(),
      ...(resetAdminPassword || !adminProfile?.password ? {} : { password: adminProfile.password }),
    };

    saveStoredSession({
      activeInvestorId: '',
      adminAuthenticated: !resetAdminPassword,
    });

    setState({
      activeInvestorId: '',
      adminAuthenticated: !resetAdminPassword,
      investors: [nextAdmin],
      holdings: [],
      transactions: [],
    });

    return { ok: true };
  };

  const resetDemoPlatform = async () => {
    await adminDeleteAllAccounts({ resetAdminPassword: true });
  };

  const initiatePesaJetDeposit = async (
    amount: number,
    phoneNumber: string,
    provider?: PesaJetProvider
  ): Promise<ActionResult<PesaJetCollectionInitResult>> => {
    if (!matchedInvestor) {
      return { ok: false, error: 'Please register or log in before initiating a deposit.' };
    }
    if (matchedInvestor.isBanned) {
      return { ok: false, error: 'This account is banned and cannot submit deposits.' };
    }
    if (!Number.isFinite(amount) || amount < 10000 || amount > 50000000) {
      return { ok: false, error: 'Enter a deposit between UGX 10,000 and UGX 50,000,000.' };
    }
    const cleanPhone = phoneNumber.trim();
    const digits = cleanPhone.replace(/\D/g, '');
    if (digits.length < 7 || digits.length > 15) {
      return {
        ok: false,
        error: 'Enter a valid Uganda Mobile Money number (7–15 digits).',
      };
    }

    try {
      const response = await fetch('/api/pesajet/collect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          investorId: matchedInvestor.id,
          amount: Math.round(amount),
          phoneNumber: cleanPhone,
          ...(provider ? { provider } : {}),
        }),
      });
      const data = (await response.json()) as {
        ok?: boolean;
        error?: string;
        transactionId?: string;
        firestoreTxId?: string;
        status?: string;
        amount?: number;
        provider?: PesaJetProvider;
        phoneNumber?: string;
        reference?: string;
      };
      if (!response.ok || !data.ok || !data.transactionId || !data.firestoreTxId) {
        return {
          ok: false,
          error: data.error ?? 'Could not initiate Mobile Money prompt.',
        };
      }
      return {
        ok: true,
        data: {
          transactionId: data.transactionId,
          firestoreTxId: data.firestoreTxId,
          status: data.status ?? 'PENDING',
          amount: data.amount ?? Math.round(amount),
          provider: data.provider ?? provider ?? 'mtn',
          phoneNumber: data.phoneNumber ?? cleanPhone,
          reference: data.reference ?? '',
        },
      };
    } catch {
      return {
        ok: false,
        error: 'Could not reach the payment gateway. Please try again or use Manual MoMo Transfer.',
      };
    }
  };

  const checkPesaJetDepositStatus = async (
    transactionId: string
  ): Promise<ActionResult<PesaJetStatusResult>> => {
    try {
      const response = await fetch(
        `/api/pesajet/status?transactionId=${encodeURIComponent(transactionId)}`
      );
      const data = (await response.json()) as {
        ok?: boolean;
        error?: string;
        transactionId?: string;
        status?: string;
        amount?: number;
        provider?: PesaJetProvider;
        reference?: string;
        failureReason?: string | null;
        settled?: boolean;
      };
      if (!response.ok || !data.ok || !data.transactionId) {
        return { ok: false, error: data.error ?? 'Failed to check payment status.' };
      }
      return {
        ok: true,
        data: {
          transactionId: data.transactionId,
          status: data.status ?? 'PENDING',
          amount: data.amount ?? 0,
          provider: data.provider ?? 'mtn',
          reference: data.reference ?? '',
          failureReason: data.failureReason ?? null,
          settled: Boolean(data.settled),
        },
      };
    } catch {
      return { ok: false, error: 'Network error while verifying payment status.' };
    }
  };

  const adminSendPesaJetPayout = async (
    txId: string,
    provider?: PesaJetProvider
  ): Promise<ActionResult<PesaJetPayoutResult>> => {
    if (!isAdmin) {
      return { ok: false, error: 'Admin privileges are required for this action.' };
    }
    if (!adminApiToken) {
      return {
        ok: false,
        error: 'Authorize live payouts with your Admin password first.',
      };
    }

    try {
      const response = await fetch('/api/pesajet/payout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminApiToken}`,
        },
        body: JSON.stringify({
          txId,
          ...(provider ? { provider } : {}),
        }),
      });
      const data = (await response.json()) as {
        ok?: boolean;
        error?: string;
        transactionId?: string;
        status?: string;
        amount?: number;
        provider?: PesaJetProvider;
        phoneNumber?: string;
      };
      if (response.status === 401) {
        setAdminApiToken(null);
      }
      if (!response.ok || !data.ok || !data.transactionId) {
        return {
          ok: false,
          error: data.error ?? 'PesaJet payout failed.',
        };
      }
      return {
        ok: true,
        data: {
          transactionId: data.transactionId,
          status: data.status ?? 'PENDING',
          amount: data.amount ?? 0,
          provider: data.provider ?? provider ?? 'mtn',
          phoneNumber: data.phoneNumber ?? '',
        },
      };
    } catch {
      return {
        ok: false,
        error: 'Network error while sending payout via PesaJet.',
      };
    }
  };

  const todayWithdrawCount = useMemo(() => {
    if (!matchedInvestor) return 0;
    const todayKey = getTodayDateKey();
    return activeTransactions.filter((tx) => {
      if (tx.type !== 'withdraw' || tx.status === 'rejected') return false;
      const dt = new Date(tx.createdAt);
      return !Number.isNaN(dt.getTime()) && getUgandaDateKey(dt) === todayKey;
    }).length;
  }, [activeTransactions, matchedInvestor]);

  const autoWithdrawCash = async (
    amount: number,
    withdrawalPassword: string,
    provider?: PesaJetProvider
  ): Promise<
    ActionResult<{
      requestedAmount: number;
      taxAmount: number;
      netAmount: number;
      mode: 'auto' | 'pending';
      transactionId?: string;
      provider?: PesaJetProvider;
      phoneNumber?: string;
    }>
  > => {
    if (!matchedInvestor) {
      return { ok: false, error: 'Please register or log in before requesting a withdrawal.' };
    }
    if (matchedInvestor.isBanned) {
      return { ok: false, error: 'This account is banned and cannot submit withdrawals.' };
    }
    if (matchedInvestor.withdrawFrozen) {
      return {
        ok: false,
        error: 'Withdrawals are currently frozen on this account by the Administrator.',
      };
    }
    if (!hasActiveBell) {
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
        error: `Withdrawals are only accepted from 9:00 AM to 8:00 PM Uganda Time (EAT). Current time: ${windowStatus.currentTimeLabel}.`,
      };
    }

    const currentDayKey = getTodayDateKey();
    const dailyCount = stateRef.current.transactions.filter((tx) => {
      if (tx.ownerId !== matchedInvestor.id || tx.type !== 'withdraw' || tx.status === 'rejected') {
        return false;
      }
      const dt = new Date(tx.createdAt);
      return !Number.isNaN(dt.getTime()) && getUgandaDateKey(dt) === currentDayKey;
    }).length;

    if (dailyCount >= MAX_DAILY_WITHDRAWALS) {
      return {
        ok: false,
        error: `Daily limit reached: only ${MAX_DAILY_WITHDRAWALS} withdrawals are allowed per day. Please try again tomorrow after 00:00 EAT.`,
      };
    }

    if (!Number.isFinite(amount) || amount < 5000) {
      return { ok: false, error: 'Minimum withdrawal amount is UGX 5,000.' };
    }
    const cleanAmount = Math.round(amount * 100) / 100;
    if (cleanAmount > matchedInvestor.cashBalance) {
      return { ok: false, error: 'Withdrawal exceeds your available account balance.' };
    }

    try {
      const response = await fetch('/api/pesajet/withdraw', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          investorId: matchedInvestor.id,
          amount: cleanAmount,
          withdrawalPassword,
          ...(provider ? { provider } : {}),
        }),
      });
      const data = (await response.json()) as {
        ok?: boolean;
        notConfigured?: boolean;
        error?: string;
        transactionId?: string;
        requestedAmount?: number;
        taxAmount?: number;
        netAmount?: number;
        provider?: PesaJetProvider;
        phoneNumber?: string;
      };

      if (response.status === 503 && data.notConfigured) {
        const fallbackRes = withdrawCash(
          cleanAmount,
          matchedInvestor.boundPhoneNumber,
          withdrawalPassword
        );
        if (!fallbackRes.ok || !fallbackRes.data) {
          return { ok: false, error: fallbackRes.error ?? 'Withdrawal failed.' };
        }
        return {
          ok: true,
          data: {
            ...fallbackRes.data,
            mode: 'pending',
          },
        };
      }

      if (!response.ok || !data.ok) {
        return { ok: false, error: data.error ?? 'Automatic withdrawal failed.' };
      }

      const taxAmount = data.taxAmount ?? Math.round(cleanAmount * WITHDRAW_TAX_RATE);
      const netAmount = data.netAmount ?? Math.round((cleanAmount - taxAmount) * 100) / 100;
      return {
        ok: true,
        data: {
          requestedAmount: data.requestedAmount ?? cleanAmount,
          taxAmount,
          netAmount,
          mode: 'auto',
          transactionId: data.transactionId,
          provider: data.provider,
          phoneNumber: data.phoneNumber,
        },
      };
    } catch {
      return {
        ok: false,
        error: 'Could not reach the automatic payout gateway. Please try again shortly.',
      };
    }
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
        isCloudReady,
        authReady,
        firebaseUser,
        isFirebaseSignedIn,
        isFirebaseAdminVerified,
        signInWithGoogle,
        signOutFirebase,
        activeHoldings,
        tier1Members,
        tier2Members,
        tier3Members,
        teamMembers,
        activeTransactions,
        canCheckInToday,
        dailyCheckInAmount: DAILY_CHECK_IN_REWARD,
        hasActiveBell,
        planPurchasableBalance,
        unspentRegistrationBonus,
        isWithdrawalAccountBound,
        todayWithdrawCount,
        maxDailyWithdrawals: MAX_DAILY_WITHDRAWALS,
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
        findInvestorByReferralCode,
        resetPasswordByPhone,
        bindWithdrawalAccount,
        performDailyCheckIn,
        depositCash,
        withdrawCash,
        autoWithdrawCash,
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
        pesajetConfig,
        hasAdminPayoutToken: Boolean(adminApiToken),
        authorizeAdminPayoutSession,
        initiatePesaJetDeposit,
        checkPesaJetDepositStatus,
        adminSendPesaJetPayout,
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
