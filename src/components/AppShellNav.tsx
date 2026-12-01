import { useState } from 'react';
import { Home, Layers, Menu, Plus, User, Users, X } from 'lucide-react';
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
  const { activeInvestor } = usePlatform();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const initial = (activeInvestor.name || activeInvestor.username || 'B')
    .trim()
    .charAt(0)
    .toUpperCase();

  const handleSelect = (view: AppView) => {
    onNavigate(view);
    setDrawerOpen(false);
  };

  const isTabActive = (id: AppView) => {
    if (id === 'my-account') {
      return (
        activeView === 'my-account' ||
        activeView === 'login' ||
        activeView === 'register' ||
        activeView === 'admin'
      );
    }
    return activeView === id;
  };

  return (
    <>
      {/* Top Bar (Mobile: Menu + Center Brand Pill + Avatar | Desktop: 3-zone bar) */}
      <header className="sticky top-0 z-40 bg-[#F3F6FB]/95 backdrop-blur-md border-b border-[#E2E8F0]">
        <div className="max-w-[1160px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4 sm:gap-8">
          {/* Mobile Left: Menu button | Desktop Left: Brand wordmark */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden w-11 h-11 rounded-full bg-white border border-[#E2E8F0] shadow-xs flex items-center justify-center text-[#2563EB] hover:bg-[#EEF2F8] transition-colors cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => handleSelect('my-page')}
              className="hidden lg:inline-flex items-center gap-2.5 font-display text-2xl font-semibold tracking-tight text-[#0F172A] whitespace-nowrap shrink-0 cursor-pointer"
            >
              Bell Festival Gifter
            </button>
          </div>

          {/* Mobile Center: Brand Card matching screenshot | Desktop Center: 4 concise links */}
          <button
            type="button"
            onClick={() => handleSelect('my-page')}
            className="lg:hidden inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-2xl bg-white border border-[#E2E8F0] shadow-xs cursor-pointer max-w-[230px]"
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

          {/* Mobile Right: Avatar Circle | Desktop Right: Single Primary Action */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => handleSelect('my-account')}
              aria-label={`Open My account (${activeInvestor.name})`}
              className="lg:hidden w-11 h-11 rounded-full bg-white border border-[#E2E8F0] shadow-xs flex items-center justify-center text-sm font-bold text-[#2563EB] hover:bg-[#EEF2F8] transition-colors cursor-pointer"
            >
              {initial}
            </button>

            <button
              type="button"
              onClick={() => handleSelect('vip-plan')}
              className="hidden lg:inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2563EB] text-white text-xs font-semibold hover:bg-[#1D4ED8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Invest Now
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Slide-Out Navigation Drawer */}
      {drawerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Navigation Menu"
          className="fixed inset-0 z-50 bg-[#0F172A]/40 backdrop-blur-[2px] flex"
        >
          <div className="w-72 max-w-[85vw] bg-white h-full p-5 flex flex-col justify-between shadow-xl">
            <div className="space-y-5">
              <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-4">
                <div>
                  <p className="font-display text-xl font-semibold text-[#0F172A]">
                    Bell Festival Gifter
                  </p>
                  <p className="text-xs text-[#64748B]">@{activeInvestor.username}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close menu"
                  className="w-10 h-10 rounded-full border border-[#E2E8F0] flex items-center justify-center text-[#0F172A] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-1">
                {(
                  [
                    { id: 'my-page', label: 'My page' },
                    { id: 'vip-plan', label: 'Vip plan' },
                    { id: 'my-team', label: 'My team' },
                    { id: 'my-account', label: 'My account' },
                    { id: 'admin', label: 'Admin Dashboard' },
                    { id: 'login', label: 'Log In / Reset Password' },
                    { id: 'register', label: 'Register Investor' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelect(item.id)}
                    className={`w-full text-left px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                      activeView === item.id
                        ? 'bg-[#EFF6FF] text-[#2563EB]'
                        : 'text-[#0F172A] hover:bg-[#F3F6FB]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <p className="text-[11px] text-[#64748B] border-t border-[#E2E8F0] pt-3">
              Bell Festival Gifter Investment Platform
            </p>
          </div>
          <div className="flex-1" onClick={() => setDrawerOpen(false)} />
        </div>
      )}

      {/* Mobile Fixed Bottom Navigation Bar matching screenshot (4 tabs + center + FAB) */}
      <nav
        aria-label="Bottom Navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E2E8F0]"
      >
        <div className="max-w-md mx-auto px-2 h-16 grid grid-cols-5 items-center">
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

          {/* Center Elevated + Action */}
          <div className="flex flex-col items-center justify-center -mt-5">
            <button
              type="button"
              onClick={() => handleSelect('vip-plan')}
              aria-label="Invest in VIP plan"
              className="w-12 h-12 rounded-full bg-[#2563EB] text-white shadow-md shadow-[#2563EB]/30 border-4 border-[#F3F6FB] flex items-center justify-center hover:bg-[#1D4ED8] active:scale-95 transition-transform cursor-pointer"
            >
              <Plus className="w-5 h-5" />
            </button>
            <span className="text-[10px] font-semibold text-[#2563EB] mt-0.5 whitespace-nowrap">
              Invest
            </span>
          </div>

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
