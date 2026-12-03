import { Home, Layers, User, Users } from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { AppView } from '../types/investment';

interface AppShellNavProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
}

const PRIMARY_TABS: { id: AppView; label: string }[] = [
  { id: 'my-page', label: 'My page' },
  { id: 'vip-plan', label: 'Vip plan' },
  { id: 'my-team', label: 'My team' },
  { id: 'my-account', label: 'My account' },
];

export function AppShellNav({ activeView, onNavigate }: AppShellNavProps) {
  const { activeInvestor, isAuthenticated } = usePlatform();

  const initial = isAuthenticated
    ? (activeInvestor.name || activeInvestor.username || 'B')
        .trim()
        .charAt(0)
        .toUpperCase()
    : 'B';

  const handleSelect = (view: AppView) => {
    onNavigate(view);
  };

  const isTabActive = (id: AppView) => {
    if (id === 'my-account') {
      return (
        activeView === 'my-account' ||
        activeView === 'login' ||
        activeView === 'register'
      );
    }
    return activeView === id;
  };

  if (!isAuthenticated) {
    return (
      <header className="sticky top-0 z-40 bg-[#F3F6FB]/95 backdrop-blur-md border-b border-[#E2E8F0]">
        <div className="max-w-[1160px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="inline-flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-xl bg-[#064E3B] text-white flex items-center justify-center shrink-0">
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className="w-4 h-4"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
                <path d="M13.73 21a2 2 0 0 1-3.46 0" />
              </svg>
            </span>
            <span className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-[#0F172A] whitespace-nowrap">
              Bell Festival Gifter
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleSelect('register')}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                activeView !== 'login'
                  ? 'bg-[#064E3B] text-white'
                  : 'bg-white border border-[#E2E8F0] text-[#0F172A] hover:bg-[#F8FAFC]'
              }`}
            >
              Register
            </button>
            <button
              type="button"
              onClick={() => handleSelect('login')}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                activeView === 'login'
                  ? 'bg-[#064E3B] text-white'
                  : 'bg-white border border-[#E2E8F0] text-[#0F172A] hover:bg-[#F8FAFC]'
              }`}
            >
              Log In
            </button>
          </div>
        </div>
      </header>
    );
  }

  return (
    <>
      {/* Top Bar (Mobile: Brand Pill + Avatar | Desktop: 3-zone bar) */}
      <header className="sticky top-0 z-40 bg-[#F3F6FB]/95 backdrop-blur-md border-b border-[#E2E8F0]">
        <div className="max-w-[1160px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4 sm:gap-8">
          {/* Desktop Left: Brand wordmark | Mobile Left: Brand Card */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => handleSelect('my-page')}
              className="hidden lg:inline-flex items-center gap-2.5 font-display text-2xl font-semibold tracking-tight text-[#0F172A] whitespace-nowrap shrink-0 cursor-pointer"
            >
              Bell Festival Gifter
            </button>

            <button
              type="button"
              onClick={() => handleSelect('my-page')}
              className="lg:hidden inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-2xl bg-white border border-[#E2E8F0] shadow-xs cursor-pointer max-w-[240px]"
            >
              <span className="w-8 h-8 rounded-xl bg-[#064E3B] text-white flex items-center justify-center shrink-0">
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  className="w-4 h-4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
                  <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                </svg>
              </span>
              <span className="text-xs font-bold tracking-tight text-[#0F172A] truncate">
                BELL FESTIVAL <span className="text-[#2563EB]">GIFTER</span>
              </span>
            </button>
          </div>

          <nav aria-label="Primary Navigation" className="hidden lg:flex items-center gap-7">
            {PRIMARY_TABS.map((tab) => {
              const active = isTabActive(tab.id);
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleSelect(tab.id)}
                  className={`relative py-1 text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    active ? 'text-[#2563EB]' : 'text-[#64748B] hover:text-[#0F172A]'
                  }`}
                >
                  {tab.label}
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute left-0 right-0 -bottom-[21px] h-[2px] bg-[#2563EB]"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right: Avatar Circle */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => handleSelect('my-account')}
              aria-label={`Open My account (${activeInvestor.name})`}
              className="lg:hidden w-11 h-11 rounded-full bg-white border border-[#E2E8F0] shadow-xs flex items-center justify-center text-sm font-bold text-[#2563EB] hover:bg-[#EEF2F8] transition-colors cursor-pointer"
            >
              {initial}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Fixed Bottom Navigation Bar (4 primary tabs) */}
      <nav
        aria-label="Bottom Navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E2E8F0]"
      >
        <div className="max-w-md mx-auto px-2 h-16 grid grid-cols-4 items-center">
          <button
            type="button"
            onClick={() => handleSelect('my-page')}
            className={`flex flex-col items-center justify-center min-h-[44px] py-1 rounded-xl transition-colors cursor-pointer ${
              isTabActive('my-page') ? 'text-[#2563EB] bg-[#EFF6FF]/70' : 'text-[#64748B]'
            }`}
          >
            <Home className="w-5 h-5" />
            <span className="text-[11px] font-medium mt-0.5 whitespace-nowrap">My page</span>
          </button>

          <button
            type="button"
            onClick={() => handleSelect('vip-plan')}
            className={`flex flex-col items-center justify-center min-h-[44px] py-1 rounded-xl transition-colors cursor-pointer ${
              isTabActive('vip-plan') ? 'text-[#2563EB] bg-[#EFF6FF]/70' : 'text-[#64748B]'
            }`}
          >
            <Layers className="w-5 h-5" />
            <span className="text-[11px] font-medium mt-0.5 whitespace-nowrap">Vip plan</span>
          </button>

          <button
            type="button"
            onClick={() => handleSelect('my-team')}
            className={`flex flex-col items-center justify-center min-h-[44px] py-1 rounded-xl transition-colors cursor-pointer ${
              isTabActive('my-team') ? 'text-[#2563EB] bg-[#EFF6FF]/70' : 'text-[#64748B]'
            }`}
          >
            <Users className="w-5 h-5" />
            <span className="text-[11px] font-medium mt-0.5 whitespace-nowrap">My team</span>
          </button>

          <button
            type="button"
            onClick={() => handleSelect('my-account')}
            className={`flex flex-col items-center justify-center min-h-[44px] py-1 rounded-xl transition-colors cursor-pointer ${
              isTabActive('my-account') ? 'text-[#2563EB] bg-[#EFF6FF]/70' : 'text-[#64748B]'
            }`}
          >
            <User className="w-5 h-5" />
            <span className="text-[11px] font-medium mt-0.5 whitespace-nowrap">My account</span>
          </button>
        </div>
      </nav>
    </>
  );
}
