import { useState } from 'react';
import { InvestmentFund } from '../types/investment';

interface FundVisualProps {
  fund: InvestmentFund;
  className?: string;
}

export function FundVisual({ fund, className = 'aspect-[4/3] w-full' }: FundVisualProps) {
  const [imgFailed, setImgFailed] = useState(false);

  if (fund.imageUrl && !imgFailed) {
    return (
      <div className={`relative overflow-hidden bg-[#EFF6FF] ${className}`}>
        <img
          src={fund.imageUrl}
          alt={`${fund.name} editorial fund photography`}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
        />
      </div>
    );
  }

  // Intentional architectural SVG & typographic fallback / design for slots 5 & 6
  const isCivic = fund.svgMotif === 'civic';
  const bgTone = isCivic ? 'bg-[#DBEAFE]' : 'bg-[#1E3A8A]';
  const strokeColor = isCivic ? '#2563EB' : '#93C5FD';
  const textColor = isCivic ? 'text-[#0F172A]' : 'text-[#EFF6FF]';
  const subTextColor = isCivic ? 'text-[#475569]' : 'text-[#BFDBFE]';

  return (
    <div
      className={`relative overflow-hidden ${bgTone} ${className} flex flex-col justify-between p-6 select-none`}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 400 300"
        className="absolute inset-0 w-full h-full opacity-25 pointer-events-none"
      >
        {isCivic ? (
          <>
            <line x1="0" y1="240" x2="400" y2="240" stroke={strokeColor} strokeWidth="1" />
            <rect x="52" y="110" width="56" height="130" fill="none" stroke={strokeColor} strokeWidth="1.2" />
            <rect x="134" y="75" width="70" height="165" fill="none" stroke={strokeColor} strokeWidth="1.2" />
            <rect x="230" y="130" width="118" height="110" fill="none" stroke={strokeColor} strokeWidth="1.2" />
            <path d="M134 75 L169 44 L204 75" fill="none" stroke={strokeColor} strokeWidth="1.2" />
            <circle cx="289" cy="86" r="24" fill="none" stroke={strokeColor} strokeWidth="1" />
          </>
        ) : (
          <>
            <circle cx="200" cy="150" r="108" fill="none" stroke={strokeColor} strokeWidth="1" />
            <circle cx="200" cy="150" r="72" fill="none" stroke={strokeColor} strokeWidth="1" />
            <circle cx="200" cy="150" r="36" fill="none" stroke={strokeColor} strokeWidth="1" />
            <line x1="40" y1="150" x2="360" y2="150" stroke={strokeColor} strokeWidth="0.8" />
            <line x1="200" y1="20" x2="200" y2="280" stroke={strokeColor} strokeWidth="0.8" />
          </>
        )}
      </svg>

      <div className="relative z-10 flex items-center justify-between text-xs font-mono tracking-wide">
        <span className={subTextColor}>{fund.ticker}</span>
        <span className={subTextColor}>{fund.riskTier}</span>
      </div>

      <div className="relative z-10">
        <p className={`font-display text-2xl font-semibold leading-tight ${textColor}`}>
          {fund.name}
        </p>
        <p className={`mt-1 text-xs font-mono tabular-nums ${subTextColor}`}>
          {fund.targetApy.toFixed(2)}% Target APY
        </p>
      </div>
    </div>
  );
}
