import { useMemo, useState } from 'react';
import { Check, Copy, UserPlus } from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { AppView, InvestorProfile } from '../types/investment';
import { formatCurrency, formatShortDate } from '../utils/finance';

interface MyTeamViewProps {
  onNavigate: (view: AppView) => void;
}

interface TierColumnConfig {
  tierNumber: 1 | 2 | 3;
  title: string;
  subtitle: string;
  ratePercent: number;
  members: InvestorProfile[];
}

export function MyTeamView({ onNavigate }: MyTeamViewProps) {
  const {
    activeInvestor,
    isAuthenticated,
    holdings,
    tier1Members,
    tier2Members,
    tier3Members,
    teamMembers,
    activeTransactions,
  } = usePlatform();
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const inviteUrl = isAuthenticated
    ? `${window.location.origin}/?ref=${activeInvestor.myReferralCode}`
    : '';

  const investedByOwner = useMemo(() => {
    const map = new Map<string, number>();
    for (const h of holdings) {
      map.set(h.ownerId, (map.get(h.ownerId) ?? 0) + h.principalAmount);
    }
    return map;
  }, [holdings]);

  const tierColumns: TierColumnConfig[] = useMemo(
    () => [
      {
        tierNumber: 1,
        title: 'Tier 1',
        subtitle: 'Direct Referrals',
        ratePercent: 20,
        members: tier1Members,
      },
      {
        tierNumber: 2,
        title: 'Tier 2',
        subtitle: 'Level 2 Team',
        ratePercent: 2,
        members: tier2Members,
      },
      {
        tierNumber: 3,
        title: 'Tier 3',
        subtitle: 'Level 3 Network',
        ratePercent: 1,
        members: tier3Members,
      },
    ],
    [tier1Members, tier2Members, tier3Members]
  );

  const totalReferralEarnings = useMemo(
    () =>
      activeTransactions
        .filter((tx) => tx.type === 'referral_bonus')
        .reduce((sum, tx) => sum + tx.amount, 0),
    [activeTransactions]
  );

  const totalTeamInvested = useMemo(
    () =>
      teamMembers.reduce((sum, m) => sum + (investedByOwner.get(m.id) ?? 0), 0),
    [teamMembers, investedByOwner]
  );

  const totalTeamWalletLiquidity = useMemo(
    () => teamMembers.reduce((sum, m) => sum + m.cashBalance, 0),
    [teamMembers]
  );

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(activeInvestor.myReferralCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className="max-w-[1160px] mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6 pb-28 lg:pb-14">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#BFDBFE] pb-5">
        <div>
          <p className="text-xs font-medium text-[#2563EB]">3-Tier Referral Network · 20% · 2% · 1%</p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#1E3A8A] mt-0.5">
            My team
          </h1>
          <p className="mt-1.5 text-sm text-[#475569]">
            Earn 20% on Tier 1 direct invites, 2% on Tier 2 referrals, and 1% on Tier 3 network allocations.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('register')}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#2563EB] text-white text-xs font-semibold hover:bg-[#1D4ED8] transition-colors whitespace-nowrap self-start sm:self-auto cursor-pointer"
        >
          <UserPlus className="w-4 h-4" />
          Register Referral Member
        </button>
      </div>

      {/* Invite Code & Share Strip */}
      {isAuthenticated ? (
        <section className="bg-white border border-[#93C5FD] rounded-2xl p-5 sm:p-6 shadow-xs grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
          <div className="lg:col-span-5">
            <p className="text-xs font-medium text-[#475569]">Your Referral Code</p>
            <div className="mt-2 flex items-center justify-between gap-3 bg-[#EFF6FF] border border-[#BFDBFE] rounded-xl px-4 py-2.5">
              <span className="font-mono text-lg font-bold text-[#0F172A] tracking-wide">
                {activeInvestor.myReferralCode}
              </span>
              <button
                type="button"
                onClick={handleCopyCode}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#2563EB] text-white text-xs font-semibold hover:bg-[#1D4ED8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedCode ? 'Copied' : 'Copy Code'}
              </button>
            </div>
          </div>

          <div className="lg:col-span-7">
            <p className="text-xs font-medium text-[#475569]">Share Invitation Link</p>
            <div className="mt-2 flex items-center justify-between gap-3 bg-[#EFF6FF] border border-[#BFDBFE] rounded-xl px-4 py-3">
              <span className="font-mono text-xs text-[#475569] truncate">
                {inviteUrl}
              </span>
              <button
                type="button"
                onClick={handleCopyLink}
                className="text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8] whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copiedLink ? 'Copied' : 'Copy Link'}
              </button>
            </div>
          </div>
        </section>
      ) : (
        <section className="bg-white border border-[#93C5FD] rounded-2xl p-5 sm:p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-sm font-bold text-[#0F172A]">
              Register or Log In to unlock your personal Referral Code
            </p>
            <p className="text-xs text-[#64748B] mt-0.5">
              Once signed in, your unique referral code and 3-tier team commissions appear here.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('login')}
              className="px-4 py-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-xs font-semibold text-[#0F172A] hover:bg-white cursor-pointer"
            >
              Log In
            </button>
            <button
              type="button"
              onClick={() => onNavigate('register')}
              className="px-4 py-2 rounded-xl bg-[#2563EB] text-white text-xs font-semibold hover:bg-[#1D4ED8] cursor-pointer"
            >
              Register
            </button>
          </div>
        </section>
      )}

      {/* Bold Total Team Summary Banner */}
      <section className="bg-gradient-to-r from-[#1E3A8A] via-[#1D4ED8] to-[#2563EB] border border-[#1E40AF] text-white rounded-2xl p-5 sm:p-6 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#BFDBFE]">
              Combined Network Overview
            </p>
            <h2 className="font-sans text-2xl sm:text-3xl font-extrabold text-white mt-0.5">
              Total Team
            </h2>
            <p className="text-xs font-semibold text-[#DBEAFE] mt-1">
              Tier 1 (20%): <span className="font-bold text-white">{tier1Members.length}</span> ·
              Tier 2 (2%): <span className="font-bold text-white">{tier2Members.length}</span> ·
              Tier 3 (1%): <span className="font-bold text-white">{tier3Members.length}</span>
            </p>
          </div>

          <div className="grid grid-cols-3 gap-4 sm:gap-8 pt-4 md:pt-0 border-t md:border-t-0 border-white/20">
            <div>
              <p className="text-xs font-bold text-[#BFDBFE]">Total Team Members</p>
              <p className="font-mono text-2xl sm:text-3xl font-extrabold text-white tabular-nums mt-1">
                {teamMembers.length}
              </p>
            </div>
            <div>
              <p className="text-xs font-bold text-[#BFDBFE]">Total Team Volume</p>
              <p className="font-mono text-xl sm:text-2xl font-extrabold text-white tabular-nums mt-1">
                {formatCurrency(totalTeamInvested + totalTeamWalletLiquidity)}
              </p>
            </div>
            <div>
              <p className="text-xs font-bold text-[#BFDBFE]">Total Commission</p>
              <p className="font-mono text-xl sm:text-2xl font-extrabold text-[#A7F3D0] tabular-nums mt-1">
                {formatCurrency(totalReferralEarnings)}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Every Tier in Its Own Column: Tier 1 (20%), Tier 2 (2%), Tier 3 (1%) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-sans text-lg font-bold text-[#0F172A]">
            Referral Tiers Breakdown
          </h2>
          <span className="text-xs font-mono font-bold text-[#0F172A]">
            20% · 2% · 1%
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {tierColumns.map((tier) => {
            const tierInvested = tier.members.reduce(
              (sum, m) => sum + (investedByOwner.get(m.id) ?? 0),
              0
            );
            const tierCommission = Math.round(tierInvested * (tier.ratePercent / 100));

            return (
              <div
                key={tier.tierNumber}
                className="bg-white border border-[#93C5FD] rounded-2xl shadow-xs flex flex-col overflow-hidden"
              >
                {/* Column Header */}
                <div className="p-5 border-b border-[#BFDBFE] bg-[#EFF6FF]">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h3 className="font-sans text-lg font-bold text-[#0F172A]">
                        {tier.title}
                      </h3>
                      <p className="text-xs text-[#64748B]">{tier.subtitle}</p>
                    </div>
                    <span className="font-mono text-2xl font-extrabold text-[#2563EB] tabular-nums">
                      {tier.ratePercent}%
                    </span>
                  </div>

                  <dl className="mt-4 pt-3 border-t border-[#E2E8F0] grid grid-cols-3 gap-2 text-xs">
                    <div>
                      <dt className="text-[#64748B]">Members</dt>
                      <dd className="font-mono text-sm font-bold text-[#0F172A] tabular-nums mt-0.5">
                        {tier.members.length}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[#64748B]">Invested</dt>
                      <dd className="font-mono text-sm font-bold text-[#0F172A] tabular-nums mt-0.5">
                        {formatCurrency(tierInvested)}
                      </dd>
                    </div>
                    <div className="text-right">
                      <dt className="text-[#64748B]">Earned ({tier.ratePercent}%)</dt>
                      <dd className="font-mono text-sm font-bold text-[#059669] tabular-nums mt-0.5">
                        {formatCurrency(tierCommission)}
                      </dd>
                    </div>
                  </dl>
                </div>

                {/* Column Member List */}
                <div className="flex-1 divide-y divide-[#E2E8F0]">
                  {tier.members.length === 0 ? (
                    <div className="p-6 text-center space-y-2">
                      <p className="text-xs text-[#64748B]">
                        No Tier {tier.tierNumber} members yet.
                      </p>
                      <p className="text-[11px] text-[#94A3B8]">
                        {tier.tierNumber === 1
                          ? `Share ${activeInvestor.myReferralCode} to earn ${tier.ratePercent}% directly.`
                          : `Tier ${tier.tierNumber} fills automatically as your Tier ${
                              tier.tierNumber - 1
                            } team invites investors.`}
                      </p>
                    </div>
                  ) : (
                    tier.members.map((member) => {
                      const memberInvested = investedByOwner.get(member.id) ?? 0;
                      return (
                        <div
                          key={member.id}
                          className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-[#F8FAFC] transition-colors"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-9 h-9 rounded-full bg-[#EFF6FF] text-[#2563EB] font-bold text-xs flex items-center justify-center shrink-0">
                              {member.name.charAt(0).toUpperCase()}
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-[#0F172A] truncate">
                                {member.name}
                              </p>
                              <p className="text-[11px] text-[#64748B] font-mono truncate">
                                @{member.username} · Joined {formatShortDate(member.createdAt ?? '')}
                              </p>
                            </div>
                          </div>

                          <div className="text-right shrink-0">
                            <p className="font-mono text-xs font-bold text-[#0F172A] tabular-nums">
                              {formatCurrency(memberInvested)}
                            </p>
                            <p className="font-mono text-[11px] font-semibold text-[#059669] tabular-nums">
                              +{formatCurrency(Math.round(memberInvested * (tier.ratePercent / 100)))}
                            </p>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Bold Total Team Footer Row */}
        <div className="bg-[#EFF6FF] border-2 border-[#2563EB] rounded-2xl px-5 py-4 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="font-sans text-base sm:text-lg font-extrabold text-[#1E3A8A] uppercase tracking-tight">
              Total Team
            </span>
            <span className="text-xs font-bold text-[#64748B]">
              All 3 Tiers Combined (20% · 2% · 1%)
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-6">
            <div>
              <span className="text-xs font-bold text-[#64748B] mr-2">Members:</span>
              <span className="font-mono text-base font-extrabold text-[#0F172A] tabular-nums">
                {teamMembers.length}
              </span>
            </div>
            <div>
              <span className="text-xs font-bold text-[#64748B] mr-2">Total Invested:</span>
              <span className="font-mono text-base font-extrabold text-[#0F172A] tabular-nums">
                {formatCurrency(totalTeamInvested)}
              </span>
            </div>
            <div>
              <span className="text-xs font-bold text-[#64748B] mr-2">Total Commission:</span>
              <span className="font-mono text-base font-extrabold text-[#059669] tabular-nums">
                {formatCurrency(totalReferralEarnings)}
              </span>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
