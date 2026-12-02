import { InvestmentFund } from '../types/investment';

export const HERO_IMAGE_URL = '/src/assets/images/hero_festival_wealth_1796128544922.jpg';
export const VIP_PLAN_IMAGE_URL = '/src/assets/images/bell_christmas_vip_1796201535549.jpg';
export const CHRISTMAS_WISHES_IMAGE_URL = '/src/assets/images/bell_christmas_wishes_1796202981868.jpg';

export const CURATED_FUNDS: InvestmentFund[] = [
  {
    id: 'sovereign-winter-treasury',
    ticker: 'BFGT',
    name: 'Sovereign Winter Treasury',
    riskTier: 'Conservative',
    targetApy: 5.2,
    minInvestment: 10000,
    recommendedHorizonYears: 2,
    distributionCadence: 'Monthly Accrual',
    summary:
      'Short-duration sovereign treasury bills and AAA municipal liquidity notes structured for capital preservation and predictable seasonal yield.',
    strategyNotes:
      'Maintains a weighted average maturity under 14 months, shielding principal from rate volatility while capturing sovereign coupon income.',
    imageUrl: '/src/assets/images/fund_treasury_vault_1796128544961.jpg',
    svgMotif: 'treasury',
    assetMix: [
      { label: 'US & Sovereign T-Bills', percentage: 68 },
      { label: 'AAA Municipal Notes', percentage: 22 },
      { label: 'Overnight Repo Liquidity', percentage: 10 },
    ],
  },
  {
    id: 'winter-dividend-aristocrats',
    ticker: 'BFGD',
    name: 'Winter Dividend Aristocrats',
    riskTier: 'Balanced',
    targetApy: 7.4,
    minInvestment: 15000,
    recommendedHorizonYears: 5,
    distributionCadence: 'Quarterly Reinvested',
    summary:
      'Cash-generative global consumer staples, healthcare leaders, and regulated utilities with 25+ years of uninterrupted dividend growth.',
    strategyNotes:
      'Balances resilient dividend payouts with moderate equity appreciation; all distributions automatically compound back into your fund shares.',
    imageUrl: '/src/assets/images/fund_winter_dividend_1796128546992.jpg',
    svgMotif: 'dividend',
    assetMix: [
      { label: 'Dividend Growth Equities', percentage: 62 },
      { label: 'Investment-Grade Credit', percentage: 26 },
      { label: 'Treasury Cash Buffer', percentage: 12 },
    ],
  },
  {
    id: 'nordic-clean-horizon',
    ticker: 'BFGE',
    name: 'Nordic Clean Horizon',
    riskTier: 'Growth',
    targetApy: 9.6,
    minInvestment: 25000,
    recommendedHorizonYears: 7,
    distributionCadence: 'Semi-Annual Compounding',
    summary:
      'Targeted infrastructure equity and project debt across offshore wind corridors, grid-scale battery storage, and solar microgrids.',
    strategyNotes:
      'Built for multi-year milestone allocations and family endowments, pairing contracted power-purchase revenues with clean-tech growth.',
    imageUrl: '/src/assets/images/fund_clean_horizon_1796128545710.jpg',
    svgMotif: 'clean',
    assetMix: [
      { label: 'Renewable Generation Equity', percentage: 54 },
      { label: 'Grid & Storage Infrastructure', percentage: 31 },
      { label: 'Green Project Bonds', percentage: 15 },
    ],
  },
  {
    id: 'heritage-bullion-reserve',
    ticker: 'BFGR',
    name: 'Heritage Bullion Reserve',
    riskTier: 'Conservative',
    targetApy: 6.1,
    minInvestment: 25000,
    recommendedHorizonYears: 4,
    distributionCadence: 'Quarterly Indexation',
    summary:
      'Physically allocated precious metals paired with inflation-indexed sovereign bonds to protect long-term purchasing power.',
    strategyNotes:
      'Combines vaulted bullion stability with TIPS real-yield coupons so long-horizon allocations keep pace with inflation across market cycles.',
    imageUrl: '/src/assets/images/fund_heritage_reserve_1796128547222.jpg',
    svgMotif: 'bullion',
    assetMix: [
      { label: 'Inflation-Indexed Treasuries', percentage: 50 },
      { label: 'Allocated Gold Bullion', percentage: 35 },
      { label: 'Industrial Metals & Cash', percentage: 15 },
    ],
  },
  {
    id: 'civic-endowment-municipal',
    ticker: 'BFGC',
    name: 'Civic Endowment Municipal',
    riskTier: 'Conservative',
    targetApy: 4.85,
    minInvestment: 10000,
    recommendedHorizonYears: 3,
    distributionCadence: 'Monthly Accrual',
    summary:
      'Accessible entry fund backing public transit, cultural halls, and regional university endowments with low minimum investment thresholds.',
    strategyNotes:
      'Designed specifically for accessible seasonal investing starting at UGX 10,000, backing tangible civic infrastructure with steady coupon flow.',
    svgMotif: 'civic',
    assetMix: [
      { label: 'General Obligation Munis', percentage: 64 },
      { label: 'University & Cultural Revenue', percentage: 26 },
      { label: 'Money Market Reserve', percentage: 10 },
    ],
  },
  {
    id: 'global-innovation-festival',
    ticker: 'BFGI',
    name: 'Global Innovation Festival',
    riskTier: 'Growth',
    targetApy: 11.2,
    minInvestment: 40000,
    recommendedHorizonYears: 8,
    distributionCadence: 'Annual Rebalance',
    summary:
      'High-conviction portfolio of semiconductor leaders, clinical biotechnology, and enterprise cloud infrastructure built for decade-long horizons.',
    strategyNotes:
      'Captures structural secular compounding for long-term recipients comfortable with higher interim market variability.',
    svgMotif: 'innovation',
    assetMix: [
      { label: 'Semiconductors & Compute', percentage: 44 },
      { label: 'Applied Life Sciences', percentage: 30 },
      { label: 'Global Quality Growth', percentage: 26 },
    ],
  },
];
