import { useState, useEffect, useRef, useCallback } from 'react';
import {
  ArrowUp,
  Copy,
  Check,
  RotateCcw,
  RefreshCw,
  ShieldCheck,
  AlertTriangle,
  FileText,
  Bug,
  Users,
  Database,
  X,
  Plus,
  MessageSquareText,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { aiService } from '../services/aiService';
import { useAuth } from '../context/AuthContext';
import Badge from '../components/common/Badge';
import MarkdownMessage from '../components/common/MarkdownMessage';

const SUGGESTION_PILLS = [
  {
    icon: AlertTriangle,
    color: 'text-[#EA4335]',
    label: 'Audit sprint risks & overdue tasks',
    prompt: 'What are the biggest risks, overdue tasks, and lowest health projects right now?',
  },
  {
    icon: FileText,
    color: 'text-[#1A73E8]',
    label: 'Draft daily standup',
    prompt: 'Write a crisp daily standup update based on our live sprint progress and blockers.',
  },
  {
    icon: Bug,
    color: 'text-[#FBBC04]',
    label: 'Triage critical bugs',
    prompt: 'List all open and critical bugs and recommend which ones to fix first.',
  },
  {
    icon: Users,
    color: 'text-[#34A853]',
    label: 'Check team workload',
    prompt: 'Summarize task distribution, overdue work, and open bugs across team members.',
  },
];

export default function AiCopilot() {
  const { user } = useAuth();
  const [status, setStatus] = useState(null);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [copiedId, setCopiedId] = useState(null);
  const [contextOpen, setContextOpen] = useState(false);

  const bottomRef = useRef(null);
  const textareaRef = useRef(null);

  const loadStatus = useCallback(async () => {
    setLoadingStatus(true);
    try {
      const data = await aiService.getStatus();
      setStatus(data);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoadingStatus(false);
    }
  }, []);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [input]);

  const sendMessage = async (textOverride) => {
    const content = (textOverride ?? input).trim();
    if (!content || sending) return;

    setContextOpen(false);

    const userMsg = {
      id: `u-${Date.now()}`,
      role: 'user',
      content,
      timestamp: new Date().toISOString(),
    };

    const nextHistory = messages.slice(-10).map((m) => ({
      role: m.role,
      content: m.content,
    }));

    setMessages((prev) => [...prev, userMsg]);
    if (!textOverride) setInput('');
    setSending(true);

    try {
      const res = await aiService.chat({
        message: content,
        history: nextHistory,
      });

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: res.reply,
          mode: res.mode,
          model: res.model,
          timestamp: res.timestamp || new Date().toISOString(),
        },
      ]);

      if (res.contextSummary) {
        setStatus((prev) => (prev ? { ...prev, workspaceStats: res.contextSummary } : prev));
      }
    } catch (err) {
      toast.error(err.message);
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          content: `**Unable to complete request:** ${err.message}`,
          mode: 'error',
          model: 'Error',
          timestamp: new Date().toISOString(),
        },
      ]);
    } finally {
      setSending(false);
      textareaRef.current?.focus();
    }
  };

  const handleCopy = async (id, text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      toast.success('Copied to clipboard');
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      toast.error('Unable to copy');
    }
  };

  const handleNewChat = () => {
    setMessages([]);
    setInput('');
    textareaRef.current?.focus();
  };

  const stats = status?.workspaceStats;
  const geminiLive = Boolean(status?.geminiConfigured);
  const firstName = user?.name?.split(' ')[0] || 'there';
  const hasConversation = messages.length > 0;

  const renderComposer = (placeholder) => (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        sendMessage();
      }}
      className="w-full bg-white border border-slate-200/90 rounded-[28px] shadow-[0_4px_24px_rgba(15,23,42,0.06)] focus-within:border-[#1A73E8]/60 focus-within:shadow-[0_6px_28px_rgba(26,115,232,0.12)] transition-all px-4 py-2.5 flex items-end gap-3"
    >
      <textarea
        ref={textareaRef}
        rows={1}
        value={input}
        onChange={(e) => setInput(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            sendMessage();
          }
        }}
        placeholder={placeholder}
        className="composer-input flex-1 max-h-40 bg-transparent border-0 focus:outline-none focus:ring-0 py-2 px-1.5 text-[15px] text-slate-900 placeholder:text-slate-400 resize-none leading-relaxed"
      />
      <button
        type="submit"
        disabled={!input.trim() || sending}
        aria-label="Send message"
        className="w-10 h-10 rounded-full bg-[#1A73E8] hover:bg-[#1557B0] disabled:bg-slate-200 disabled:text-slate-400 text-white flex items-center justify-center shrink-0 transition-all shadow-xs"
      >
        <ArrowUp className="w-5 h-5" />
      </button>
    </form>
  );

  return (
    <div className="flex flex-col h-[calc(100vh-7.25rem)] min-h-[540px] relative">
      {/* Minimal Calm Top Bar */}
      <div className="flex items-center justify-between gap-3 pb-4 shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#E8F0FE] border border-[#D2E3FC] flex items-center justify-center shrink-0">
            <MessageSquareText className="w-4 h-4 text-[#1A73E8]" />
          </div>
          <span className="text-base font-semibold tracking-tight text-slate-900">
            Workspace Assistant
          </span>
          <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-white border border-slate-200 text-slate-500">
            <span
              className={`w-1.5 h-1.5 rounded-full ${geminiLive ? 'bg-[#34A853]' : 'bg-[#4285F4]'}`}
            />
            {geminiLive ? 'Connected' : 'Live DB Mode'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {hasConversation && (
            <button
              type="button"
              onClick={handleNewChat}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-white border border-slate-200 text-slate-600 hover:text-slate-900 hover:border-slate-300 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              New chat
            </button>
          )}
          <button
            type="button"
            onClick={() => setContextOpen(true)}
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium bg-white border border-slate-200 text-slate-600 hover:text-[#1A73E8] hover:border-[#D2E3FC] transition-colors"
          >
            <Database className="w-3.5 h-3.5 text-[#1A73E8]" />
            <span>
              {stats ? `${stats.totalProjects} projects · ${stats.avgHealthScore}% health` : 'Workspace context'}
            </span>
          </button>
        </div>
      </div>

      {/* Main Open Canvas */}
      {!hasConversation ? (
        <div className="flex-1 flex flex-col items-center justify-center px-2 sm:px-6 pb-12">
          <div className="w-full max-w-2xl mx-auto space-y-8">
            {/* Clean Editorial Greeting */}
            <div className="space-y-2 text-left sm:text-center">
              <p className="text-sm font-medium text-slate-500">Hello, {firstName}</p>
              <h1 className="text-3xl sm:text-[38px] font-semibold tracking-tight leading-tight text-slate-900">
                What would you like to review today?
              </h1>
              <p className="text-sm sm:text-[15px] text-slate-500">
                Ask about your projects, sprint tasks, critical bugs, or team workload.
              </p>
            </div>

            {/* Centered Floating Pill Input */}
            {renderComposer('Ask Workspace Assistant...')}

            {/* Minimal Single-Row Suggestion Pills */}
            <div className="flex flex-wrap items-center justify-start sm:justify-center gap-2.5">
              {SUGGESTION_PILLS.map(({ icon: Icon, color, label, prompt }) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => sendMessage(prompt)}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white border border-slate-200/90 hover:border-[#D2E3FC] hover:bg-[#E8F0FE]/50 text-xs sm:text-[13px] font-medium text-slate-700 hover:text-slate-900 transition-all shadow-2xs"
                >
                  <Icon className={`w-3.5 h-3.5 ${color} shrink-0`} />
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* Open Airy Reading Thread */}
          <div className="flex-1 overflow-y-auto px-2 sm:px-4 pb-8">
            <div className="max-w-3xl mx-auto space-y-8 pt-2">
              {messages.map((msg) => {
                const isUser = msg.role === 'user';

                if (isUser) {
                  return (
                    <div key={msg.id} className="flex justify-end">
                      <div className="max-w-[80%] rounded-3xl rounded-tr-md bg-[#E8F0FE] px-5 py-3 text-[15px] leading-relaxed text-slate-900 whitespace-pre-line">
                        {msg.content}
                      </div>
                    </div>
                  );
                }

                return (
                  <div key={msg.id} className="flex items-start gap-3.5 group">
                    <div className="w-7 h-7 rounded-lg bg-[#E8F0FE] border border-[#D2E3FC] flex items-center justify-center shrink-0 mt-0.5">
                      <MessageSquareText className="w-3.5 h-3.5 text-[#1A73E8]" />
                    </div>
                    <div className="flex-1 min-w-0 space-y-3">
                      <MarkdownMessage content={msg.content} />

                      {/* Calm Subtle Action Bar */}
                      <div className="flex items-center gap-3 pt-1 text-xs text-slate-400">
                        <button
                          type="button"
                          onClick={() => handleCopy(msg.id, msg.content)}
                          className="inline-flex items-center gap-1.5 px-2 py-1 -ml-2 rounded-lg hover:bg-slate-100 hover:text-slate-700 transition-colors"
                        >
                          {copiedId === msg.id ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-[#34A853]" />
                              <span className="text-[#34A853] font-medium">Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          disabled={sending}
                          onClick={() => {
                            const lastUser = [...messages]
                              .reverse()
                              .find((m) => m.role === 'user');
                            if (lastUser) sendMessage(lastUser.content);
                          }}
                          className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg hover:bg-slate-100 hover:text-slate-700 transition-colors disabled:opacity-50"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Retry</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}

              {/* Clean Minimal Thinking Indicator */}
              {sending && (
                <div className="flex items-center gap-3.5">
                  <div className="w-7 h-7 rounded-lg bg-[#E8F0FE] border border-[#D2E3FC] flex items-center justify-center shrink-0">
                    <MessageSquareText className="w-3.5 h-3.5 text-[#1A73E8]" />
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-slate-400 animate-pulse" />
                    <span className="w-1.5 h-1.5 rounded-full bg-slate-400 animate-pulse [animation-delay:150ms]" />
                    <span className="w-1.5 h-1.5 rounded-full bg-slate-400 animate-pulse [animation-delay:300ms]" />
                    <span className="text-xs text-slate-400 ml-1.5">Reviewing workspace data...</span>
                  </div>
                </div>
              )}

              <div ref={bottomRef} />
            </div>
          </div>

          {/* Sticky Bottom Pill Composer */}
          <div className="pt-3 shrink-0">
            <div className="max-w-3xl mx-auto space-y-2">
              {renderComposer('Ask a follow-up...')}
              <p className="text-center text-[11px] text-slate-400">
                Grounded in your authorized MongoDB workspace · Enter to send
              </p>
            </div>
          </div>
        </>
      )}

      {/* Clean On-Demand Slide-Over Workspace Context Panel */}
      {contextOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/30 backdrop-blur-[1px]"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setContextOpen(false);
          }}
        >
          <aside className="animate-drawer-in w-full max-w-sm bg-white h-full border-l border-slate-200 shadow-2xl flex flex-col">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Database className="w-4 h-4 text-[#1A73E8]" />
                <h2 className="text-sm font-semibold text-slate-900">Workspace Context</h2>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={loadStatus}
                  disabled={loadingStatus}
                  aria-label="Refresh workspace context"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                >
                  <RefreshCw className={`w-4 h-4 ${loadingStatus ? 'animate-spin' : ''}`} />
                </button>
                <button
                  type="button"
                  onClick={() => setContextOpen(false)}
                  aria-label="Close context panel"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-6">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-slate-50 border border-slate-100 p-3.5">
                  <p className="text-[11px] text-slate-500">Projects</p>
                  <p className="text-xl font-bold text-slate-900 tabular-nums mt-0.5">
                    {stats?.totalProjects ?? '—'}
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-100 p-3.5">
                  <p className="text-[11px] text-slate-500">Avg Health</p>
                  <p className="text-xl font-bold text-[#34A853] tabular-nums mt-0.5">
                    {stats ? `${stats.avgHealthScore}/100` : '—'}
                  </p>
                </div>
                <div className="rounded-xl bg-amber-50/70 border border-amber-100 p-3.5">
                  <p className="text-[11px] text-amber-700">Overdue Tasks</p>
                  <p className="text-xl font-bold text-amber-800 tabular-nums mt-0.5">
                    {stats?.overdueTasks ?? '—'}
                  </p>
                </div>
                <div className="rounded-xl bg-red-50/70 border border-red-100 p-3.5">
                  <p className="text-[11px] text-red-700">Critical Bugs</p>
                  <p className="text-xl font-bold text-red-800 tabular-nums mt-0.5">
                    {stats?.criticalOpenBugs ?? '—'}
                  </p>
                </div>
              </div>

              {(status?.projects || []).length > 0 && (
                <div className="space-y-2.5">
                  <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                    Quick Project Analysis
                  </p>
                  {status.projects.map((proj) => (
                    <button
                      key={proj.name}
                      type="button"
                      disabled={sending}
                      onClick={() =>
                        sendMessage(
                          `Analyze "${proj.name}" (health ${proj.healthScore}/100), summarize its current risks, and suggest 3 concrete next steps.`
                        )
                      }
                      className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border border-slate-200 hover:border-[#1A73E8]/50 hover:bg-[#E8F0FE]/40 transition-all text-left"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-900 truncate">{proj.name}</p>
                        <p className="text-[11px] text-slate-500">
                          {proj.progressPct}% done · {proj.openBugs} open bugs
                        </p>
                      </div>
                      <Badge value={proj.healthStatus}>{proj.healthScore}</Badge>
                    </button>
                  ))}
                </div>
              )}

              <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200/80 text-xs text-emerald-800 leading-relaxed">
                <ShieldCheck className="w-4 h-4 text-[#34A853] shrink-0 mt-0.5" />
                <span>
                  Scoped strictly to your <strong>{user?.role}</strong> permissions. Private
                  projects you don&apos;t belong to are never shared.
                </span>
              </div>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
