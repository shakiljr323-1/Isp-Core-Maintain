import React, { useRef, useState } from 'react';
import { Bot, Loader2, Send, Sparkles, Trash2, X } from 'lucide-react';
import { ispApi } from '../api/client';

interface AiNocAssistantWidgetProps {
  token: string | null;
  companyName?: string;
  onRequireAuth?: () => void;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  isError?: boolean;
}

const QUICK_PROMPTS = [
  'Which ONUs have weak optical signal or LOS right now?',
  'Which regional POPs are on battery backup or offline?',
  'Summarize due collections and top unpaid subscriber accounts',
  'List open fiber-cut tickets and nearest field engineers',
];

export const AiNocAssistantWidget: React.FC<AiNocAssistantWidgetProps> = ({
  token,
  companyName = 'NOC Operations',
  onRequireAuth,
}) => {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content:
        'AI NOC Assistant ready. Ask about weak ONU optical levels (dBm), POP battery alarms, open fiber-cut tickets, corporate tunnel status, or due collections.',
      timestamp: new Date().toISOString(),
    },
  ]);

  const scrollRef = useRef<HTMLDivElement | null>(null);

  const scrollToBottom = () => {
    setTimeout(() => {
      scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
    }, 30);
  };

  const sendQuestion = async (rawQuestion: string) => {
    const question = rawQuestion.trim();
    if (!question || loading) return;
    if (!token) {
      onRequireAuth?.();
      return;
    }

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: question,
      timestamp: new Date().toISOString(),
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setLoading(true);
    scrollToBottom();

    try {
      const historyPayload = nextHistory
        .filter((m) => m.id !== 'welcome' && !m.isError)
        .slice(-6)
        .map((m) => ({ role: m.role, content: m.content }));
      const res = await ispApi.askAiNocAssistant(token, {
        question,
        history: historyPayload.slice(0, -1),
      });
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: res.answer,
          timestamp: res.generatedAt,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          content:
            err instanceof Error
              ? err.message
              : 'Unable to reach AI NOC Assistant right now.',
          timestamp: new Date().toISOString(),
          isError: true,
        },
      ]);
    } finally {
      setLoading(false);
      scrollToBottom();
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendQuestion(input);
  };

  return (
    <div className="fixed bottom-5 right-5 z-[1200] print:hidden">
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-2 rounded-full border border-cyan-400/40 bg-[#0d1526] px-4 py-2.5 text-xs font-semibold text-white shadow-xl shadow-slate-950/60 hover:border-cyan-400 hover:bg-slate-900 whitespace-nowrap"
        >
          <Sparkles className="h-4 w-4 text-cyan-400" />
          AI NOC Assistant
        </button>
      ) : (
        <div className="flex h-[540px] w-[370px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl border border-slate-700/90 bg-[#0b1222] text-slate-100 shadow-2xl shadow-black/70">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-slate-800 bg-[#0d1526] px-4 py-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-cyan-500/35 bg-cyan-500/15 text-cyan-300">
                <Bot className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <div className="truncate text-xs font-semibold text-white">AI NOC Assistant</div>
                <div className="truncate text-[10px] font-mono text-slate-400">
                  Live Telemetry · {companyName}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() =>
                  setMessages([
                    {
                      id: 'welcome',
                      role: 'assistant',
                      content:
                        'Conversation cleared. Ask about weak ONU signals, POP power alarms, open tickets, or due collections.',
                      timestamp: new Date().toISOString(),
                    },
                  ])
                }
                title="Clear conversation"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Minimize AI NOC Assistant"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Quick Prompts */}
          <div className="flex gap-1.5 overflow-x-auto border-b border-slate-800/80 bg-[#080d18] px-3 py-2">
            {QUICK_PROMPTS.map((q) => (
              <button
                key={q}
                type="button"
                disabled={loading}
                onClick={() => void sendQuestion(q)}
                className="shrink-0 rounded-md border border-slate-800 bg-slate-900/90 px-2.5 py-1 text-[10px] text-slate-300 hover:border-cyan-500/50 hover:text-cyan-200 disabled:opacity-50"
              >
                {q.slice(0, 34)}...
              </button>
            ))}
          </div>

          {/* Messages */}
          <div ref={scrollRef} className="flex-1 overflow-y-auto p-3.5 space-y-3">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[88%] rounded-xl px-3 py-2 text-xs leading-relaxed whitespace-pre-wrap ${
                    m.role === 'user'
                      ? 'bg-cyan-500 text-slate-950 font-medium'
                      : m.isError
                        ? 'border border-rose-500/40 bg-rose-500/10 text-rose-200'
                        : 'border border-slate-800 bg-[#0d1526] text-slate-200'
                  }`}
                >
                  {m.content}
                </div>
              </div>
            ))}
            {loading && (
              <div className="flex items-center gap-2 text-xs text-cyan-300">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Analyzing live OLT, POP power &amp; billing telemetry...</span>
              </div>
            )}
          </div>

          {/* Input */}
          <form onSubmit={handleSubmit} className="border-t border-slate-800 bg-[#0d1526] p-3">
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                maxLength={600}
                placeholder={
                  token
                    ? 'Ask about weak ONUs, POP battery, due bills...'
                    : 'Sign in as NOC / Engineer to query live AI...'
                }
                className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-cyan-500 text-slate-950 hover:bg-cyan-400 disabled:opacity-40"
                aria-label="Send NOC query"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
