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
