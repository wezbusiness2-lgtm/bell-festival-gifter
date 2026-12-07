export interface CompoundPoint {
  year: number;
  projectedValue: number;
  principalContribution: number;
  accruedYield: number;
}

export function calculateCompoundSchedule(
  principal: number,
  apyPercent: number,
  years: number
): CompoundPoint[] {
  const rate = apyPercent / 100;
  const points: CompoundPoint[] = [];
  for (let y = 0; y <= years; y++) {
    const projectedValue = principal * Math.pow(1 + rate, y);
    points.push({
      year: y,
      projectedValue,
      principalContribution: principal,
      accruedYield: Math.max(0, projectedValue - principal),
    });
  }
  return points;
}

export function formatCurrency(value: number, decimals = 0): string {
  const safeVal = Number.isFinite(value) ? value : 0;
  const absFormatted = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(Math.abs(safeVal));
  return safeVal < 0 ? `-UGX ${absFormatted}` : `UGX ${absFormatted}`;
}

export function formatPercent(value: number): string {
  return `${value.toFixed(2)}%`;
}

export function formatShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export const WITHDRAW_TAX_RATE = 0.15;
const UGANDA_OFFSET_MS = 3 * 60 * 60 * 1000; // East Africa Time (EAT, UTC+3, no DST)

function toUgandaShiftedDate(date: Date): Date {
  return new Date(date.getTime() + UGANDA_OFFSET_MS);
}

export function getUgandaDateKey(date = new Date()): string {
  const shifted = toUgandaShiftedDate(date);
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const d = String(shifted.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function diffUgandaDateKeys(fromKey: string, toKey: string): number {
  const [fy, fm, fd] = fromKey.split('-').map(Number);
  const [ty, tm, td] = toKey.split('-').map(Number);
  if (!fy || !fm || !fd || !ty || !tm || !td) return 0;
  const fromUtc = Date.UTC(fy, fm - 1, fd);
  const toUtc = Date.UTC(ty, tm - 1, td);
  return Math.max(0, Math.round((toUtc - fromUtc) / (1000 * 60 * 60 * 24)));
}

export function addDaysToUgandaDateKey(dateKey: string, days: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!y || !m || !d) return dateKey;
  const utc = new Date(Date.UTC(y, m - 1, d + days));
  const ny = utc.getUTCFullYear();
  const nm = String(utc.getUTCMonth() + 1).padStart(2, '0');
  const nd = String(utc.getUTCDate()).padStart(2, '0');
  return `${ny}-${nm}-${nd}`;
}

export function getUgandaTimeInfo(now = new Date()): {
  dateKey: string;
  timeLabel: string;
  countdownLabel: string;
} {
  const shifted = toUgandaShiftedDate(now);
  const hours = shifted.getUTCHours();
  const minutes = shifted.getUTCMinutes();
  const seconds = shifted.getUTCSeconds();

  const totalSecondsElapsed = hours * 3600 + minutes * 60 + seconds;
  const remainingSeconds = Math.max(0, 24 * 3600 - totalSecondsElapsed);
  const remH = Math.floor(remainingSeconds / 3600);
  const remM = Math.floor((remainingSeconds % 3600) / 60);

  const hh = String(hours).padStart(2, '0');
  const mm = String(minutes).padStart(2, '0');

  return {
    dateKey: getUgandaDateKey(now),
    timeLabel: `${hh}:${mm} EAT`,
    countdownLabel: `${remH}h ${String(remM).padStart(2, '0')}m`,
  };
}

export const MAX_DAILY_WITHDRAWALS = 2;
const TEST_UNLOCK_STORAGE_KEY = 'bfg_test_unlock_override';

export function isTestUnlockEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    return window.localStorage.getItem(TEST_UNLOCK_STORAGE_KEY) !== 'locked';
  } catch {
    return true;
  }
}

export function setTestUnlockEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(TEST_UNLOCK_STORAGE_KEY, enabled ? 'unlocked' : 'locked');
  } catch {
    // Ignore storage quota errors
  }
}

export function getWithdrawalWindowStatus(now = new Date()): {
  isOpen: boolean;
  windowLabel: string;
  currentTimeLabel: string;
} {
  const shifted = toUgandaShiftedDate(now);
  const hours = shifted.getUTCHours();
  const minutes = shifted.getUTCMinutes();
  const period = hours >= 12 ? 'PM' : 'AM';
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;
  const currentTimeLabel = `${hour12}:${String(minutes).padStart(2, '0')} ${period} EAT`;
  const isOpen = isTestUnlockEnabled() || (hours >= 9 && hours < 20);
  return {
    isOpen,
    windowLabel: '9:00 AM – 8:00 PM EAT (Admin Approved)',
    currentTimeLabel,
  };
}

export const PLATFORM_LAUNCH_ISO = '2026-12-07T12:00:00+03:00';
export const PLATFORM_LAUNCH_MS = new Date(PLATFORM_LAUNCH_ISO).getTime();
export const PLATFORM_LAUNCH_LABEL = '7th December 2026 · 12:00 Noon EAT';

export interface LaunchLockStatus {
  isLocked: boolean;
  launchIso: string;
  launchLabel: string;
  shortLabel: string;
  lockMessage: string;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  countdownLabel: string;
}

export function getLaunchLockStatus(now = new Date()): LaunchLockStatus {
  const diffMs = Math.max(0, PLATFORM_LAUNCH_MS - now.getTime());
  const isLocked = isTestUnlockEnabled() ? false : diffMs > 0;
  const totalSeconds = Math.floor(diffMs / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const hh = String(hours).padStart(2, '0');
  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');
  const countdownLabel = days > 0 ? `${days}d ${hh}h ${mm}m ${ss}s` : `${hh}h ${mm}m ${ss}s`;

  return {
    isLocked,
    launchIso: PLATFORM_LAUNCH_ISO,
    launchLabel: PLATFORM_LAUNCH_LABEL,
    shortLabel: 'Dec 7 · 12:00 Noon EAT',
    lockMessage:
      'Official launch is 7th December 2026 at 12:00 Noon EAT. VIP plans, deposits, and withdrawals unlock at 12:00 Noon.',
    days,
    hours,
    minutes,
    seconds,
    countdownLabel,
  };
}
