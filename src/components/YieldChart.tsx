import { useMemo, useState } from 'react';
import { calculateCompoundSchedule, formatCurrency } from '../utils/finance';

interface YieldChartProps {
  principal: number;
  apyPercent: number;
  years: number;
  compact?: boolean;
}

export function YieldChart({ principal, apyPercent, years, compact = false }: YieldChartProps) {
  const schedule = useMemo(
    () => calculateCompoundSchedule(principal, apyPercent, years),
    [principal, apyPercent, years]
  );

  const [hoveredYear, setHoveredYear] = useState<number | null>(null);

  const width = 560;
  const height = compact ? 180 : 220;
  const padLeft = 58;
  const padRight = 18;
  const padTop = 16;
  const padBottom = 30;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const maxVal = Math.max(schedule[schedule.length - 1]?.projectedValue ?? principal, principal * 1.15);
  const minVal = 0;

  const getX = (year: number) =>
    years === 0 ? padLeft : padLeft + (year / years) * plotW;

  const getY = (val: number) =>
    padTop + plotH - ((val - minVal) / (maxVal - minVal || 1)) * plotH;

  const linePath = schedule
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${getX(pt.year).toFixed(1)} ${getY(pt.projectedValue).toFixed(1)}`)
    .join(' ');

  const areaPath = `${linePath} L ${getX(years).toFixed(1)} ${(padTop + plotH).toFixed(1)} L ${getX(0).toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`;

  const principalY = getY(principal);
  const activePoint =
    hoveredYear !== null
      ? schedule.find((s) => s.year === hoveredYear) ?? schedule[schedule.length - 1]
      : schedule[schedule.length - 1];

  const yTicks = [0, 0.5, 1].map((ratio) => minVal + (maxVal - minVal) * ratio);

  return (
    <div className="w-full">
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
        <div>
          <span className="text-xs text-[#5C626B]">
            Year {activePoint.year} Projected Value
          </span>
          <p className="font-mono text-lg font-semibold text-[#14171A] tabular-nums">
            {formatCurrency(activePoint.projectedValue)}
          </p>
        </div>
        <div className="text-right">
          <span className="text-xs text-[#5C626B]">Est. Compound Gain</span>
          <p className="font-mono text-sm font-medium text-[#064E3B] tabular-nums">
            +{formatCurrency(activePoint.accruedYield)}
          </p>
        </div>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={`Compound projection curve over ${years} years`}
        className="w-full h-auto overflow-visible"
        onMouseLeave={() => setHoveredYear(null)}
      >
        <defs>
          <linearGradient id="bfg-yield-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#064E3B" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#064E3B" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {/* Horizontal gridlines */}
        {yTicks.map((tick, i) => {
          const y = getY(tick);
          return (
            <g key={i}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke="#E5E2DC"
                strokeWidth="1"
              />
              <text
                x={padLeft - 8}
                y={y + 3}
                textAnchor="end"
                className="fill-[#5C626B] text-[10px] font-mono tabular-nums"
              >
                {tick >= 1000000
                  ? `${(tick / 1000000).toFixed(1)}M`
                  : tick >= 1000
                  ? `${Math.round(tick / 1000)}k`
                  : `${Math.round(tick)}`}
              </text>
            </g>
          );
        })}

        {/* Principal baseline */}
        <line
          x1={padLeft}
          y1={principalY}
          x2={width - padRight}
          y2={principalY}
          stroke="#B45309"
          strokeWidth="1"
          strokeDasharray="4 4"
          opacity="0.7"
        />

        {/* Area + growth line */}
        <path d={areaPath} fill="url(#bfg-yield-fill)" />
        <path
          d={linePath}
          fill="none"
          stroke="#064E3B"
          strokeWidth="2.25"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Interactive nodes & X labels */}
        {schedule.map((pt) => {
          const cx = getX(pt.year);
          const cy = getY(pt.projectedValue);
          const isSelected = activePoint.year === pt.year;
          const showXLabel = years <= 5 || pt.year === 0 || pt.year === years || pt.year % 2 === 0;

          return (
            <g key={pt.year}>
              {showXLabel && (
                <text
                  x={cx}
                  y={height - 8}
                  textAnchor="middle"
                  className="fill-[#5C626B] text-[10px] font-mono tabular-nums"
                >
                  Y{pt.year}
                </text>
              )}

              <circle
                cx={cx}
                cy={cy}
                r={isSelected ? 4.5 : 2.5}
                fill={isSelected ? '#064E3B' : '#FAF9F6'}
                stroke="#064E3B"
                strokeWidth="1.75"
              />

              {/* Generous invisible hit target for scrubbing */}
              <rect
                x={cx - plotW / ((years + 1) * 2)}
                y={padTop}
                width={plotW / (years + 1)}
                height={plotH}
                fill="transparent"
                className="cursor-pointer"
                onMouseEnter={() => setHoveredYear(pt.year)}
                onClick={() => setHoveredYear(pt.year)}
              />
            </g>
          );
        })}
      </svg>

      <div className="mt-2 flex items-center gap-5 text-[11px] text-[#5C626B]">
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block w-3 h-[2px] bg-[#064E3B]" aria-hidden="true" />
          Compounded Value
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block w-3 h-[1px] border-t border-dashed border-[#B45309]" aria-hidden="true" />
          Initial Principal ({formatCurrency(principal, 0)})
        </span>
      </div>
    </div>
  );
}
