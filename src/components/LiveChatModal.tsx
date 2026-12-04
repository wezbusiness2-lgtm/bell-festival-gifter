import { useEffect, useRef, useState } from 'react';
import { Headset, Send, X } from 'lucide-react';
import { InvestorProfile } from '../types/investment';

interface SupportMessage {
  id: string;
  sender: 'member' | 'support';
  text: string;
  sentAt: string;
}

interface LiveChatModalProps {
  open: boolean;
  investor: InvestorProfile;
  hasActiveBell: boolean;
  onClose: () => void;
}

const STORAGE_PREFIX = 'bfg_support_chat_v1_';

function buildWelcomeMessages(investor: InvestorProfile): SupportMessage[] {
  return [
    {
      id: 'welcome-support',
      sender: 'support',
      text: `Hello ${investor.name} (@${investor.username}), welcome to Bell Festival Gifter Member Support. Choose a topic below or send your message for help with deposits, withdrawals, or VIP plans.`,
      sentAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ];
}

function getSupportReply(
  query: string,
  investor: InvestorProfile,
  hasActiveBell: boolean
): string {
  const lower = query.toLowerCase();
  if (lower.includes('withdraw')) {
    return hasActiveBell
      ? `Your account (@${investor.username}) has an active Bell (VIP plan). Withdrawals are approved by Admin from 9:00 AM to 8:00 PM EAT (minimum UGX 5,000, max 2 withdrawals per day), with a 15% withdrawal tax.`
      : `Withdrawals require an active Bell (active VIP plan) and are approved by Admin from 9:00 AM to 8:00 PM EAT from UGX 5,000 (maximum 2 withdrawals per day, 15% tax applies).`;
  }
  if (lower.includes('deposit')) {
    return `Minimum deposit is UGX 10,000. Send funds via MTN 0763369392 (AKERA ROGERS) or AIRTEL 0749494576 (LANGOLDENISHOMONDI) inside the Deposit sheet, enter your Deposit Transaction ID and phone number, and send for Admin approval.`;
  }
  if (lower.includes('vip') || lower.includes('bell') || lower.includes('plan')) {
    return `VIP plans start at UGX 10,000 and pay 25% daily over a 90-day cycle. Active plans appear in My Bell on My page with their purchase date and day counter.`;
  }
  if (lower.includes('check') || lower.includes('bonus')) {
    return `Daily Check-In grants +UGX 300 once per day on My page, and newly registered accounts receive a UGX 3,000 Registration Bonus (cannot be used to top up plan purchases or generate referral bonuses).`;
  }
  return `Support ticket logged for @${investor.username} (${investor.phoneNumber}). Our customer care desk has received your message and will follow up shortly.`;
}

const QUICK_TOPICS = [
  'Withdrawal eligibility & minimum',
  'How to deposit funds',
  'Active Bell & VIP plans',
  'Daily Check-In & bonus',
];

export function LiveChatModal({
  open,
  investor,
  hasActiveBell,
  onClose,
}: LiveChatModalProps) {
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [draft, setDraft] = useState('');
  const listEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    try {
      const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${investor.id}`);
      if (raw) {
        const parsed = JSON.parse(raw) as SupportMessage[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          setMessages(parsed);
          return;
        }
      }
    } catch {
      // Ignore storage errors cleanly
    }
    setMessages(buildWelcomeMessages(investor));
  }, [open, investor]);

  useEffect(() => {
    if (!open || messages.length === 0) return;
    try {
      window.localStorage.setItem(`${STORAGE_PREFIX}${investor.id}`, JSON.stringify(messages));
    } catch {
      // Ignore storage quota errors
    }
    listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, open, investor.id]);

  if (!open) return null;

  const sendMessage = (textToSend: string) => {
    const clean = textToSend.trim();
    if (!clean) return;
    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const memberMsg: SupportMessage = {
      id: `msg-${Date.now()}-u`,
      sender: 'member',
      text: clean,
      sentAt: nowTime,
    };
    const replyMsg: SupportMessage = {
      id: `msg-${Date.now()}-s`,
      sender: 'support',
      text: getSupportReply(clean, investor, hasActiveBell),
      sentAt: nowTime,
    };
    setMessages((prev) => [...prev, memberMsg, replyMsg]);
    setDraft('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(draft);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="live-chat-title"
      className="fixed inset-0 z-50 bg-[#0F172A]/50 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div className="bg-white border border-[#E2E8F0] rounded-t-3xl sm:rounded-2xl max-w-md w-full flex flex-col max-h-[88vh] shadow-xl overflow-hidden">
        <div className="pt-3 sm:hidden">
          <div className="w-10 h-1.5 bg-[#CBD5E1] rounded-full mx-auto" />
        </div>

        {/* Header */}
        <div className="px-5 py-4 border-b border-[#E2E8F0] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-xl bg-[#2563EB] text-white flex items-center justify-center shrink-0">
              <Headset className="w-5 h-5" aria-hidden="true" />
            </span>
            <div>
              <h2 id="live-chat-title" className="text-base font-bold text-[#0F172A]">
                Live Chat Support
              </h2>
              <p className="text-xs font-semibold text-[#059669]">
                Member Support Desk · @{investor.username}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Live Chat"
            className="w-9 h-9 rounded-full border border-[#E2E8F0] flex items-center justify-center text-[#0F172A] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Message History */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3 bg-[#F8FAFC]">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col ${
                msg.sender === 'member' ? 'items-end' : 'items-start'
              }`}
            >
              <div
                className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                  msg.sender === 'member'
                    ? 'bg-[#2563EB] text-white rounded-br-sm'
                    : 'bg-white border border-[#E2E8F0] text-[#0F172A] rounded-bl-sm'
                }`}
              >
                {msg.text}
              </div>
              <span className="text-[10px] font-mono text-[#64748B] mt-1 px-1">
                {msg.sender === 'member' ? investor.name : 'Support Desk'} · {msg.sentAt}
              </span>
            </div>
          ))}
          <div ref={listEndRef} />
        </div>

        {/* Quick Topic Shortcuts */}
        <div className="px-4 py-2.5 bg-white border-t border-[#E2E8F0] flex flex-wrap gap-1.5">
          {QUICK_TOPICS.map((topic) => (
            <button
              key={topic}
              type="button"
              onClick={() => sendMessage(topic)}
              className="px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-medium text-[#0F172A] hover:bg-[#EFF6FF] hover:border-[#BFDBFE] transition-colors cursor-pointer"
            >
              {topic}
            </button>
          ))}
        </div>

        {/* Message Composer */}
        <form
          onSubmit={handleSubmit}
          className="px-4 py-3 bg-white border-t border-[#E2E8F0] flex items-center gap-2"
        >
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Write a message to support..."
            aria-label="Write a message to support"
            className="flex-1 min-h-[44px] px-3.5 py-2 text-sm bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
          />
          <button
            type="submit"
            disabled={!draft.trim()}
            aria-label="Send message"
            className={`min-h-[44px] px-4 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors ${
              draft.trim()
                ? 'bg-[#2563EB] text-white hover:bg-[#1D4ED8] cursor-pointer'
                : 'bg-[#E2E8F0] text-[#64748B] cursor-not-allowed'
            }`}
          >
            <Send className="w-4 h-4" aria-hidden="true" />
            Send
          </button>
        </form>
      </div>
    </div>
  );
}
