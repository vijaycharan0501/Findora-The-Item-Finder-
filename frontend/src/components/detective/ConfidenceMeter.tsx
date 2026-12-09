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
          badge: 'bg-emerald-500/15 text-emerald-300 ring-emerald-500/35',
          bar: 'bg-gradient-to-r from-emerald-500 to-teal-400',
          stroke: 'text-emerald-400',
          glow: 'shadow-emerald-500/20',
        }
      : clamped >= 50
        ? {
            label: 'Moderate Confidence',
            badge: 'bg-indigo-500/15 text-indigo-300 ring-indigo-500/35',
            bar: 'bg-gradient-to-r from-indigo-500 to-cyan-400',
            stroke: 'text-indigo-400',
            glow: 'shadow-indigo-500/20',
          }
        : {
            label: 'Possible Clue',
            badge: 'bg-slate-700/60 text-slate-300 ring-slate-600/40',
            bar: 'bg-gradient-to-r from-purple-500 to-indigo-400',
            stroke: 'text-purple-400',
            glow: 'shadow-purple-500/15',
          };

  const radius = 26;
  const circumference = 2 * Math.PI * radius;
  const strokeOffset = circumference - (clamped / 100) * circumference;

  return (
    <div className="flex items-center gap-4">
      {(variant === 'ring' || variant === 'both') && (
        <div
          className={`relative flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-slate-950/90 shadow-lg ${tone.glow}`}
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
              className="text-slate-800"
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
          <span className="absolute text-sm font-bold text-white">{clamped}%</span>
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
            <span className="font-semibold text-slate-200">{clamped}% Confidence</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800/90">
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
