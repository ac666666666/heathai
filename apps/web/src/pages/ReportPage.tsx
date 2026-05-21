import {
  Stethoscope, FileUp, FlaskConical, ShieldAlert, LibraryBig, BrainCircuit,
  Activity, ScanEye, User, History, Download, Trash2, Sparkles,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { analyzeReport, getSampleText } from '../api/analyze';
import { IndicatorList } from '../components/IndicatorList';
import { ProgressSteps } from '../components/ProgressSteps';
import { MarkdownView } from '../components/MarkdownView';
import type { Indicator } from '../types';

const STEPS = [
  { key: 'parse', label: '解析文件', icon: FileUp },
  { key: 'detect', label: '识别类型', icon: ScanEye },
  { key: 'extract', label: '提取指标', icon: FlaskConical },
  { key: 'risk', label: '风险分级', icon: ShieldAlert },
  { key: 'retrieve', label: '检索知识库', icon: LibraryBig },
  { key: 'generate', label: 'AI 解读', icon: BrainCircuit },
];

const REPORT_TYPE_LABELS: Record<string, string> = {
  blood_routine: '血常规',
  biochemistry: '生化检查',
  urinalysis: '尿常规',
  imaging: '影像报告',
};

type Gender = 'male' | 'female' | 'unknown';
type AgeGroup = 'child' | 'adult' | 'elderly' | 'unknown';

interface HistoryEntry {
  id: string;
  createdAt: number;
  reportType: string;
  risk: string;
  indicators: Indicator[];
  answer: string;
  profile: { gender: Gender; ageGroup: AgeGroup };
}

const HISTORY_KEY = 'health-ai:history';
const PROFILE_KEY = 'health-ai:profile';
const HISTORY_LIMIT = 5;

function loadHistory(): HistoryEntry[] {
  try {
    return JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
  } catch {
    return [];
  }
}

function saveHistory(list: HistoryEntry[]) {
  localStorage.setItem(HISTORY_KEY, JSON.stringify(list.slice(0, HISTORY_LIMIT)));
}

export function ReportPage() {
  const [indicators, setIndicators] = useState<Indicator[]>([]);
  const [risk, setRisk] = useState<string>('');
  const [answer, setAnswer] = useState<string>('');
  const [currentStep, setCurrentStep] = useState<string | null>(null);
  const [doneSteps, setDoneSteps] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);
  const [reportType, setReportType] = useState<string>('');
  const [selectedTypeOverride, setSelectedTypeOverride] = useState<string>('auto');

  const [gender, setGender] = useState<Gender>('unknown');
  const [ageGroup, setAgeGroup] = useState<AgeGroup>('adult');

  const [history, setHistory] = useState<HistoryEntry[]>(() => loadHistory());

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(PROFILE_KEY) || '{}');
      if (saved.gender) setGender(saved.gender);
      if (saved.ageGroup) setAgeGroup(saved.ageGroup);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    localStorage.setItem(PROFILE_KEY, JSON.stringify({ gender, ageGroup }));
  }, [gender, ageGroup]);

  const reset = () => {
    setIndicators([]);
    setRisk('');
    setAnswer('');
    setCurrentStep(null);
    setDoneSteps(new Set());
    setReportType('');
  };

  const persistResult = (entry: Omit<HistoryEntry, 'id' | 'createdAt'>) => {
    const newEntry: HistoryEntry = {
      ...entry,
      id: `${Date.now()}`,
      createdAt: Date.now(),
    };
    const next = [newEntry, ...history].slice(0, HISTORY_LIMIT);
    setHistory(next);
    saveHistory(next);
  };

  const handleAnalyze = async (input: File | string) => {
    reset();
    setLoading(true);

    let finalAnswer = '';
    let finalIndicators: Indicator[] = [];
    let finalRisk = '';
    let finalType = '';

    try {
      await analyzeReport(input, (event, data) => {
        if (event === 'progress') {
          setCurrentStep(data.step);
          setDoneSteps((prev) => {
            const next = new Set(prev);
            const idx = STEPS.findIndex((s) => s.key === data.step);
            STEPS.slice(0, idx).forEach((s) => next.add(s.key));
            return next;
          });
        } else if (event === 'reportType') {
          setReportType(data.reportType);
          finalType = data.reportType;
        } else if (event === 'indicators') {
          setIndicators(data.indicators || []);
          finalIndicators = data.indicators || [];
        } else if (event === 'risk') {
          setRisk(data.level);
          finalRisk = data.level;
        } else if (event === 'answer') {
          setAnswer(data.content);
          finalAnswer = data.content;
        } else if (event === 'done') {
          setDoneSteps(new Set(STEPS.map((s) => s.key)));
          setCurrentStep(null);
          if (finalAnswer) {
            persistResult({
              reportType: finalType,
              risk: finalRisk,
              indicators: finalIndicators,
              answer: finalAnswer,
              profile: { gender, ageGroup },
            });
          }
        } else if (event === 'error') {
          alert(`错误: ${data.message}`);
        }
      }, {
        reportType: selectedTypeOverride,
        gender,
        ageGroup,
      });
    } catch (err: any) {
      alert(`请求失败: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleAnalyze(file);
  };

  const handleExport = () => {
    if (!answer) return;
    const profileLabel = `${gender === 'male' ? '男' : gender === 'female' ? '女' : '未知'} / ${
      { child: '儿童', adult: '成人', elderly: '老年', unknown: '未知' }[ageGroup]
    }`;
    const md = `# 体检报告解读\n\n- 时间：${new Date().toLocaleString()}\n- 报告类型：${
      REPORT_TYPE_LABELS[reportType] || '-'
    }\n- 用户画像：${profileLabel}\n- 风险等级：${risk}\n\n---\n\n${answer}\n`;
    const blob = new Blob([md], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `health-report-${Date.now()}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const restoreFromHistory = (entry: HistoryEntry) => {
    setIndicators(entry.indicators);
    setRisk(entry.risk);
    setAnswer(entry.answer);
    setReportType(entry.reportType);
    setGender(entry.profile.gender);
    setAgeGroup(entry.profile.ageGroup);
    setDoneSteps(new Set(STEPS.map((s) => s.key)));
    setCurrentStep(null);
  };

  const clearHistory = () => {
    if (confirm('确认清空全部历史记录吗？')) {
      setHistory([]);
      saveHistory([]);
    }
  };

  const stepStatuses = STEPS.map((s) => ({
    ...s,
    status: (doneSteps.has(s.key) ? 'done' : currentStep === s.key ? 'doing' : 'pending') as 'done' | 'doing' | 'pending',
  }));

  const riskConfig: Record<string, { ring: string; bg: string; text: string; label: string; icon: typeof Activity; tone: string }> = {
    low: {
      ring: 'ring-accent-200',
      bg: 'bg-gradient-to-br from-accent-50 to-white',
      text: 'text-accent-700',
      label: '低风险',
      icon: Activity,
      tone: 'from-accent-500 to-accent-700',
    },
    medium: {
      ring: 'ring-amber-200',
      bg: 'bg-gradient-to-br from-amber-50 to-white',
      text: 'text-amber-700',
      label: '中等风险',
      icon: ShieldAlert,
      tone: 'from-amber-400 to-amber-600',
    },
    high: {
      ring: 'ring-red-200',
      bg: 'bg-gradient-to-br from-red-50 to-white',
      text: 'text-red-700',
      label: '高风险',
      icon: ShieldAlert,
      tone: 'from-red-400 to-red-600',
    },
    unknown: {
      ring: 'ring-border',
      bg: 'bg-surface-muted',
      text: 'text-foreground-muted',
      label: '不适用',
      icon: Activity,
      tone: 'from-slate-300 to-slate-400',
    },
  };
  const cfg = riskConfig[risk] ?? riskConfig.unknown;
  const RiskIcon = cfg.icon;

  const selectClass =
    'w-full px-3.5 py-2.5 bg-white/70 border border-border rounded-xl text-sm text-foreground font-medium ' +
    'focus:outline-none focus:ring-[3px] focus:ring-primary/25 focus:border-primary-300 ' +
    'hover:border-primary-200 transition-all duration-200 cursor-pointer';

  return (
    <div className="space-y-5">
      {/* HERO BANNER */}
      <section className="relative overflow-hidden rounded-3xl border border-border bg-gradient-hero shadow-card">
        <div className="absolute inset-0 bg-white/40 backdrop-blur-[2px]" aria-hidden />
        <div className="relative px-6 sm:px-8 py-7 sm:py-8 flex items-center justify-between gap-6">
          <div>
            <span className="eyebrow mb-2.5">
              <Sparkles className="w-3 h-3" />
              Clinical Intelligence · Powered by AI
            </span>
            <h2 className="font-heading text-2xl sm:text-[28px] font-bold tracking-tightest text-foreground mt-1">
              <span className="text-gradient-primary">智能解读</span>，让体检报告一目了然
            </h2>
            <p className="text-sm text-foreground-muted mt-2 max-w-xl leading-relaxed">
              融合医学知识库与大模型推理，按性别、年龄给出差异化参考范围与个性化建议。
            </p>
          </div>
          <div className="hidden md:flex flex-col items-end gap-2">
            <div className="chip chip-primary">
              <Activity className="w-3 h-3" />
              {gender === 'male' ? '男性' : gender === 'female' ? '女性' : '未指定性别'} · {
                { child: '儿童', adult: '成人', elderly: '老年', unknown: '未指定年龄' }[ageGroup]
              }
            </div>
            <div className="chip chip-muted">
              <ScanEye className="w-3 h-3" />
              {selectedTypeOverride === 'auto' ? '自动检测类型' : (REPORT_TYPE_LABELS[selectedTypeOverride] || selectedTypeOverride)}
            </div>
          </div>
        </div>
      </section>

      {/* MAIN GRID */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Sidebar */}
        <aside className="lg:col-span-1 space-y-4">
          {/* Profile */}
          <section className="card-padded">
            <div className="flex items-center justify-between mb-3.5">
              <h3 className="font-heading font-semibold text-foreground flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-primary-50 flex items-center justify-center">
                  <User className="w-3.5 h-3.5 text-primary-700" />
                </div>
                用户画像
              </h3>
            </div>
            <p className="text-[11px] text-foreground-muted mb-2.5 leading-relaxed">
              用于精准化参考范围与个性化建议
            </p>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value as Gender)}
                disabled={loading}
                className={selectClass}
                style={{ minHeight: '44px' }}
              >
                <option value="unknown">未指定性别</option>
                <option value="male">男性</option>
                <option value="female">女性</option>
              </select>
              <select
                value={ageGroup}
                onChange={(e) => setAgeGroup(e.target.value as AgeGroup)}
                disabled={loading}
                className={selectClass}
                style={{ minHeight: '44px' }}
              >
                <option value="unknown">未指定年龄</option>
                <option value="child">儿童 (&lt;14)</option>
                <option value="adult">成人 (14-65)</option>
                <option value="elderly">老年 (&gt;65)</option>
              </select>
            </div>
          </section>

          {/* Report type */}
          <section className="card-padded">
            <h3 className="font-heading font-semibold text-foreground mb-3 flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-primary-50 flex items-center justify-center">
                <ScanEye className="w-3.5 h-3.5 text-primary-700" />
              </div>
              报告类型
            </h3>
            <select
              value={selectedTypeOverride}
              onChange={(e) => setSelectedTypeOverride(e.target.value)}
              disabled={loading}
              className={selectClass}
              style={{ minHeight: '44px' }}
            >
              <option value="auto">自动检测</option>
              <option value="blood_routine">血常规</option>
              <option value="biochemistry">生化检查</option>
              <option value="urinalysis">尿常规</option>
              <option value="imaging">影像报告 (CT/MRI/X光)</option>
            </select>
          </section>

          {/* Upload */}
          <section className="card-padded">
            <h3 className="font-heading font-semibold text-foreground mb-3 flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-primary-50 flex items-center justify-center">
                <FileUp className="w-3.5 h-3.5 text-primary-700" />
              </div>
              上传报告
            </h3>

            {/* Dropzone-like upload */}
            <label className="relative block cursor-pointer group">
              <div className="rounded-2xl border-2 border-dashed border-primary-200 bg-primary-50/40 hover:bg-primary-50 hover:border-primary-300 transition-all duration-300 p-5 text-center">
                <div className="w-11 h-11 mx-auto mb-2.5 rounded-2xl bg-white shadow-card flex items-center justify-center group-hover:scale-105 transition-transform">
                  <FileUp className="w-5 h-5 text-primary-700" />
                </div>
                <p className="text-sm font-medium text-foreground">
                  点击上传或拖拽文件
                </p>
                <p className="text-[11px] text-foreground-muted mt-1">
                  支持 PDF · JPG · PNG · WebP
                </p>
              </div>
              <input
                type="file"
                accept=".pdf,image/jpeg,image/png,image/webp"
                onChange={handleFileUpload}
                disabled={loading}
                className="absolute inset-0 opacity-0 cursor-pointer disabled:cursor-not-allowed"
              />
            </label>

            <div className="my-3.5 flex items-center gap-3">
              <span className="flex-1 hr-soft" />
              <span className="text-[10.5px] text-foreground-subtle font-medium tracking-widest uppercase">或</span>
              <span className="flex-1 hr-soft" />
            </div>

            <button
              onClick={() => handleAnalyze(getSampleText())}
              disabled={loading}
              className="btn-secondary w-full"
            >
              <FlaskConical className="w-4 h-4" />
              使用示例数据演示
            </button>
          </section>

          {/* Detected type tag */}
          {reportType && (
            <section className="rounded-2xl border border-primary-200 bg-primary-50/70 px-4 py-3 animate-slide-up shadow-card">
              <div className="flex items-center gap-2">
                <ScanEye className="w-3.5 h-3.5 text-primary-700" />
                <span className="text-[11px] uppercase tracking-widest text-primary-700 font-semibold">
                  Detected · {REPORT_TYPE_LABELS[reportType] || reportType}
                </span>
              </div>
            </section>
          )}

          {/* Progress */}
          {(loading || doneSteps.size > 0) && (
            <section className="card-padded animate-fade-in">
              <h3 className="font-heading font-semibold text-foreground mb-3 flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-primary-50 flex items-center justify-center">
                  <Activity className="w-3.5 h-3.5 text-primary-700" />
                </div>
                分析进度
              </h3>
              <ProgressSteps steps={stepStatuses} />
            </section>
          )}

          {/* Risk */}
          {risk && (
            <section className={`relative overflow-hidden rounded-2xl border border-border ${cfg.bg} px-5 py-4 animate-slide-up shadow-card`}>
              <div className={`absolute -right-6 -top-6 w-24 h-24 rounded-full bg-gradient-to-br ${cfg.tone} opacity-15 blur-xl`} aria-hidden />
              <div className="relative">
                <div className="eyebrow mb-1.5">
                  <RiskIcon className={`w-3 h-3 ${cfg.text}`} />
                  Risk Level
                </div>
                <p className={`metric-display text-3xl font-extrabold ${cfg.text} mt-0.5`}>
                  {cfg.label}
                </p>
              </div>
            </section>
          )}

          {/* History */}
          {history.length > 0 && (
            <section className="card-padded animate-fade-in">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-heading font-semibold text-foreground flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-primary-50 flex items-center justify-center">
                    <History className="w-3.5 h-3.5 text-primary-700" />
                  </div>
                  历史记录
                </h3>
                <button
                  onClick={clearHistory}
                  className="btn-ghost hover:!text-red-600 hover:!bg-red-50"
                  aria-label="清空历史"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  清空
                </button>
              </div>
              <ul className="space-y-1.5">
                {history.map((h) => (
                  <li key={h.id}>
                    <button
                      onClick={() => restoreFromHistory(h)}
                      className="w-full text-left px-3 py-2.5 rounded-xl border border-transparent
                        hover:border-primary-100 hover:bg-primary-50/60 transition-all duration-200 group"
                    >
                      <div className="text-xs text-foreground font-medium flex items-center gap-2">
                        <span className="w-1.5 h-1.5 rounded-full bg-primary-300 group-hover:bg-primary-600 transition-colors" />
                        {REPORT_TYPE_LABELS[h.reportType] || h.reportType || '体检报告'}
                        <span className="chip chip-muted !py-0 !px-1.5 ml-auto">{h.risk || '—'}</span>
                      </div>
                      <div className="text-[10.5px] text-foreground-subtle mt-1 ml-3.5">
                        {new Date(h.createdAt).toLocaleString()}
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </aside>

        {/* Main Content */}
        <section className="lg:col-span-2 space-y-5">
          {indicators.length > 0 && reportType !== 'imaging' && (
            <div className="card-padded animate-fade-in">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-gradient-primary flex items-center justify-center shadow-card">
                    <FlaskConical className="w-4 h-4 text-white" />
                  </div>
                  <div>
                    <h2 className="font-heading font-semibold text-foreground">指标摘要</h2>
                    <p className="text-[11px] text-foreground-muted tracking-wide">
                      共 {indicators.length} 项 · 已对照参考范围标注
                    </p>
                  </div>
                </div>
              </div>
              <IndicatorList indicators={indicators} />
            </div>
          )}

          {reportType === 'imaging' && (
            <div className="card-padded animate-fade-in">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-primary-50 flex items-center justify-center flex-shrink-0">
                  <ScanEye className="w-4 h-4 text-primary-700" />
                </div>
                <div>
                  <h3 className="font-heading font-semibold text-foreground mb-0.5">影像报告</h3>
                  <p className="text-sm text-foreground-muted">
                    影像报告不涉及结构化指标，已直接基于原文进行解读
                  </p>
                </div>
              </div>
            </div>
          )}

          {answer ? (
            <article className="card-padded animate-slide-up">
              <div className="flex items-center justify-between mb-5 pb-4 border-b border-border/60">
                <div className="flex items-center gap-3">
                  <div className="relative w-10 h-10 rounded-xl bg-gradient-primary flex items-center justify-center shadow-card">
                    <BrainCircuit className="w-4.5 h-4.5 text-white" strokeWidth={2.2} />
                    <span className="absolute -right-0.5 -top-0.5 w-3 h-3 rounded-full bg-accent-500 ring-2 ring-white animate-pulse-soft" aria-hidden />
                  </div>
                  <div>
                    <h2 className="font-heading font-semibold text-foreground">AI 智能解读</h2>
                    <p className="text-[11px] text-foreground-muted tracking-wide">
                      已检索医学知识库 · 仅供参考
                    </p>
                  </div>
                </div>
                <button onClick={handleExport} className="btn-ghost border border-border hover:border-primary-200">
                  <Download className="w-3.5 h-3.5" />
                  导出 Markdown
                </button>
              </div>
              <MarkdownView content={answer} />
            </article>
          ) : !loading ? (
            <div className="relative overflow-hidden rounded-3xl border border-dashed border-primary-200 bg-white/50 backdrop-blur-md p-12 sm:p-16 text-center animate-fade-in">
              <div className="absolute inset-0 bg-gradient-hero opacity-50" aria-hidden />
              <div className="relative">
                <div className="w-16 h-16 mx-auto mb-5 rounded-2xl bg-gradient-primary flex items-center justify-center shadow-elevated ring-glow">
                  <Stethoscope className="w-7 h-7 text-white" strokeWidth={2.2} />
                </div>
                <h3 className="font-heading text-lg font-semibold text-foreground tracking-tightest">
                  开始你的健康解读之旅
                </h3>
                <p className="text-sm text-foreground-muted mt-2 max-w-md mx-auto leading-relaxed">
                  上传体检报告，或使用示例数据快速体验。AI 将自动识别报告类型并给出专业解读。
                </p>
                <div className="mt-5 flex flex-wrap justify-center gap-2">
                  <span className="chip chip-primary">血常规</span>
                  <span className="chip chip-success">生化检查</span>
                  <span className="chip chip-warn">尿常规</span>
                  <span className="chip chip-muted">影像报告</span>
                </div>
              </div>
            </div>
          ) : (
            <div className="card-padded animate-fade-in">
              <div className="space-y-3">
                <div className="shimmer-bar h-3 w-1/3" />
                <div className="shimmer-bar h-3 w-full" />
                <div className="shimmer-bar h-3 w-5/6" />
                <div className="shimmer-bar h-3 w-2/3" />
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
