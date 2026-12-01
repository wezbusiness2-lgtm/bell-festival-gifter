import { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { InvestmentFund, RiskTier } from '../types/investment';
import { formatCurrency } from '../utils/finance';
import { FundVisual } from './FundVisual';
import { YieldChart } from './YieldChart';

interface FundMarketplaceProps {
  selectedFundForModal: InvestmentFund | null;
  onSelectFundForModal: (fund: InvestmentFund | null) => void;
  onNavigateVault: () => void;
}

type SortOption = 'apy-desc' | 'min-asc' | 'horizon-asc';

export function FundMarketplace({
  selectedFundForModal,
  onSelectFundForModal,
  onNavigateVault,
}: FundMarketplaceProps) {
  const { funds, activeInvestor, investDirect } = usePlatform();
  const [riskFilter, setRiskFilter] = useState<'All' | RiskTier>('All');
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('apy-desc');

  // Direct investment modal state
  const [investAmount, setInvestAmount] = useState<number>(500);
  const [investError, setInvestError] = useState<string | null>(null);
  const [investSuccess, setInvestSuccess] = useState<string | null>(null);

  const filteredFunds = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return funds
      .filter((f) => (riskFilter === 'All' ? true : f.riskTier === riskFilter))
      .filter(
        (f) =>
          !q ||
          f.name.toLowerCase().includes(q) ||
          f.ticker.toLowerCase().includes(q) ||
          f.summary.toLowerCase().includes(q)
      )
      .sort((a, b) => {
        if (sortBy === 'apy-desc') return b.targetApy - a.targetApy;
        if (sortBy === 'min-asc') return a.minInvestment - b.minInvestment;
        return a.recommendedHorizonYears - b.recommendedHorizonYears;
      });
  }, [funds, riskFilter, searchTerm, sortBy]);

  const handleOpenFund = (fund: InvestmentFund) => {
    setInvestAmount(Math.max(fund.minInvestment, 25000));
    setInvestError(null);
    setInvestSuccess(null);
    onSelectFundForModal(fund);
  };

  const handleDirectInvest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFundForModal) return;
    setInvestError(null);
    setInvestSuccess(null);

    const res = investDirect(selectedFundForModal.id, investAmount);
    if (!res.ok) {
      setInvestError(res.error ?? 'Allocation could not be completed.');
      return;
    }
    setInvestSuccess(
      `Allocated ${formatCurrency(investAmount)} into ${selectedFundForModal.name} for ${activeInvestor.name}.`
    );
  };

  return (
    <div className="max-w-[1200px] mx-auto px-6 py-10 space-y-8 pb-20">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E5E2DC] pb-6">
        <div>
          <p className="text-xs font-medium text-[#5C626B]">Curated Investment Catalog</p>
          <h1 className="font-display text-4xl font-semibold text-[#14171A] mt-1">
            Festival Funds Marketplace
          </h1>
          <p className="mt-2 text-sm text-[#5C626B] max-w-2xl">
            Evaluate target yields, asset compositions, and minimum entry thresholds. Allocate
            directly into your investment vault across conservative, balanced, and growth tiers.
          </p>
        </div>
        <div className="text-left md:text-right shrink-0">
          <span className="text-xs text-[#5C626B]">Available Vault Cash ({activeInvestor.name})</span>
          <p className="font-mono text-xl font-semibold text-[#14171A] tabular-nums">
            {formatCurrency(activeInvestor.cashBalance)}
          </p>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="inline-flex items-center gap-1 p-1 bg-[#F3F1EC] border border-[#E5E2DC] rounded-lg self-start">
          {(['All', 'Conservative', 'Balanced', 'Growth'] as const).map((tier) => {
            const active = riskFilter === tier;
            return (
              <button
                key={tier}
                type="button"
                onClick={() => setRiskFilter(tier)}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-white text-[#14171A] shadow-xs'
                    : 'text-[#5C626B] hover:text-[#14171A]'
                }`}
              >
                {tier === 'All' ? 'All Tiers' : tier}
              </button>
            );
          })}
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-[#5C626B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search fund or ticker..."
              aria-label="Search funds"
              className="w-full sm:w-64 pl-9 pr-3 py-2 text-sm bg-white border border-[#E5E2DC] rounded-md text-[#14171A] placeholder:text-[#5C626B]/70 focus:outline-none focus:ring-2 focus:ring-[#064E3B]"
            />
          </div>

          <select
            aria-label="Sort funds"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            className="px-3.5 py-2 text-sm bg-white border border-[#E5E2DC] rounded-md text-[#14171A] focus:outline-none focus:ring-2 focus:ring-[#064E3B]"
          >
            <option value="apy-desc">Sort: Highest Target APY</option>
            <option value="min-asc">Sort: Lowest Minimum</option>
            <option value="horizon-asc">Sort: Shortest Horizon</option>
          </select>
        </div>
      </div>

      {/* Fund Grid or Empty State */}
      {filteredFunds.length === 0 ? (
        <div className="bg-white border border-[#E5E2DC] rounded-xl p-12 text-center">
          <p className="font-display text-2xl font-semibold text-[#14171A]">
            No matching funds found
          </p>
          <p className="mt-2 text-sm text-[#5C626B]">
            Try clearing your search term or switching back to all risk tiers.
          </p>
          <button
            type="button"
            onClick={() => {
              setRiskFilter('All');
              setSearchTerm('');
            }}
            className="mt-5 px-4 py-2 rounded-md bg-[#064E3B] text-white text-xs font-semibold hover:bg-[#043B2C] transition-colors cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredFunds.map((fund) => (
            <article
              key={fund.id}
              className="group bg-white border border-[#E5E2DC] rounded-xl overflow-hidden flex flex-col"
            >
              <FundVisual fund={fund} className="aspect-[4/3] w-full" />

              <div className="p-6 flex flex-col flex-1 justify-between">
                <div>
                  <div className="flex items-center gap-2 text-xs text-[#5C626B]">
                    <span className="font-mono text-[#14171A]">{fund.ticker}</span>
                    <span aria-hidden="true">·</span>
                    <span>{fund.riskTier}</span>
                    <span aria-hidden="true">·</span>
                    <span>{fund.distributionCadence}</span>
                  </div>

                  <h2 className="font-display text-2xl font-semibold text-[#14171A] mt-2">
                    {fund.name}
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-[#5C626B]">
                    {fund.summary}
                  </p>

                  {/* Compact composition line */}
                  <div className="mt-4 space-y-1.5">
                    {fund.assetMix.map((slice) => (
                      <div key={slice.label} className="flex items-center justify-between text-xs">
                        <span className="text-[#5C626B] truncate pr-2">{slice.label}</span>
                        <span className="font-mono text-[#14171A] tabular-nums">
                          {slice.percentage}%
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-6 pt-4 border-t border-[#E5E2DC]">
                  <div className="flex items-baseline justify-between mb-4">
                    <div>
                      <span className="text-xs text-[#5C626B]">Target APY</span>
                      <p className="font-mono text-xl font-semibold text-[#064E3B] tabular-nums">
                        {fund.targetApy.toFixed(2)}%
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="text-xs text-[#5C626B]">Min. Entry</span>
                      <p className="font-mono text-sm font-medium text-[#14171A] tabular-nums">
                        UGX {fund.minInvestment.toLocaleString()}
                      </p>
                    </div>
                  </div>

                  <div>
                    <button
                      type="button"
                      onClick={() => handleOpenFund(fund)}
                      className="w-full px-4 py-2 rounded-md bg-[#064E3B] text-white text-xs font-semibold hover:bg-[#043B2C] transition-colors whitespace-nowrap cursor-pointer"
                    >
                      Inspect &amp; Invest
                    </button>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Fund Prospectus & Direct Allocation Modal */}
      {selectedFundForModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="fund-modal-title"
          className="fixed inset-0 z-50 bg-[#14171A]/50 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto"
        >
          <div className="bg-[#FAF9F6] border border-[#E5E2DC] rounded-xl max-w-3xl w-full p-6 sm:p-8 my-8 shadow-lg">
            <div className="flex items-start justify-between gap-4 border-b border-[#E5E2DC] pb-4">
              <div>
                <p className="text-xs font-mono text-[#5C626B]">
                  {selectedFundForModal.ticker} · {selectedFundForModal.riskTier} ·{' '}
                  {selectedFundForModal.distributionCadence}
                </p>
                <h2
                  id="fund-modal-title"
                  className="font-display text-3xl font-semibold text-[#14171A] mt-1"
                >
                  {selectedFundForModal.name}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onSelectFundForModal(null)}
                aria-label="Close prospectus"
                className="w-10 h-10 rounded-md border border-[#E5E2DC] bg-white flex items-center justify-center text-[#14171A] hover:bg-[#F3F1EC] cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-6 grid grid-cols-1 md:grid-cols-12 gap-6">
              <div className="md:col-span-7 space-y-5">
                <p className="text-sm leading-relaxed text-[#5C626B]">
                  {selectedFundForModal.strategyNotes}
                </p>

                <div className="bg-white border border-[#E5E2DC] rounded-lg p-4">
                  <p className="text-xs font-medium text-[#14171A] mb-3">
                    Asset Mix Breakdown
                  </p>
                  <div className="space-y-3">
                    {selectedFundForModal.assetMix.map((slice) => (
                      <div key={slice.label}>
                        <div className="flex justify-between text-xs mb-1">
                          <span className="text-[#5C626B]">{slice.label}</span>
                          <span className="font-mono font-medium text-[#14171A] tabular-nums">
                            {slice.percentage}%
                          </span>
                        </div>
                        <div className="h-1.5 w-full bg-[#F3F1EC] rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[#064E3B]"
                            style={{ width: `${slice.percentage}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-white border border-[#E5E2DC] rounded-lg p-4">
                  <YieldChart
                    principal={investAmount || selectedFundForModal.minInvestment}
                    apyPercent={selectedFundForModal.targetApy}
                    years={selectedFundForModal.recommendedHorizonYears}
                    compact
                  />
                </div>
              </div>

              <div className="md:col-span-5">
                <form
                  onSubmit={handleDirectInvest}
                  className="bg-white border border-[#E5E2DC] rounded-lg p-5 space-y-4"
                >
                  <div>
                    <p className="text-xs text-[#5C626B]">Direct Portfolio Allocation</p>
                    <p className="font-mono text-2xl font-semibold text-[#064E3B] tabular-nums mt-0.5">
                      {selectedFundForModal.targetApy.toFixed(2)}% Target APY
                    </p>
                  </div>

                  <div className="pt-3 border-t border-[#E5E2DC]">
                    <div className="flex justify-between text-xs mb-1.5">
                      <label htmlFor="direct-invest-amount" className="font-medium text-[#14171A]">
                        Allocation Amount (UGX)
                      </label>
                      <span className="font-mono text-[#5C626B] tabular-nums">
                        Min UGX {selectedFundForModal.minInvestment.toLocaleString()}
                      </span>
                    </div>
                    <input
                      id="direct-invest-amount"
                      type="number"
                      min={selectedFundForModal.minInvestment}
                      step={1000}
                      value={investAmount}
                      onChange={(e) => setInvestAmount(Number(e.target.value))}
                      className="w-full px-3.5 py-2 font-mono text-sm bg-[#FAF9F6] border border-[#E5E2DC] rounded-md text-[#14171A] focus:outline-none focus:ring-2 focus:ring-[#064E3B]"
                    />
                    <p className="mt-1.5 text-xs text-[#5C626B] font-mono tabular-nums">
                      Vault Cash: {formatCurrency(activeInvestor.cashBalance)}
                    </p>
                  </div>

                  {investError && (
                    <p role="alert" className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-md p-2.5">
                      {investError}
                    </p>
                  )}

                  {investSuccess && (
                    <div className="text-xs text-[#064E3B] bg-[#ECFDF5] border border-[#A7F3D0] rounded-md p-3 space-y-2">
                      <p>{investSuccess}</p>
                      <button
                        type="button"
                        onClick={() => {
                          onSelectFundForModal(null);
                          onNavigateVault();
                        }}
                        className="font-semibold underline underline-offset-2 cursor-pointer"
                      >
                        Open Portfolio Vault
                      </button>
                    </div>
                  )}

                  <button
                    type="submit"
                    className="w-full px-4 py-2.5 rounded-md bg-[#064E3B] text-white text-xs font-semibold hover:bg-[#043B2C] transition-colors cursor-pointer"
                  >
                    Allocate to My Vault
                  </button>
                </form>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
