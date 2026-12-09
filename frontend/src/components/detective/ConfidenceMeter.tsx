interface ConfidenceMeterProps {
  score: number;
  variant?: 'bar' | 'ring' | 'both';
}

export function ConfidenceMeter({ score, variant = 'both' }: ConfidenceMeterProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));

  const tone =
    clamped >= 75
      ? {
          label: 'High Confidence',
          badge: 'bg-green-50 text-[#16A34A] ring-green-200',
          bar: 'bg-[#16A34A]',
          stroke: 'text-[#16A34A]',
        }
      : clamped >= 50
        ? {
            label: 'Moderate Confidence',
            badge: 'bg-indigo-50 text-[#4F46E5] ring-indigo-200',
            bar: 'bg-[#4F46E5]',
            stroke: 'text-[#4F46E5]',
          }
        : {
            label: 'Possible Clue',
            badge: 'bg-slate-100 text-[#64748B] ring-slate-200',
            bar: 'bg-slate-500',
            stroke: 'text-slate-500',
          };

  const radius = 26;
  const circumference = 2 * Math.PI * radius;
  const strokeOffset = circumference - (clamped / 100) * circumference;

  return (
    <div className="flex items-center gap-4">
      {(variant === 'ring' || variant === 'both') && (
        <div
          className="relative flex h-16 w-16 shrink-0 items-center justify-center rounded-full border border-[#E2E8F0] bg-white shadow-xs"
          aria-label={`Match confidence ${clamped}%`}
        >
          <svg className="h-16 w-16 -rotate-90" viewBox="0 0 64 64">
            <circle
              cx="32"
              cy="32"
              r={radius}
              fill="none"
              stroke="currentColor"
              strokeWidth="5"
              className="text-slate-200"
            />
            <circle
              cx="32"
              cy="32"
              r={radius}
              fill="none"
              stroke="currentColor"
              strokeWidth="5"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={strokeOffset}
              className={`transition-all duration-700 ${tone.stroke}`}
            />
          </svg>
          <span className="absolute text-sm font-bold text-[#111827]">{clamped}%</span>
        </div>
      )}

      {(variant === 'bar' || variant === 'both') && (
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span
              className={`inline-flex items-center rounded-full px-2.5 py-0.5 font-semibold ring-1 ${tone.badge}`}
            >
              {tone.label}
            </span>
            <span className="font-semibold text-[#111827]">{clamped}% Confidence</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
            <div
              className={`h-full rounded-full transition-all duration-700 ${tone.bar}`}
              style={{ width: `${clamped}%` }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
