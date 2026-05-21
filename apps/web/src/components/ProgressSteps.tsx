import { Check, LoaderCircle, Circle, type LucideIcon } from 'lucide-react';

interface Step {
  key: string;
  label: string;
  status: 'pending' | 'doing' | 'done';
  icon: LucideIcon;
}

export function ProgressSteps({ steps }: { steps: Step[] }) {
  return (
    <div className="space-y-1.5">
      {steps.map((s) => {
        const StepIcon = s.icon;
        return (
          <div
            key={s.key}
            className={`flex items-center gap-3 text-sm px-3 py-2 rounded-lg transition-colors duration-200 ${
              s.status === 'doing' ? 'bg-primary-50 border border-primary/20' : ''
            }`}
          >
            <span className="w-5 h-5 inline-flex items-center justify-center flex-shrink-0">
              {s.status === 'done' && <Check className="w-4 h-4 text-accent" strokeWidth={2.5} />}
              {s.status === 'doing' && (
                <LoaderCircle className="w-4 h-4 text-primary animate-spin" />
              )}
              {s.status === 'pending' && (
                <Circle className="w-3.5 h-3.5 text-foreground-muted/40" strokeWidth={1.5} />
              )}
            </span>
            <StepIcon
              className={`w-4 h-4 flex-shrink-0 ${
                s.status === 'done'
                  ? 'text-accent/70'
                  : s.status === 'doing'
                    ? 'text-primary'
                    : 'text-foreground-muted/30'
              }`}
              strokeWidth={1.5}
            />
            <span
              className={
                s.status === 'done'
                  ? 'text-foreground-muted line-through'
                  : s.status === 'doing'
                    ? 'text-primary font-medium'
                    : 'text-foreground-muted/50'
              }
            >
              {s.label}
            </span>
          </div>
        );
      })}
    </div>
  );
}
