import { useState, useRef, useEffect } from 'react';
import { Send, MessageCircleHeart, Sparkles } from 'lucide-react';
import { chatStream, type ChatMsg } from '../api/chat';
import { MarkdownView } from '../components/MarkdownView';
import type { ChatSource } from '../types';

interface UIMessage extends ChatMsg {
  sources?: ChatSource[];
}

export function ChatPage() {
  const [messages, setMessages] = useState<UIMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages]);

  const send = async () => {
    if (!input.trim() || loading) return;
    const userMsg: UIMessage = { role: 'user', content: input };
    const next = [...messages, userMsg, { role: 'assistant' as const, content: '' }];
    setMessages(next);
    setInput('');
    setLoading(true);

    try {
      await chatStream(
        next.filter((m) => m.role !== 'assistant' || m.content),
        (event, data) => {
          if (event === 'token') {
            setMessages((prev) => {
              const updated = [...prev];
              updated[updated.length - 1] = {
                ...updated[updated.length - 1],
                content: updated[updated.length - 1].content + data.content,
              };
              return updated;
            });
          } else if (event === 'sources') {
            setMessages((prev) => {
              const updated = [...prev];
              updated[updated.length - 1] = {
                ...updated[updated.length - 1],
                sources: data.sources,
              };
              return updated;
            });
          } else if (event === 'error') {
            setMessages((prev) => {
              const updated = [...prev];
              updated[updated.length - 1] = {
                role: 'assistant',
                content: `请求失败：${data.message}`,
              };
              return updated;
            });
          }
        }
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col bg-white rounded-2xl border border-border/60 shadow-card overflow-hidden" style={{ height: 'calc(100vh - 180px)' }}>
      {/* Chat header */}
      <div className="px-5 py-3 border-b border-border/40 bg-surface-background/50 flex items-center gap-2.5">
        <MessageCircleHeart className="w-4 h-4 text-primary" />
        <span className="text-sm font-medium text-foreground font-heading">健康问答</span>
      </div>

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-5 space-y-4">
        {messages.length === 0 && (
          <div className="text-center mt-16 animate-fade-in">
            <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-primary-50 flex items-center justify-center">
              <Sparkles className="w-7 h-7 text-primary/60" />
            </div>
            <p className="text-foreground font-heading font-medium mb-1">有什么健康问题想问我吗？</p>
            <p className="text-sm text-foreground-muted mb-5">我可以基于医学知识库为您提供参考建议</p>
            <div className="flex flex-wrap gap-2 justify-center">
              {['血压偏高怎么办', '熬夜伤肝吗', '空腹血糖 6.3 正常吗'].map((q) => (
                <button
                  key={q}
                  onClick={() => setInput(q)}
                  className="px-4 py-2 text-sm bg-surface-muted hover:bg-primary-50 hover:text-primary
                    rounded-xl text-foreground-muted font-medium
                    transition-all duration-200 border border-transparent hover:border-primary/20"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((m, i) => (
          <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'} animate-fade-in`}>
            <div
              className={`max-w-[80%] px-4 py-3 text-sm leading-relaxed ${
                m.role === 'user'
                  ? 'bg-primary text-white rounded-2xl rounded-br-lg'
                  : 'bg-surface-muted text-foreground rounded-2xl rounded-bl-lg'
              }`}
            >
              {m.role === 'user' ? (
                <p>{m.content}</p>
              ) : (
                <>
                  <MarkdownView content={m.content || '思考中...'} />
                  {m.sources && m.sources.length > 0 && (
                    <details className="mt-2.5 pt-2.5 border-t border-border/40">
                      <summary className="text-xs text-foreground-muted cursor-pointer hover:text-primary transition-colors font-medium">
                        引用了 {m.sources.length} 条医学资料
                      </summary>
                      <ul className="mt-2 space-y-1.5">
                        {m.sources.map((s, j) => (
                          <li key={j} className="text-xs text-foreground-muted bg-white/60 rounded-lg p-2">
                            <span className="font-medium text-foreground">{s.source}</span>
                            <span className="mx-1.5 text-border">|</span>
                            {s.snippet}...
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}
                </>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Input */}
      <div className="border-t border-border/40 p-4 bg-white/80 backdrop-blur-sm">
        <div className="flex gap-2.5">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && send()}
            disabled={loading}
            placeholder="输入健康相关问题..."
            className="flex-1 px-4 py-2.5 bg-surface-muted border border-border/60 rounded-xl
              text-sm text-foreground placeholder:text-foreground-muted/60
              focus:outline-none focus:ring-[3px] focus:ring-primary/20 focus:border-primary
              transition-all duration-200 disabled:opacity-50"
            style={{ minHeight: '44px' }}
          />
          <button
            onClick={send}
            disabled={loading || !input.trim()}
            className="btn-primary !px-4 flex items-center justify-center"
            aria-label="发送消息"
          >
            {loading ? (
              <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
