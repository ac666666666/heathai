import { useState } from 'react';
import { Stethoscope, MessageCircleHeart, AlertTriangle, ShieldCheck } from 'lucide-react';
import { ReportPage } from './pages/ReportPage';
import { ChatPage } from './pages/ChatPage';

type Tab = 'report' | 'chat';

export function App() {
  const [tab, setTab] = useState<Tab>('report');

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-20 border-b border-border/70 glass">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="relative w-11 h-11 rounded-2xl bg-gradient-primary flex items-center justify-center shadow-elevated">
              <span className="absolute inset-0 rounded-2xl ring-1 ring-white/30" aria-hidden />
              <Stethoscope className="w-5 h-5 text-white relative" strokeWidth={2.2} />
            </div>
            <div className="leading-tight">
              <div className="flex items-center gap-2">
                <h1 className="text-[17px] font-bold text-foreground font-heading tracking-tightest">
                  健康助手
                </h1>
                <span className="hidden sm:inline-flex items-center gap-1 chip chip-success">
                  <ShieldCheck className="w-3 h-3" />
                  Clinical AI
                </span>
              </div>
              <p className="text-[11px] text-foreground-muted tracking-wide hidden sm:block">
                AI 体检报告解读 · 仅供参考，不构成医疗建议
              </p>
            </div>
          </div>

          <nav
            className="flex gap-1 bg-white/70 backdrop-blur border border-border rounded-2xl p-1 shadow-card"
            role="tablist"
          >
            <button
              role="tab"
              aria-selected={tab === 'report'}
              onClick={() => setTab('report')}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all duration-300 ${
                tab === 'report'
                  ? 'bg-gradient-primary text-white shadow-card'
                  : 'text-foreground-muted hover:text-primary-700 hover:bg-primary-50'
              }`}
            >
              <Stethoscope className="w-4 h-4" />
              <span className="hidden sm:inline">报告解读</span>
            </button>
            <button
              role="tab"
              aria-selected={tab === 'chat'}
              onClick={() => setTab('chat')}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all duration-300 ${
                tab === 'chat'
                  ? 'bg-gradient-primary text-white shadow-card'
                  : 'text-foreground-muted hover:text-primary-700 hover:bg-primary-50'
              }`}
            >
              <MessageCircleHeart className="w-4 h-4" />
              <span className="hidden sm:inline">健康问答</span>
            </button>
          </nav>
        </div>
      </header>

      {/* Main */}
      <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto w-full">
        {tab === 'report' ? <ReportPage /> : <ChatPage />}
      </main>

      {/* Footer */}
      <footer className="border-t border-border/40 glass px-6 py-3 text-center text-[11px] text-foreground-muted tracking-wide">
        <div className="flex items-center justify-center gap-2">
          <AlertTriangle className="w-3.5 h-3.5 text-accent" />
          <span>本产品提供的所有内容仅供健康参考，不能替代专业医生的诊断与治疗建议</span>
        </div>
      </footer>
    </div>
  );
}
