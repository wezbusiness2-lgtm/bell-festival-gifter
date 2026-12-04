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
    <div className="min-h-screen flex flex-col bg-[#E6F0FF] text-[#0F172A]">
      <header className="sticky top-0 z-40 bg-gradient-to-r from-[#1E3A8A] via-[#1D4ED8] to-[#2563EB] text-white border-b border-[#1E40AF] shadow-sm">
        <div className="max-w-[1160px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="inline-flex items-center gap-3">
            {isAdmin && (
              <button
                type="button"
                onClick={() => setAdminDrawerOpen(true)}
                aria-label="Open admin navigation menu"
                className="w-10 h-10 rounded-full bg-[#1E40AF] border border-[#60A5FA]/50 flex items-center justify-center text-white hover:bg-[#3B82F6] transition-colors cursor-pointer"
              >
                <Menu className="w-5 h-5" />
              </button>
            )}
            <span className="w-9 h-9 rounded-xl bg-white/15 border border-white/25 text-white flex items-center justify-center shrink-0">
              <Shield className="w-4 h-4" aria-hidden="true" />
            </span>
            <div>
              <p className="font-display text-lg sm:text-xl font-semibold leading-none text-white">
                Bell Festival Gifter
              </p>
              <p className="text-[11px] text-[#BFDBFE] mt-0.5">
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
          className="fixed inset-0 z-50 bg-[#1E3A8A]/45 backdrop-blur-[2px] flex"
        >
          <div className="w-72 max-w-[85vw] bg-white border-r border-[#BFDBFE] h-full p-5 flex flex-col justify-between shadow-xl">
            <div className="space-y-5">
              <div className="flex items-center justify-between border-b border-[#BFDBFE] pb-4">
                <div>
                  <p className="font-display text-xl font-semibold text-[#1E3A8A]">
                    Admin Menu
                  </p>
                  <p className="text-xs text-[#2563EB] font-medium">Akera Rogers</p>
                </div>
                <button
                  type="button"
                  onClick={() => setAdminDrawerOpen(false)}
                  aria-label="Close admin menu"
                  className="w-10 h-10 rounded-full border border-[#BFDBFE] bg-[#EFF6FF] flex items-center justify-center text-[#1E3A8A] hover:bg-[#DBEAFE] cursor-pointer"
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
                    className="w-full text-left px-3.5 py-2.5 rounded-xl text-sm font-medium text-[#0F172A] hover:bg-[#EFF6FF] hover:text-[#1D4ED8] transition-colors cursor-pointer"
                  >
                    {sec.label}
                  </button>
                ))}
              </div>
            </div>

            <p className="text-[11px] text-[#475569] border-t border-[#BFDBFE] pt-3">
              Bell Festival Gifter · Admin App
            </p>
          </div>
          <div className="flex-1" onClick={() => setAdminDrawerOpen(false)} />
        </div>
      )}

      <main className="flex-1">
        <AdminDashboardView />
      </main>

      <footer className="border-t border-[#BFDBFE] bg-[#EFF6FF]">
        <div className="max-w-[1160px] mx-auto px-6 py-5 flex flex-wrap items-center justify-between gap-4 text-xs text-[#1E40AF]">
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
    <div className="min-h-screen flex flex-col bg-[#E6F0FF] text-[#0F172A]">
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
  useEffect(() => {
    const origin = window.location.origin;
    const canonicalHref = `${origin}${window.location.pathname}`;
    const socialImageUrl = `${origin}/src/assets/images/bell_christmas_vip_1796201535549.jpg`;

    const canonicalLink = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (canonicalLink) {
      canonicalLink.href = canonicalHref;
    }

    const ogUrl = document.querySelector<HTMLMetaElement>('meta[property="og:url"]');
    if (ogUrl) {
      ogUrl.content = canonicalHref;
    }

    const ogImage = document.querySelector<HTMLMetaElement>('meta[property="og:image"]');
    if (ogImage) {
      ogImage.content = socialImageUrl;
    }

    const twitterImage = document.querySelector<HTMLMetaElement>('meta[name="twitter:image"]');
    if (twitterImage) {
      twitterImage.content = socialImageUrl;
    }

    const verificationToken = import.meta.env.VITE_GOOGLE_SITE_VERIFICATION as string | undefined;
    if (verificationToken && verificationToken.trim()) {
      let meta = document.querySelector<HTMLMetaElement>('meta[name="google-site-verification"]');
      if (!meta) {
        meta = document.createElement('meta');
        meta.name = 'google-site-verification';
        document.head.appendChild(meta);
      }
      meta.content = verificationToken.trim();
    }
  }, []);

  return (
    <ErrorBoundary>
      <PlatformProvider>
        <AppRouter />
      </PlatformProvider>
    </ErrorBoundary>
  );
}
