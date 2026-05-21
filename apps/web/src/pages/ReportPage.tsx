import { Stethoscope, FileUp, FlaskConical, ShieldAlert, LibraryBig, BrainCircuit, Activity, ScanEye } from 'lucide-react';
import { useState } from 'react';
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

export function ReportPage() {
  const [indicators, setIndicators] = useState<Indicator[]>([]);
  const [risk, setRisk] = useState<string>('');
  const [answer, setAnswer] = useState<string>('');
  const [currentStep, setCurrentStep] = useState<string | null>(null);
  const [doneSteps, setDoneSteps] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);
  const [reportType, setReportType] = useState<string>('');
  const [selectedTypeOverride, setSelectedTypeOverride] = useState<string>('auto');

  const reset = () => {
    setIndicators([]);
    setRisk('');
    setAnswer('');
    setCurrentStep(null);
    setDoneSteps(new Set());
    setReportType('');
  };

  const handleAnalyze = async (input: File | string) => {
    reset();
    setLoading(true);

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
        } else if (event === 'indicators') {
          setIndicators(data.indicators || []);
        } else if (event === 'risk') {
          setRisk(data.level);
        } else if (event === 'answer') {
          setAnswer(data.content);
        } else if (event === 'done') {
          setDoneSteps(new Set(STEPS.map((s) => s.key)));
          setCurrentStep(null);
        } else if (event === 'error') {
          alert(`错误: ${data.message}`);
        }
      }, selectedTypeOverride);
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

  const stepStatuses = STEPS.map((s) => ({
    ...s,
    status: (doneSteps.has(s.key) ? 'done' : currentStep === s.key ? 'doing' : 'pending') as 'done' | 'doing' | 'pending',
  }));

  const riskConfig = {
    low: { bg: 'bg-accent-50 border-accent-200', text: 'text-accent-700', label: '低风险', icon: Activity },
    medium: { bg: 'bg-amber-50 border-amber-200', text: 'text-amber-700', label: '中等风险', icon: ShieldAlert },
    high: { bg: 'bg-red-50 border-red-200', text: 'text-red-700', label: '高风险', icon: ShieldAlert },
    unknown: { bg: 'bg-surface-muted border-border', text: 'text-foreground-muted', label: '不适用', icon: Activity },
  }[risk] ?? { bg: 'bg-surface-muted border-border', text: 'text-foreground-muted', label: '未知', icon: Activity };

  const RiskIcon = riskConfig.icon;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Sidebar */}
      <aside className="lg:col-span-1 space-y-4">
        {/* Report Type Selector */}
        <section className="card-padded">
          <h2 className="font-heading font-semibold text-foreground mb-3 flex items-center gap-2">
            <ScanEye className="w-5 h-5 text-primary" />
            报告类型
          </h2>
          <select
            value={selectedTypeOverride}
            onChange={(e) => setSelectedTypeOverride(e.target.value)}
            disabled={loading}
            className="w-full px-3 py-2.5 bg-surface-muted border border-border/60 rounded-xl
              text-sm text-foreground focus:outline-none focus:ring-[3px] focus:ring-primary/20
              focus:border-primary transition-all duration-200 cursor-pointer"
            style={{ minHeight: '44px' }}
          >
            <option value="auto">自动检测</option>
            <option value="blood_routine">血常规</option>
            <option value="biochemistry">生化检查</option>
            <option value="urinalysis">尿常规</option>
            <option value="imaging">影像报告 (CT/MRI/X光)</option>
          </select>
        </section>

        {/* Upload Card */}
        <section className="card-padded">
          <h2 className="font-heading font-semibold text-foreground mb-4 flex items-center gap-2">
            <FileUp className="w-5 h-5 text-primary" />
            上传报告
          </h2>
          <label className="block">
            <span className="block text-sm text-foreground-muted mb-2">
              支持 PDF、JPG、PNG、WebP 格式
            </span>
            <input
              type="file"
              accept=".pdf,image/jpeg,image/png,image/webp"
              onChange={handleFileUpload}
              disabled={loading}
              className="block w-full text-sm text-foreground-muted
                file:mr-3 file:py-2.5 file:px-5 file:rounded-lg file:border-0
                file:bg-primary file:text-white file:font-medium file:cursor-pointer
                file:transition-colors file:hover:bg-primary-700
                file:disabled:opacity-50 file:disabled:cursor-not-allowed
                cursor-pointer"
            />
          </label>

          <div className="mt-4 flex items-center gap-3">
            <span className="flex-1 h-px bg-border/60" />
            <span className="text-xs text-foreground-muted font-medium">或</span>
            <span className="flex-1 h-px bg-border/60" />
          </div>

          <button
            onClick={() => handleAnalyze(getSampleText())}
            disabled={loading}
            className="btn-secondary w-full mt-3 flex items-center justify-center gap-2"
          >
            <FlaskConical className="w-4 h-4" />
            使用示例数据演示
          </button>
        </section>

        {/* Detected Report Type Badge */}
        {reportType && (
          <section className="card-padded border border-primary/20 bg-primary-50 animate-slide-up">
            <div className="flex items-center gap-2">
              <ScanEye className="w-4 h-4 text-primary" />
              <span className="text-xs text-primary font-medium">
                检测到：{REPORT_TYPE_LABELS[reportType] || reportType}
              </span>
            </div>
          </section>
        )}

        {/* Progress Card */}
        {(loading || doneSteps.size > 0) && (
          <section className="card-padded animate-fade-in">
            <h2 className="font-heading font-semibold text-foreground mb-3 flex items-center gap-2">
              <Activity className="w-5 h-5 text-primary" />
              分析进度
            </h2>
            <ProgressSteps steps={stepStatuses} />
          </section>
        )}

        {/* Risk Level Card */}
        {risk && (
          <section className={`card-padded ${riskConfig.bg} border animate-slide-up`}>
            <div className="flex items-center gap-2 mb-2">
              <RiskIcon className={`w-5 h-5 ${riskConfig.text}`} />
              <h2 className="font-heading font-semibold">风险等级</h2>
            </div>
            <p className={`text-2xl font-bold font-heading ${riskConfig.text}`}>
              {riskConfig.label}
            </p>
          </section>
        )}
      </aside>

      {/* Main Content */}
      <section className="lg:col-span-2 space-y-4">
        {indicators.length > 0 && reportType !== 'imaging' && (
          <div className="card-padded animate-fade-in">
            <h2 className="font-heading font-semibold text-foreground mb-4 flex items-center gap-2">
              <FlaskConical className="w-5 h-5 text-primary" />
              指标摘要
            </h2>
            <IndicatorList indicators={indicators} />
          </div>
        )}

        {reportType === 'imaging' && (
          <div className="card-padded bg-primary-50 border-primary/20 animate-fade-in">
            <p className="text-sm text-foreground-muted flex items-center gap-2">
              <ScanEye className="w-4 h-4 text-primary" />
              影像报告不涉及结构化指标，已直接基于原文进行解读
            </p>
          </div>
        )}

        {answer ? (
          <div className="card-padded animate-slide-up">
            <h2 className="font-heading font-semibold text-foreground mb-4 flex items-center gap-2">
              <BrainCircuit className="w-5 h-5 text-primary" />
              AI 解读
            </h2>
            <MarkdownView content={answer} />
          </div>
        ) : !loading ? (
          <div className="card border-dashed border-2 border-border/60 bg-white/60 rounded-3xl p-12 text-center animate-fade-in">
            <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-primary-50 flex items-center justify-center">
              <Stethoscope className="w-8 h-8 text-primary/60" />
            </div>
            <p className="text-foreground-muted text-sm">
              上传体检报告或点击"使用示例数据演示"开始解读
            </p>
          </div>
        ) : null}
      </section>
    </div>
  );
}
