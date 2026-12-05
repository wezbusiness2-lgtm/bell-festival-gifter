export type RiskTier = 'Conservative' | 'Balanced' | 'Growth';

export type AppView =
  | 'my-page'
  | 'vip-plan'
  | 'my-team'
  | 'my-account'
  | 'login'
  | 'register';

export interface AssetAllocationSlice {
  label: string;
  percentage: number;
}

export interface InvestmentFund {
  id: string;
  ticker: string;
  name: string;
  riskTier: RiskTier;
  targetApy: number;
  minInvestment: number;
  recommendedHorizonYears: number;
  distributionCadence: string;
  summary: string;
  strategyNotes: string;
  imageUrl?: string;
  svgMotif: 'treasury' | 'clean' | 'dividend' | 'bullion' | 'civic' | 'innovation';
  assetMix: AssetAllocationSlice[];
}

export interface VipPlan {
  id: string;
  tierLabel: string;
  name: string;
  price: number;
  dailyYieldPercent: number;
  dailyEarnings: number;
  durationDays: number;
  totalReturn: number;
  description: string;
}

export interface InvestorProfile {
  id: string;
  authUid?: string;
  name: string;
  username: string;
  phoneNumber: string;
  email?: string;
  boundPhoneNumber?: string;
  boundName?: string;
  withdrawalPassword?: string;
  accountBoundAt?: string;
  referralCode?: string; // Code used when this user registered
  myReferralCode: string; // Code this user shares to invite their team
  password?: string;
  location: string;
  role?: 'admin' | 'investor';
  cashBalance: number;
  todayEarnings: number;
  lastEarningsUgandaDate?: string;
  lastCheckInDate?: string;
  isBanned?: boolean;
  bannedAt?: string;
  withdrawFrozen?: boolean;
  withdrawFrozenAt?: string;
  createdAt?: string;
}

export interface PortfolioHolding {
  id: string;
  ownerId: string;
  fundId: string;
  fundName: string;
  ticker: string;
  riskTier: RiskTier;
  principalAmount: number;
  currentValue: number;
  targetApy: number;
  dailyEarnings?: number;
  durationDays?: number;
  daysCredited?: number;
  lastCreditedUgandaDate?: string;
  originType: 'direct' | 'vip_plan';
  acquiredAt: string;
}

export type TransactionType =
  | 'deposit'
  | 'withdraw'
  | 'invest'
  | 'daily_income'
  | 'referral_bonus'
  | 'check_in'
  | 'admin_bonus'
  | 'admin_adjustment';

export type TransactionStatus = 'pending' | 'approved' | 'rejected';

export interface LedgerTransaction {
  id: string;
  ownerId: string;
  type: TransactionType;
  title: string;
  fundName?: string;
  amount: number;
  signedDelta: number;
  referenceCode?: string;
  status?: TransactionStatus;
  senderPhone?: string;
  depositChannel?: string;
  transactionId?: string;
  taxAmount?: number;
  netAmount?: number;
  reviewedAt?: string;
  createdAt: string;
}
