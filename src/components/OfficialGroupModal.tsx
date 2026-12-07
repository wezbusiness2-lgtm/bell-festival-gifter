import { MessageCircle, Send, Users, X } from 'lucide-react';

interface OfficialGroupModalProps {
  open: boolean;
  investorName: string;
  onClose: () => void;
  closeLabel?: string;
}

export function OfficialGroupModal({
  open,
  investorName,
  onClose,
  closeLabel = 'Close',
}: OfficialGroupModalProps) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="official-group-title"
      className="fixed inset-0 z-50 bg-[#0F172A]/50 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div className="bg-white border border-[#E2E8F0] rounded-t-3xl sm:rounded-2xl max-w-md w-full p-6 space-y-5 shadow-xl max-h-[90vh] overflow-y-auto">
        <div className="w-10 h-1.5 bg-[#CBD5E1] rounded-full mx-auto sm:hidden" />

        <div className="flex items-start justify-between gap-3 border-b border-[#E2E8F0] pb-3.5">
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-xl bg-[#2563EB] text-white flex items-center justify-center shrink-0">
              <Users className="w-5 h-5" aria-hidden="true" />
            </span>
            <div>
              <h2 id="official-group-title" className="text-lg font-bold text-[#0F172A]">
                Official Group
              </h2>
              <p className="text-xs text-[#059669] font-semibold">
                Bell Festival Gifter Verified Community
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Official Group"
            className="w-9 h-9 rounded-full border border-[#E2E8F0] flex items-center justify-center text-[#0F172A] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-3.5 space-y-2">
          <p className="text-xs font-bold text-[#0F172A]">Welcome, {investorName}!</p>
          <p className="text-xs text-[#475569] leading-relaxed">
            Connect with our verified investor group for live payout alerts, VIP plan launches, and
            direct member support.
          </p>
          <ul className="text-[11px] text-[#475569] space-y-1 pt-1 font-mono">
            <li>• Daily Check-In: +UGX 300 once per day</li>
            <li>• Min Deposit: UGX 10,000 · Min Withdraw: UGX 3,000</li>
            <li>• Withdrawals: 9:00 AM – 8:00 PM EAT (Admin Approved) · Max 2/day (15% tax, active Bell required)</li>
          </ul>
        </div>

        <div className="space-y-3 select-none" onContextMenu={(e) => e.preventDefault()}>
          {/* Telegram Official Channel */}
          <div className="border border-[#E2E8F0] rounded-xl p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-9 h-9 rounded-lg bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center shrink-0">
                  <Send className="w-4 h-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#0F172A]">Official Telegram Group</p>
                  <p className="text-[11px] text-[#64748B]">
                    Verified investor announcements &amp; support channel
                  </p>
                </div>
              </div>
            </div>
            <a
              href="https://t.me/+i3UTOY4bBQIwZjE0"
              target="_blank"
              rel="noopener noreferrer"
              onContextMenu={(e) => e.preventDefault()}
              className="w-full min-h-[42px] px-3 py-2 rounded-lg bg-[#2563EB] text-white text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-[#1D4ED8] transition-colors select-none"
            >
              <Send className="w-3.5 h-3.5" aria-hidden="true" />
              Join Telegram
            </a>
          </div>

          {/* WhatsApp Official Group */}
          <div className="border border-[#E2E8F0] rounded-xl p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-9 h-9 rounded-lg bg-[#ECFDF5] text-[#059669] flex items-center justify-center shrink-0">
                  <MessageCircle className="w-4 h-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#0F172A]">Official WhatsApp Group</p>
                  <p className="text-[11px] text-[#64748B]">
                    Verified member community &amp; payout updates
                  </p>
                </div>
              </div>
            </div>
            <a
              href="https://chat.whatsapp.com/IPMGAnLoLwfJEl9WHCtEJL?s=cl&p=a&iam=2"
              target="_blank"
              rel="noopener noreferrer"
              onContextMenu={(e) => e.preventDefault()}
              className="w-full min-h-[42px] px-3 py-2 rounded-lg bg-[#059669] text-white text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-[#047857] transition-colors select-none"
            >
              <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
              Join WhatsApp
            </a>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[44px] py-2.5 rounded-xl bg-[#0F172A] text-white text-sm font-semibold hover:bg-[#1E293B] transition-colors cursor-pointer"
        >
          {closeLabel}
        </button>
      </div>
    </div>
  );
}
