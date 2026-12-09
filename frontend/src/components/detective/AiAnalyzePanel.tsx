import { AlertCircle, CheckCircle2, Loader2, Sparkles } from 'lucide-react';

interface AiAnalyzePanelProps {
  canAnalyze: boolean;
  analyzing: boolean;
  analyzedTags: string[];
  errorMessage: string | null;
  onAnalyze: () => void;
}

export function AiAnalyzePanel({
  canAnalyze,
  analyzing,
  analyzedTags,
  errorMessage,
  onAnalyze,
}: AiAnalyzePanelProps) {
  return (
    <div className="space-y-3 rounded-2xl border border-indigo-500/30 bg-indigo-950/25 p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="flex items-center gap-1.5 text-xs font-semibold text-indigo-300">
            <Sparkles className="h-4 w-4" />
            AI Detective Auto-Fill (Google Gemini)
          </p>
          <p className="mt-0.5 text-xs text-slate-400">
            Let Gemini inspect your photo and description to extract brand, color, category, and distinctive features.
          </p>
        </div>

        <button
          type="button"
          disabled={!canAnalyze || analyzing}
          onClick={onAnalyze}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-indigo-500 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-400 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {analyzing ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Analyzing...
            </>
          ) : (
            <>
              <Sparkles className="h-3.5 w-3.5" />
              Analyze with AI
            </>
          )}
        </button>
      </div>

      {analyzedTags.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
          <span className="mr-1 font-medium">AI Extracted Tags:</span>
          {analyzedTags.map((tag) => (
            <span
              key={tag}
              className="rounded-full bg-slate-900/80 px-2 py-0.5 text-[11px] text-indigo-200"
            >
              #{tag}
            </span>
          ))}
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
          <span>{errorMessage}</span>
        </div>
      )}
    </div>
  );
}
