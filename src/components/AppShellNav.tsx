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
      <header className="sticky top-0 z-40 bg-gradient-to-r from-[#1E3A8A] via-[#1D4ED8] to-[#2563EB] text-white border-b border-[#1E40AF] shadow-sm">
        <div className="max-w-[1160px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="inline-flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-xl bg-white/15 border border-white/25 text-white flex items-center justify-center shrink-0">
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
            <span className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-white whitespace-nowrap">
              Bell Festival Gifter
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleSelect('register')}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                activeView !== 'login'
                  ? 'bg-white text-[#1E3A8A] shadow-xs'
                  : 'bg-[#1E40AF]/60 border border-white/25 text-white hover:bg-[#1E40AF]'
              }`}
            >
              Register
            </button>
            <button
              type="button"
              onClick={() => handleSelect('login')}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                activeView === 'login'
                  ? 'bg-white text-[#1E3A8A] shadow-xs'
                  : 'bg-[#1E40AF]/60 border border-white/25 text-white hover:bg-[#1E40AF]'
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
      <header className="sticky top-0 z-40 bg-gradient-to-r from-[#1E3A8A] via-[#1D4ED8] to-[#2563EB] text-white border-b border-[#1E40AF] shadow-sm">
        <div className="max-w-[1160px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4 sm:gap-8">
          {/* Desktop Left: Brand wordmark | Mobile Left: Brand Card */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => handleSelect('my-page')}
              className="hidden lg:inline-flex items-center gap-2.5 font-display text-2xl font-semibold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="w-8 h-8 rounded-xl bg-white/15 border border-white/25 text-white flex items-center justify-center shrink-0">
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
              Bell Festival Gifter
            </button>

            <button
              type="button"
              onClick={() => handleSelect('my-page')}
              className="lg:hidden inline-flex items-center gap-2.5 px-3 py-1.5 rounded-2xl bg-white/15 border border-white/25 shadow-xs cursor-pointer max-w-[240px]"
            >
              <span className="w-8 h-8 rounded-xl bg-white text-[#1D4ED8] flex items-center justify-center shrink-0">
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
              <span className="text-xs font-bold tracking-tight text-white truncate">
                BELL FESTIVAL <span className="text-[#BFDBFE]">GIFTER</span>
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
                  className={`relative py-1 text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    active ? 'text-white' : 'text-[#DBEAFE] hover:text-white'
                  }`}
                >
                  {tab.label}
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute left-0 right-0 -bottom-[21px] h-[2.5px] bg-white rounded-full"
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
              className="lg:hidden w-11 h-11 rounded-full bg-white border border-white/40 shadow-xs flex items-center justify-center text-sm font-bold text-[#1D4ED8] hover:bg-[#EFF6FF] transition-colors cursor-pointer"
            >
              {initial}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Fixed Bottom Navigation Bar (4 primary tabs) */}
      <nav
        aria-label="Bottom Navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#EFF6FF]/95 backdrop-blur-md border-t border-[#93C5FD]"
      >
        <div className="max-w-md mx-auto px-2 h-16 grid grid-cols-4 items-center">
          <button
            type="button"
            onClick={() => handleSelect('my-page')}
            className={`flex flex-col items-center justify-center min-h-[44px] py-1 rounded-xl transition-colors cursor-pointer ${
              isTabActive('my-page') ? 'text-[#1D4ED8] bg-[#DBEAFE]' : 'text-[#475569]'
            }`}
          >
            <Home className="w-5 h-5" />
            <span className="text-[11px] font-medium mt-0.5 whitespace-nowrap">My page</span>
          </button>

          <button
            type="button"
            onClick={() => handleSelect('vip-plan')}
            className={`flex flex-col items-center justify-center min-h-[44px] py-1 rounded-xl transition-colors cursor-pointer ${
              isTabActive('vip-plan') ? 'text-[#1D4ED8] bg-[#DBEAFE]' : 'text-[#475569]'
            }`}
          >
            <Layers className="w-5 h-5" />
            <span className="text-[11px] font-medium mt-0.5 whitespace-nowrap">Vip plan</span>
          </button>

          <button
            type="button"
            onClick={() => handleSelect('my-team')}
            className={`flex flex-col items-center justify-center min-h-[44px] py-1 rounded-xl transition-colors cursor-pointer ${
              isTabActive('my-team') ? 'text-[#1D4ED8] bg-[#DBEAFE]' : 'text-[#475569]'
            }`}
          >
            <Users className="w-5 h-5" />
            <span className="text-[11px] font-medium mt-0.5 whitespace-nowrap">My team</span>
          </button>

          <button
            type="button"
            onClick={() => handleSelect('my-account')}
            className={`flex flex-col items-center justify-center min-h-[44px] py-1 rounded-xl transition-colors cursor-pointer ${
              isTabActive('my-account') ? 'text-[#1D4ED8] bg-[#DBEAFE]' : 'text-[#475569]'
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
