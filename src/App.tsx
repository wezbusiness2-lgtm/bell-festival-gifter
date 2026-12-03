/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';
import { Menu, Shield, X } from 'lucide-react';
import { AppShellNav } from './components/AppShellNav';
import { AdminDashboardView } from './components/AdminDashboardView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Footer } from './components/Footer';
import { InvestorRegister } from './components/InvestorRegister';
import { MyAccountView } from './components/MyAccountView';
import { MyPageView } from './components/MyPageView';
import { MyTeamView } from './components/MyTeamView';
import { VipPlanView } from './components/VipPlanView';
import { PlatformProvider, usePlatform } from './context/PlatformContext';
import { AppView } from './types/investment';
import { detectIsAdminApp } from './utils/appMode';

const ADMIN_SECTIONS = [
  { id: 'admin-overview', label: 'Platform Overview' },
  { id: 'admin-deposits', label: 'Pending Deposits' },
  { id: 'admin-withdrawals', label: 'Pending Withdrawals' },
  { id: 'admin-grants', label: 'Grant Product & Bonus' },
  { id: 'admin-adjustments', label: 'Balance Adjustments' },
  { id: 'admin-investors', label: 'Investor Management' },
] as const;

function AdminAppShell() {
  const { isAdmin } = usePlatform();
  const [adminDrawerOpen, setAdminDrawerOpen] = useState(false);

  const jumpToSection = (sectionId: string) => {
    setAdminDrawerOpen(false);
    document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F3F6FB] text-[#0F172A]">
      <header className="sticky top-0 z-40 bg-[#0F172A] text-white border-b border-[#1E293B]">
        <div className="max-w-[1160px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="inline-flex items-center gap-3">
            {isAdmin && (
              <button
                type="button"
                onClick={() => setAdminDrawerOpen(true)}
                aria-label="Open admin navigation menu"
                className="w-10 h-10 rounded-full bg-[#1E293B] border border-[#334155] flex items-center justify-center text-white hover:bg-[#334155] transition-colors cursor-pointer"
              >
                <Menu className="w-5 h-5" />
              </button>
            )}
            <span className="w-9 h-9 rounded-xl bg-[#2563EB] text-white flex items-center justify-center shrink-0">
              <Shield className="w-4 h-4" aria-hidden="true" />
            </span>
            <div>
              <p className="font-display text-lg sm:text-xl font-semibold leading-none text-white">
                Bell Festival Gifter
              </p>
              <p className="text-[11px] text-[#94A3B8] mt-0.5">
                Dedicated Admin App
              </p>
            </div>
          </div>
        </div>
      </header>

      {isAdmin && adminDrawerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Admin Menu"
          className="fixed inset-0 z-50 bg-[#0F172A]/50 backdrop-blur-[2px] flex"
        >
          <div className="w-72 max-w-[85vw] bg-white h-full p-5 flex flex-col justify-between shadow-xl">
            <div className="space-y-5">
              <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-4">
                <div>
                  <p className="font-display text-xl font-semibold text-[#0F172A]">
                    Admin Menu
                  </p>
                  <p className="text-xs text-[#64748B]">Akera Rogers</p>
                </div>
                <button
                  type="button"
                  onClick={() => setAdminDrawerOpen(false)}
                  aria-label="Close admin menu"
                  className="w-10 h-10 rounded-full border border-[#E2E8F0] flex items-center justify-center text-[#0F172A] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-1">
                {ADMIN_SECTIONS.map((sec) => (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => jumpToSection(sec.id)}
                    className="w-full text-left px-3.5 py-2.5 rounded-xl text-sm font-medium text-[#0F172A] hover:bg-[#EFF6FF] hover:text-[#2563EB] transition-colors cursor-pointer"
                  >
                    {sec.label}
                  </button>
                ))}
              </div>
            </div>

            <p className="text-[11px] text-[#64748B] border-t border-[#E2E8F0] pt-3">
              Bell Festival Gifter · Admin App
            </p>
          </div>
          <div className="flex-1" onClick={() => setAdminDrawerOpen(false)} />
        </div>
      )}

      <main className="flex-1">
        <AdminDashboardView />
      </main>

      <footer className="border-t border-[#E2E8F0] bg-white">
        <div className="max-w-[1160px] mx-auto px-6 py-5 flex flex-wrap items-center justify-between gap-4 text-xs text-[#64748B]">
          <span>Bell Festival Gifter — Admin Portal</span>
          <span>© {new Date().getFullYear()} Bell Festival Gifter</span>
        </div>
      </footer>
    </div>
  );
}

function InvestorAppContent() {
  const { isAuthenticated } = usePlatform();
  const [activeView, setActiveView] = useState<AppView>(() =>
    isAuthenticated ? 'my-page' : 'register'
  );

  const handleNavigate = (view: AppView) => {
    if (!isAuthenticated && view !== 'login' && view !== 'register') {
      setActiveView('register');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Require registration or sign-in before any main dashboard view can open
  const gatedView: AppView = isAuthenticated
    ? activeView
    : activeView === 'login'
    ? 'login'
    : 'register';

  return (
    <div className="min-h-screen flex flex-col bg-[#F3F6FB] text-[#0F172A]">
      <AppShellNav activeView={gatedView} onNavigate={handleNavigate} />

      <main className="flex-1">
        {!isAuthenticated || gatedView === 'login' || gatedView === 'register' ? (
          <InvestorRegister
            initialMode={gatedView === 'login' ? 'login' : 'register'}
            onNavigate={handleNavigate}
          />
        ) : (
          <>
            {gatedView === 'my-page' && <MyPageView onNavigate={handleNavigate} />}

            {gatedView === 'vip-plan' && <VipPlanView onNavigate={handleNavigate} />}

            {gatedView === 'my-team' && <MyTeamView onNavigate={handleNavigate} />}

            {gatedView === 'my-account' && <MyAccountView onNavigate={handleNavigate} />}
          </>
        )}
      </main>

      <Footer onNavigate={handleNavigate} />
    </div>
  );
}

function AppRouter() {
  const [isAdminApp, setIsAdminApp] = useState<boolean>(detectIsAdminApp);

  useEffect(() => {
    const syncAppMode = () => setIsAdminApp(detectIsAdminApp());
    window.addEventListener('popstate', syncAppMode);
    window.addEventListener('hashchange', syncAppMode);
    return () => {
      window.removeEventListener('popstate', syncAppMode);
      window.removeEventListener('hashchange', syncAppMode);
    };
  }, []);

  return isAdminApp ? <AdminAppShell /> : <InvestorAppContent />;
}

export default function App() {
  return (
    <ErrorBoundary>
      <PlatformProvider>
        <AppRouter />
      </PlatformProvider>
    </ErrorBoundary>
  );
}
