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
    <div className="space-y-3 rounded-2xl border border-indigo-200 bg-indigo-50/60 p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="flex items-center gap-1.5 text-xs font-semibold text-[#4F46E5]">
            <Sparkles className="h-4 w-4" />
            AI Detective Auto-Fill (Google Gemini)
          </p>
          <p className="mt-0.5 text-xs text-[#64748B]">
            Let Gemini inspect your photo and description to extract brand, color, category, and distinctive features.
          </p>
        </div>

        <button
          type="button"
          disabled={!canAnalyze || analyzing}
          onClick={onAnalyze}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#4F46E5] px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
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
        <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-green-200 bg-green-50 px-3 py-2 text-xs text-green-800">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#16A34A]" />
          <span className="mr-1 font-medium">AI Extracted Tags:</span>
          {analyzedTags.map((tag) => (
            <span
              key={tag}
              className="rounded-full border border-indigo-200 bg-white px-2 py-0.5 text-[11px] font-medium text-[#4F46E5]"
            >
              #{tag}
            </span>
          ))}
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <span>{errorMessage}</span>
        </div>
      )}
    </div>
  );
}
