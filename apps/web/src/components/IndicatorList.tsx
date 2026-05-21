import { TrendingUp, TrendingDown, EqualApproximately, HelpCircle } from 'lucide-react';
import type { Indicator } from '../types';

const STATUS_STYLE: Record<Indicator['status'], { border: string; bg: string; text: string; label: string; icon: typeof TrendingUp }> = {
  normal: { border: 'border-accent-200', bg: 'bg-accent-50', text: 'text-accent-700', label: '正常', icon: EqualApproximately },
  high: { border: 'border-red-200', bg: 'bg-red-50', text: 'text-red-700', label: '偏高', icon: TrendingUp },
  low: { border: 'border-amber-200', bg: 'bg-amber-50', text: 'text-amber-700', label: '偏低', icon: TrendingDown },
  unknown: { border: 'border-border/60', bg: 'bg-surface-muted', text: 'text-foreground-muted', label: '未知', icon: HelpCircle },
};

export function IndicatorList({ indicators }: { indicators: Indicator[] }) {
  if (indicators.length === 0) {
    return <div className="text-foreground-muted text-sm text-center py-6">未提取到指标</div>;
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
      {indicators.map((ind, i) => {
        const style = STATUS_STYLE[ind.status];
        const StatusIcon = style.icon;
        return (
          <div
            key={i}
            className={`${style.bg} ${style.border} border rounded-xl px-4 py-3.5
              flex items-center justify-between transition-all duration-200
              hover:shadow-sm animate-fade-in`}
            style={{ animationDelay: `${i * 60}ms` }}
          >
            <div className="min-w-0">
              <div className="font-medium text-foreground text-sm font-heading">{ind.name}</div>
              <div className="text-xs text-foreground-muted mt-1 truncate">
                参考: {ind.refRange ?? '-'} {ind.unit ?? ''}
              </div>
            </div>
            <div className="text-right ml-4 flex-shrink-0">
              <div className="text-lg font-bold text-foreground font-heading tabular-nums">
                {ind.value}
                <span className="text-xs text-foreground-muted font-normal ml-0.5">{ind.unit}</span>
              </div>
              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium ${style.text}`}>
                <StatusIcon className="w-3 h-3" />
                {style.label}
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
