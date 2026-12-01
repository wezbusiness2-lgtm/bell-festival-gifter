/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { AppShellNav } from './components/AppShellNav';
import { AdminDashboardView } from './components/AdminDashboardView';
import { Footer } from './components/Footer';
import { InvestorRegister } from './components/InvestorRegister';
import { MyAccountView } from './components/MyAccountView';
import { MyPageView } from './components/MyPageView';
import { MyTeamView } from './components/MyTeamView';
import { VipPlanView } from './components/VipPlanView';
import { PlatformProvider } from './context/PlatformContext';
import { AppView, InvestmentFund } from './types/investment';

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('my-page');
  const [modalFund, setModalFund] = useState<InvestmentFund | null>(null);

  const handleNavigate = (view: AppView) => {
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <PlatformProvider>
      <div className="min-h-screen flex flex-col bg-[#F3F6FB] text-[#0F172A]">
        <AppShellNav activeView={activeView} onNavigate={handleNavigate} />

        <main className="flex-1">
          {activeView === 'my-page' && <MyPageView onNavigate={handleNavigate} />}

          {activeView === 'vip-plan' && (
            <VipPlanView
              selectedFundForModal={modalFund}
              onSelectFundForModal={setModalFund}
              onNavigate={handleNavigate}
            />
          )}

          {activeView === 'my-team' && <MyTeamView onNavigate={handleNavigate} />}

          {activeView === 'my-account' && <MyAccountView onNavigate={handleNavigate} />}

          {(activeView === 'login' || activeView === 'register') && (
            <InvestorRegister
              initialMode={activeView === 'register' ? 'register' : 'login'}
              onNavigate={handleNavigate}
            />
          )}

          {activeView === 'admin' && <AdminDashboardView onNavigate={handleNavigate} />}
        </main>

        <Footer onNavigate={handleNavigate} />
      </div>
    </PlatformProvider>
  );
}
