import { useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, ImageOff, Loader2, ShieldCheck, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { submitItemClaim } from '../../services/claim.service';
import type { ClaimRecord } from '../../types/claim.types';
import type { ItemRecord } from '../../types/item.types';

interface ClaimModalProps {
  item: ItemRecord;
  onClose: () => void;
  onSubmitted: (claim: ClaimRecord) => void;
}

export function ClaimModal({ item, onClose, onSubmitted }: ClaimModalProps) {
  const { user } = useAuth();
  const [message, setMessage] = useState('');
  const [verificationAnswer, setVerificationAnswer] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, submitting]);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!user) {
      setErrorMessage('You must be signed in to submit an ownership claim.');
      return;
    }

    if (user.id === item.user_id) {
      setErrorMessage('You cannot claim your own reported item.');
      return;
    }

    setSubmitting(true);
    try {
      const created = await submitItemClaim({
        itemId: item.id,
        claimantId: user.id,
        message,
        verificationAnswer,
      });
      onSubmitted(created);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to submit claim.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="claim-modal-title"
      onClick={() => {
        if (!submitting) onClose();
      }}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-800 bg-slate-900 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-emerald-400" />
            <h2 id="claim-modal-title" className="text-lg font-bold text-white">
              Claim This Item
            </h2>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Close claim dialog"
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-white disabled:opacity-50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          {/* Target Found Item Summary */}
          <div className="flex items-center gap-3.5 rounded-xl border border-slate-800 bg-slate-950/70 p-3">
            <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-slate-800 bg-slate-900">
              {item.image_url ? (
                <img src={item.image_url} alt={item.title} className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-slate-600">
                  <ImageOff className="h-5 w-5" />
                </div>
              )}
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
                {item.type} Item • {item.category}
              </p>
              <p className="truncate text-sm font-semibold text-white">{item.title}</p>
              <p className="truncate text-xs text-slate-400">{item.location_name}</p>
            </div>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <span>{errorMessage}</span>
            </div>
          )}

          <div>
            <label
              htmlFor="claim-message"
              className="mb-1.5 block text-xs font-medium text-slate-300"
            >
              Claim Message <span className="text-rose-400">*</span>
            </label>
            <textarea
              id="claim-message"
              rows={3}
              required
              minLength={2}
              disabled={submitting}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Explain where and when you lost it, and how the finder can recognize you..."
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none disabled:opacity-60"
            />
          </div>

          <div>
            <label
              htmlFor="claim-verification"
              className="mb-1.5 block text-xs font-medium text-slate-300"
            >
              Private Ownership Verification <span className="text-rose-400">*</span>
            </label>
            <p className="mb-2 text-[11px] text-slate-400">
              Provide a specific hidden detail only the real owner would know (e.g., contents inside a pocket/wallet, lockscreen wallpaper, engraving, or serial suffix). Only the finder can see this.
            </p>
            <textarea
              id="claim-verification"
              rows={3}
              required
              minLength={2}
              disabled={submitting}
              value={verificationAnswer}
              onChange={(e) => setVerificationAnswer(e.target.value)}
              placeholder="e.g., Inside the front zip is a green library card ending in 4821 and a silver USB drive."
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none disabled:opacity-60"
            />
          </div>

          <div className="flex flex-wrap justify-end gap-2.5 pt-2">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-xs font-semibold text-slate-300 transition hover:bg-slate-800 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Submitting Claim...
                </>
              ) : (
                <>
                  <ShieldCheck className="h-4 w-4" />
                  Submit Verification Claim
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
