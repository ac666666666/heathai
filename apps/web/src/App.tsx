import { useState } from 'react';
import { Stethoscope, MessageCircleHeart, AlertTriangle } from 'lucide-react';
import { ReportPage } from './pages/ReportPage';
import { ChatPage } from './pages/ChatPage';

type Tab = 'report' | 'chat';

export function App() {
  const [tab, setTab] = useState<Tab>('report');

  return (
    <div className="min-h-screen flex flex-col bg-surface-background">
      {/* Header */}
      <header className="bg-white border-b border-border/60 sticky top-0 z-10 backdrop-blur-sm bg-white/95">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center shadow-card">
              <Stethoscope className="w-5 h-5 text-white" strokeWidth={2} />
            </div>
            <div>
              <h1 className="text-lg font-bold text-foreground font-heading tracking-tight">
                健康助手
              </h1>
              <p className="text-xs text-foreground-muted hidden sm:block">
                AI 体检报告解读 · 仅供参考，不构成医疗建议
              </p>
            </div>
          </div>

          <nav className="flex gap-1 bg-surface-muted rounded-xl p-1" role="tablist">
            <button
              role="tab"
              aria-selected={tab === 'report'}
              onClick={() => setTab('report')}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
                tab === 'report'
                  ? 'bg-white text-primary shadow-sm'
                  : 'text-foreground-muted hover:text-foreground'
              }`}
            >
              <Stethoscope className="w-4 h-4" />
              <span className="hidden sm:inline">报告解读</span>
            </button>
            <button
              role="tab"
              aria-selected={tab === 'chat'}
              onClick={() => setTab('chat')}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
                tab === 'chat'
                  ? 'bg-white text-primary shadow-sm'
                  : 'text-foreground-muted hover:text-foreground'
              }`}
            >
              <MessageCircleHeart className="w-4 h-4" />
              <span className="hidden sm:inline">健康问答</span>
            </button>
          </nav>
        </div>
      </header>

      {/* Main */}
      <main className="flex-1 p-4 sm:p-6 max-w-6xl mx-auto w-full">
        {tab === 'report' ? <ReportPage /> : <ChatPage />}
      </main>

      {/* Footer */}
      <footer className="bg-white/80 backdrop-blur-sm border-t border-border/40 px-6 py-3 text-center text-xs text-foreground-muted">
        <div className="flex items-center justify-center gap-2">
          <AlertTriangle className="w-3.5 h-3.5 text-accent" />
          <span>本产品提供的所有内容仅供健康参考，不能替代专业医生的诊断与治疗建议</span>
        </div>
      </footer>
    </div>
  );
}
