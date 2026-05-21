import { useState, useRef, useEffect } from 'react';
import { Send, MessageCircleHeart, Sparkles, Bot, User as UserIcon, BookOpen, ShieldCheck } from 'lucide-react';
import { chatStream, type ChatMsg } from '../api/chat';
import { MarkdownView } from '../components/MarkdownView';
import type { ChatSource } from '../types';

interface UIMessage extends ChatMsg {
  sources?: ChatSource[];
}

const SUGGESTIONS = [
  '血压偏高怎么办',
  '熬夜伤肝吗',
  '空腹血糖 6.3 正常吗',
  '甘油三酯 2.5 严重吗',
];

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
    <div
      className="flex flex-col card overflow-hidden"
      style={{ height: 'calc(100vh - 180px)' }}
    >
      {/* Chat header */}
      <div className="px-5 py-3.5 border-b border-border/60 bg-white/70 backdrop-blur flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-primary flex items-center justify-center shadow-card">
            <MessageCircleHeart className="w-4 h-4 text-white" />
          </div>
          <div className="leading-tight">
            <div className="text-sm font-semibold text-foreground font-heading flex items-center gap-2">
              健康问答
              <span className="chip chip-success">
                <ShieldCheck className="w-3 h-3" />
                RAG
              </span>
            </div>
            <p className="text-[11px] text-foreground-muted tracking-wide mt-0.5">
              基于医学知识库 · 流式回答 · 仅供参考
            </p>
          </div>
        </div>
      </div>

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 sm:px-6 py-6 space-y-5">
        {messages.length === 0 && (
          <div className="text-center mt-10 sm:mt-16 animate-fade-in">
            <div className="relative w-16 h-16 mx-auto mb-5 rounded-2xl bg-gradient-primary flex items-center justify-center shadow-elevated ring-glow">
              <Sparkles className="w-7 h-7 text-white" />
            </div>
            <span className="eyebrow mb-2 inline-flex">
              <Sparkles className="w-3 h-3" />
              Ask Anything
            </span>
            <h2 className="font-heading text-xl sm:text-2xl font-bold tracking-tightest text-foreground mt-1">
              <span className="text-gradient-primary">有什么健康问题</span>想问我吗？
            </h2>
            <p className="text-sm text-foreground-muted mt-2 max-w-md mx-auto leading-relaxed">
              我会基于医学知识库为你提供专业、详尽的参考建议
            </p>
            <div className="flex flex-wrap gap-2 justify-center mt-6 max-w-md mx-auto">
              {SUGGESTIONS.map((q) => (
                <button
                  key={q}
                  onClick={() => setInput(q)}
                  className="px-3.5 py-2 text-sm font-medium rounded-xl
                    bg-white/70 backdrop-blur border border-border text-foreground
                    hover:border-primary-300 hover:bg-primary-50 hover:text-primary-700
                    transition-all duration-200 shadow-card hover:shadow-card-hover"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((m, i) => {
          const isUser = m.role === 'user';
          return (
            <div
              key={i}
              className={`flex gap-3 animate-fade-in ${isUser ? 'flex-row-reverse' : 'flex-row'}`}
            >
              <div
                className={`flex-shrink-0 w-9 h-9 rounded-xl flex items-center justify-center shadow-card ${
                  isUser
                    ? 'bg-white border border-border text-primary-700'
                    : 'bg-gradient-primary text-white'
                }`}
              >
                {isUser ? <UserIcon className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
              </div>
              <div className={`max-w-[78%] ${isUser ? 'text-right' : 'text-left'}`}>
                <div className="text-[10.5px] uppercase tracking-widest text-foreground-subtle font-semibold mb-1">
                  {isUser ? '你' : 'AI 健康助手'}
                </div>
                <div
                  className={`inline-block px-4 py-3 text-sm leading-relaxed shadow-card border ${
                    isUser
                      ? 'bg-gradient-primary text-white rounded-2xl rounded-tr-md border-transparent'
                      : 'bg-white text-foreground rounded-2xl rounded-tl-md border-border'
                  }`}
                >
                  {isUser ? (
                    <p className="whitespace-pre-wrap">{m.content}</p>
                  ) : (
                    <>
                      {m.content ? (
                        <MarkdownView content={m.content} />
                      ) : (
                        <div className="flex items-center gap-1.5 text-foreground-muted">
                          <span className="w-1.5 h-1.5 rounded-full bg-primary-400 animate-pulse" />
                          <span className="w-1.5 h-1.5 rounded-full bg-primary-400 animate-pulse" style={{ animationDelay: '120ms' }} />
                          <span className="w-1.5 h-1.5 rounded-full bg-primary-400 animate-pulse" style={{ animationDelay: '240ms' }} />
                          <span className="ml-1 text-xs">检索医学知识库中…</span>
                        </div>
                      )}
                      {m.sources && m.sources.length > 0 && (
                        <details className="mt-3 pt-3 border-t border-border/60">
                          <summary className="text-xs text-primary-700 cursor-pointer hover:text-primary-800 transition-colors font-medium flex items-center gap-1.5 select-none">
                            <BookOpen className="w-3.5 h-3.5" />
                            引用了 {m.sources.length} 条医学资料
                          </summary>
                          <ul className="mt-2.5 space-y-1.5">
                            {m.sources.map((s, j) => (
                              <li
                                key={j}
                                className="text-xs text-foreground-muted bg-primary-50/60 border border-primary-100/60 rounded-lg p-2.5"
                              >
                                <div className="flex items-center gap-1.5 text-primary-700 font-semibold mb-0.5">
                                  <span className="w-1 h-1 rounded-full bg-primary-500" />
                                  {s.source}
                                </div>
                                <p className="leading-relaxed">{s.snippet}…</p>
                              </li>
                            ))}
                          </ul>
                        </details>
                      )}
                    </>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Input */}
      <div className="border-t border-border/60 bg-white/80 backdrop-blur p-3.5 sm:p-4">
        <div className="flex gap-2.5">
          <div className="relative flex-1">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && send()}
              disabled={loading}
              placeholder="输入健康相关问题…"
              className="w-full pl-4 pr-4 py-3 bg-white border border-border rounded-2xl
                text-sm text-foreground placeholder:text-foreground-subtle
                focus:outline-none focus:ring-[3px] focus:ring-primary/25 focus:border-primary-300
                hover:border-primary-200
                transition-all duration-200 disabled:opacity-50 shadow-card"
              style={{ minHeight: '48px' }}
            />
          </div>
          <button
            onClick={send}
            disabled={loading || !input.trim()}
            className="btn-primary !px-5"
            aria-label="发送消息"
          >
            {loading ? (
              <div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
            ) : (
              <>
                <Send className="w-4 h-4" />
                <span className="hidden sm:inline">发送</span>
              </>
            )}
          </button>
        </div>
        <p className="text-[10.5px] text-foreground-subtle text-center mt-2 tracking-wide">
          回答仅供参考，请以执业医师诊断为准
        </p>
      </div>
    </div>
  );
}
