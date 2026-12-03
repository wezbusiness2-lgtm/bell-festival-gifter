import { usePlatform } from '../context/PlatformContext';
import { AppView } from '../types/investment';

interface FooterProps {
  onNavigate: (view: AppView) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  const { isAuthenticated } = usePlatform();

  return (
    <footer className="hidden lg:block border-t border-[#E2E8F0] bg-white">
      <div className="max-w-[1160px] mx-auto px-6 py-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <p className="font-display text-xl font-semibold text-[#0F172A]">
            Bell Festival Gifter
          </p>
          <p className="mt-1 text-xs text-[#64748B]">
            Curated seasonal investment plans and team referral rewards.
          </p>
        </div>

        {isAuthenticated && (
          <nav
            aria-label="Footer Navigation"
            className="flex flex-wrap items-center gap-6 text-xs text-[#64748B]"
          >
            <button
              type="button"
              onClick={() => onNavigate('my-page')}
              className="hover:text-[#0F172A] cursor-pointer"
            >
              My page
            </button>
            <button
              type="button"
              onClick={() => onNavigate('vip-plan')}
              className="hover:text-[#0F172A] cursor-pointer"
            >
              Vip plan
            </button>
            <button
              type="button"
              onClick={() => onNavigate('my-team')}
              className="hover:text-[#0F172A] cursor-pointer"
            >
              My team
            </button>
            <button
              type="button"
              onClick={() => onNavigate('my-account')}
              className="hover:text-[#0F172A] cursor-pointer"
            >
              My account
            </button>
          </nav>
        )}

        <p className="text-xs text-[#64748B]">
          © {new Date().getFullYear()} Bell Festival Gifter
        </p>
      </div>
    </footer>
  );
}
