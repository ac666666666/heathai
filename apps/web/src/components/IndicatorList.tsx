import { TrendingUp, TrendingDown, Minus, HelpCircle } from 'lucide-react';
import type { Indicator } from '../types';

const STATUS_STYLE: Record<
  Indicator['status'],
  {
    border: string;
    glow: string;
    text: string;
    chipClass: string;
    label: string;
    icon: typeof TrendingUp;
    indicator: string;
  }
> = {
  normal: {
    border: 'border-accent-200/70',
    glow: 'from-accent-500/40 to-accent-700/40',
    text: 'text-accent-700',
    chipClass: 'chip-success',
    label: '正常',
    icon: Minus,
    indicator: 'bg-accent-500',
  },
  high: {
    border: 'border-red-200/70',
    glow: 'from-red-400/40 to-red-600/40',
    text: 'text-red-700',
    chipClass: 'chip-danger',
    label: '偏高',
    icon: TrendingUp,
    indicator: 'bg-red-500',
  },
  low: {
    border: 'border-amber-200/70',
    glow: 'from-amber-400/40 to-amber-600/40',
    text: 'text-amber-700',
    chipClass: 'chip-warn',
    label: '偏低',
    icon: TrendingDown,
    indicator: 'bg-amber-500',
  },
  unknown: {
    border: 'border-border',
    glow: 'from-slate-300/30 to-slate-400/30',
    text: 'text-foreground-muted',
    chipClass: 'chip-muted',
    label: '未知',
    icon: HelpCircle,
    indicator: 'bg-slate-300',
  },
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
            className={`relative overflow-hidden rounded-2xl border ${style.border} bg-white/80 backdrop-blur-sm
              shadow-card hover:shadow-card-hover hover:-translate-y-0.5
              transition-all duration-300 animate-fade-in`}
            style={{ animationDelay: `${i * 50}ms` }}
          >
            {/* Side accent bar */}
            <span className={`absolute left-0 top-0 bottom-0 w-1 ${style.indicator}`} aria-hidden />
            {/* Decorative blur */}
            <span
              className={`absolute -right-8 -top-8 w-20 h-20 rounded-full bg-gradient-to-br ${style.glow} opacity-25 blur-2xl`}
              aria-hidden
            />

            <div className="relative px-4 py-3.5 pl-5 flex items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="font-semibold text-foreground text-sm font-heading tracking-tight">
                  {ind.name}
                </div>
                <div className="text-[11px] text-foreground-muted mt-1 truncate font-mono tabular-nums">
                  参考 {ind.refRange ?? '—'} {ind.unit ?? ''}
                </div>
              </div>

              <div className="text-right flex-shrink-0">
                <div className="metric-display text-2xl font-extrabold text-foreground tabular-nums">
                  {ind.value}
                  <span className="text-[11px] text-foreground-subtle font-medium ml-1">
                    {ind.unit}
                  </span>
                </div>
                <span className={`chip ${style.chipClass} mt-1`}>
                  <StatusIcon className="w-3 h-3" />
                  {style.label}
                </span>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
