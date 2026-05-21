import { Check, type LucideIcon } from 'lucide-react';

interface Step {
  key: string;
  label: string;
  status: 'pending' | 'doing' | 'done';
  icon: LucideIcon;
}

export function ProgressSteps({ steps }: { steps: Step[] }) {
  return (
    <ol className="relative space-y-1 pl-1">
      {/* Vertical timeline rail */}
      <span
        aria-hidden
        className="absolute left-[15px] top-2 bottom-2 w-px bg-gradient-to-b from-primary-200 via-primary-100 to-transparent"
      />

      {steps.map((s) => {
        const StepIcon = s.icon;
        const isDone = s.status === 'done';
        const isDoing = s.status === 'doing';

        return (
          <li key={s.key} className="relative flex items-center gap-3 py-1.5">
            {/* Marker */}
            <div className="relative w-[30px] flex justify-center flex-shrink-0">
              <div
                className={`relative w-7 h-7 rounded-full flex items-center justify-center transition-all duration-300 ${
                  isDone
                    ? 'bg-gradient-accent text-white shadow-card ring-2 ring-accent-100'
                    : isDoing
                      ? 'bg-white text-primary-700 shadow-card ring-2 ring-primary/40'
                      : 'bg-white text-foreground-subtle border border-border'
                }`}
              >
                {isDone ? (
                  <Check className="w-3.5 h-3.5" strokeWidth={3} />
                ) : isDoing ? (
                  <span className="relative flex w-2.5 h-2.5">
                    <span className="absolute inset-0 rounded-full bg-primary-500 animate-ping opacity-75" />
                    <span className="relative w-2.5 h-2.5 rounded-full bg-primary-600" />
                  </span>
                ) : (
                  <span className="w-1.5 h-1.5 rounded-full bg-foreground-subtle/60" />
                )}
              </div>
            </div>

            {/* Label */}
            <div
              className={`flex items-center gap-2 flex-1 text-sm transition-colors duration-300 ${
                isDoing
                  ? 'text-primary-700 font-semibold'
                  : isDone
                    ? 'text-foreground-muted'
                    : 'text-foreground-subtle'
              }`}
            >
              <StepIcon
                className={`w-3.5 h-3.5 flex-shrink-0 ${
                  isDoing
                    ? 'text-primary-700'
                    : isDone
                      ? 'text-accent-600'
                      : 'text-foreground-subtle/60'
                }`}
                strokeWidth={1.8}
              />
              <span>{s.label}</span>
              {isDoing && (
                <span className="ml-auto chip chip-primary !py-0 !px-1.5 !text-[10px]">进行中</span>
              )}
              {isDone && (
                <span className="ml-auto text-[10px] text-accent-600 uppercase tracking-widest font-semibold">
                  Done
                </span>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
