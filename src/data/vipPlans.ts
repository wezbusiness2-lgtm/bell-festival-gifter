import { VipPlan } from '../types/investment';

const DAILY_RATE_PERCENT = 25;
const CYCLE_DAYS = 90;

function createVipPlan(
  index: number,
  name: string,
  price: number,
  description: string
): VipPlan {
  const dailyEarnings = Math.round(price * (DAILY_RATE_PERCENT / 100));
  const totalReturn = dailyEarnings * CYCLE_DAYS;
  return {
    id: `vip-${index}-${price}`,
    tierLabel: `VIP ${index}`,
    name,
    price,
    dailyYieldPercent: DAILY_RATE_PERCENT,
    dailyEarnings,
    durationDays: CYCLE_DAYS,
    totalReturn,
    description,
  };
}

export const VIP_PLANS: VipPlan[] = [
  createVipPlan(
    1,
    'Starter Bell',
    10000,
    'Entry festival allocation earning 25% daily across a 90-day cycle.'
  ),
  createVipPlan(
    2,
    'Bronze Chime',
    15000,
    'Accessible daily-yield tier with 25% daily return for 90 days.'
  ),
  createVipPlan(
    3,
    'Silver Reserve',
    25000,
    'Stepped seasonal tier generating 25% daily returns over 90 days.'
  ),
  createVipPlan(
    4,
    'Pearl Endowment',
    40000,
    'Mid-entry festival allocation with scheduled 25% daily posting for 90 days.'
  ),
  createVipPlan(
    5,
    'Emerald Growth',
    70000,
    'Growth-oriented festival tier compounding 25% daily over 90 days.'
  ),
  createVipPlan(
    6,
    'Sapphire Vault',
    100000,
    'Core festival vault tier delivering 25% daily returns for 90 days.'
  ),
  createVipPlan(
    7,
    'Amber Folio',
    180000,
    'Enhanced seasonal portfolio tier earning 25% daily for 90 days.'
  ),
  createVipPlan(
    8,
    'Platinum Bell',
    200000,
    'High-yield seasonal allocation paying 25% daily over 90 days.'
  ),
  createVipPlan(
    9,
    'Sovereign Gold',
    500000,
    'Executive festival allocation yielding 25% daily across 90 days.'
  ),
  createVipPlan(
    10,
    'Imperial Reserve',
    1000000,
    'Million-tier festival vault earning 25% daily for 90 consecutive days.'
  ),
  createVipPlan(
    11,
    'Crown Heritage',
    1500000,
    'Premier institutional-grade tier returning 25% daily for 90 days.'
  ),
  createVipPlan(
    12,
    'Apex Festival Crown',
    2000000,
    'Flagship 2M allocation calculated at 25% daily for a full 90-day cycle.'
  ),
];
