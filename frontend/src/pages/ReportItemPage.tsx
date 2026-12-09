import { useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Loader2, ShieldAlert, Sparkles } from 'lucide-react';
import { AiAnalyzePanel } from '../components/detective/AiAnalyzePanel';
import { ImageUpload } from '../components/items/ImageUpload';
import { ITEM_CATEGORIES, type ItemCategory, type ItemType } from '../config/constants';
import { useAuth } from '../context/AuthContext';
import { analyzeItemWithAi, findMatchesForItem } from '../services/ai.service';
import { createItemReport } from '../services/item.service';
import type { ItemRecord } from '../types/item.types';

function todayIsoDate(): string {
  return new Date().toISOString().split('T')[0];
}

export function ReportItemPage() {
  const [searchParams] = useSearchParams();
  const { user } = useAuth();

  const paramType: ItemType = searchParams.get('type') === 'found' ? 'found' : 'lost';
  const [itemType, setItemType] = useState<ItemType>(paramType);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ItemCategory>('Electronics');
  const [description, setDescription] = useState('');
  const [color, setColor] = useState('');
  const [brand, setBrand] = useState('');
  const [distinctiveFeatures, setDistinctiveFeatures] = useState('');
  const [locationName, setLocationName] = useState('');
  const [eventDate, setEventDate] = useState(todayIsoDate);
  const [privateClue, setPrivateClue] = useState('');
  const [aiTags, setAiTags] = useState<string[]>([]);

  const [analyzingAi, setAnalyzingAi] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [createdItem, setCreatedItem] = useState<ItemRecord | null>(null);
  const [matchStatusNote, setMatchStatusNote] = useState<string | null>(null);

  useEffect(() => {
    setItemType(paramType);
  }, [paramType]);

  const resetForm = () => {
    setImageFile(null);
    setTitle('');
    setCategory('Electronics');
    setDescription('');
    setColor('');
    setBrand('');
    setDistinctiveFeatures('');
    setLocationName('');
    setEventDate(todayIsoDate());
    setPrivateClue('');
    setAiTags([]);
    setAiError(null);
    setErrorMessage(null);
    setCreatedItem(null);
    setMatchStatusNote(null);
  };

  const handleAnalyzeWithAi = async () => {
    setAiError(null);
    setAnalyzingAi(true);
    try {
      const analysis = await analyzeItemWithAi({
        imageFile,
        title,
        description,
        itemType,
      });

      setTitle(analysis.title);
      setCategory(analysis.category);
      if (analysis.color) setColor(analysis.color);
      if (analysis.brand) setBrand(analysis.brand);
      if (analysis.distinctive_features) setDistinctiveFeatures(analysis.distinctive_features);
      if (analysis.description) setDescription(analysis.description);
      setAiTags(analysis.ai_tags);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'AI analysis failed.');
    } finally {
      setAnalyzingAi(false);
    }
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!user) {
      setErrorMessage('You must be signed in to submit a report.');
      return;
    }

    if (title.trim().length < 2) {
      setErrorMessage('Please enter an item title (at least 2 characters).');
      return;
    }

    if (locationName.trim().length < 2) {
      setErrorMessage('Please enter where the item was lost or found.');
      return;
    }

    setSubmitting(true);
    try {
      const saved = await createItemReport(
        {
          type: itemType,
          title,
          description,
          category,
          color,
          brand,
          distinctive_features: distinctiveFeatures,
          location_name: locationName,
          event_date: eventDate,
          imageFile,
          ai_tags: aiTags,
          privateVerificationDetail: privateClue,
        },
        user.id
      );

      // Trigger AI Detective matching right away, without failing item creation if Edge Functions are not deployed yet
      try {
        const matchRes = await findMatchesForItem(saved.id);
        if (matchRes.matches.length > 0) {
          setMatchStatusNote(
            `AI Detective found ${matchRes.matches.length} potential match(es)! Open Case Details to review.`
          );
        } else {
          setMatchStatusNote(
            matchRes.message ?? 'AI Detective scanned active reports; no close matches yet.'
          );
        }
      } catch (matchErr) {
        setMatchStatusNote(
          matchErr instanceof Error
            ? `Saved! AI matching skipped: ${matchErr.message}`
            : 'Saved! Run AI Detective from Case Details once Edge Functions are configured.'
        );
      }

      setCreatedItem(saved);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Something went wrong while saving your report.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (createdItem) {
    return (
      <div className="mx-auto max-w-xl rounded-2xl border border-emerald-500/30 bg-slate-900/80 p-6 text-center sm:p-8">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-400">
          <CheckCircle2 className="h-7 w-7" />
        </div>
        <h1 className="mt-4 text-2xl font-bold text-white">Report Published!</h1>
        <p className="mt-2 text-sm text-slate-300">
          Your <span className="font-semibold uppercase">{createdItem.type}</span> report for{' '}
          <span className="font-semibold text-white">{createdItem.title}</span> is now live on the FINDORA feed.
        </p>

        {matchStatusNote && (
          <div className="mt-4 rounded-xl border border-indigo-500/30 bg-indigo-500/10 p-3 text-xs text-indigo-200">
            {matchStatusNote}
          </div>
        )}

        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            to={`/items/${createdItem.id}`}
            className="rounded-xl bg-indigo-500 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-400"
          >
            View Case Details
          </Link>
          <button
            type="button"
            onClick={resetForm}
            className="rounded-xl border border-slate-700 bg-slate-950 px-5 py-2.5 text-sm font-semibold text-slate-200 transition hover:bg-slate-800"
          >
            Report Another Item
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white sm:text-3xl">Report a Lost or Found Item</h1>
        <p className="mt-1 text-sm text-slate-400">
          Share clear item details and a photo so owners and finders can spot matches quickly.
        </p>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-xs text-rose-200"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
          <span>{errorMessage}</span>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="space-y-5 rounded-2xl border border-slate-800 bg-slate-900/70 p-6"
      >
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            disabled={submitting}
            onClick={() => setItemType('lost')}
            className={`rounded-xl border py-3 text-sm font-semibold transition ${
              itemType === 'lost'
                ? 'border-rose-500 bg-rose-500/15 text-rose-300'
                : 'border-slate-700 bg-slate-950 text-slate-400 hover:text-slate-200'
            }`}
          >
            I Lost Something
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={() => setItemType('found')}
            className={`rounded-xl border py-3 text-sm font-semibold transition ${
              itemType === 'found'
                ? 'border-emerald-500 bg-emerald-500/15 text-emerald-300'
                : 'border-slate-700 bg-slate-950 text-slate-400 hover:text-slate-200'
            }`}
          >
            I Found Something
          </button>
        </div>

        <ImageUpload file={imageFile} onChange={setImageFile} disabled={submitting} />

        <AiAnalyzePanel
          canAnalyze={Boolean(imageFile || title.trim() || description.trim())}
          analyzing={analyzingAi}
          analyzedTags={aiTags}
          errorMessage={aiError}
          onAnalyze={() => void handleAnalyzeWithAi()}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="item-title" className="mb-1.5 block text-xs font-medium text-slate-300">
              Item Title <span className="text-rose-400">*</span>
            </label>
            <input
              id="item-title"
              type="text"
              required
              minLength={2}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              disabled={submitting}
              placeholder="e.g., Sony WH-1000XM4 Headphones"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none disabled:opacity-60"
            />
          </div>

          <div>
            <label
              htmlFor="item-category"
              className="mb-1.5 block text-xs font-medium text-slate-300"
            >
              Category <span className="text-rose-400">*</span>
            </label>
            <select
              id="item-category"
              value={category}
              onChange={(e) => setCategory(e.target.value as ItemCategory)}
              disabled={submitting}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none disabled:opacity-60"
            >
              {ITEM_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label
            htmlFor="item-description"
            className="mb-1.5 block text-xs font-medium text-slate-300"
          >
            Description
          </label>
          <textarea
            id="item-description"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            disabled={submitting}
            placeholder="Describe what happened, case/cover details, or where it was last seen..."
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none disabled:opacity-60"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="item-color" className="mb-1.5 block text-xs font-medium text-slate-300">
              Primary Color
            </label>
            <input
              id="item-color"
              type="text"
              value={color}
              onChange={(e) => setColor(e.target.value)}
              disabled={submitting}
              placeholder="e.g., Matte Black"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none disabled:opacity-60"
            />
          </div>

          <div>
            <label htmlFor="item-brand" className="mb-1.5 block text-xs font-medium text-slate-300">
              Brand / Model
            </label>
            <input
              id="item-brand"
              type="text"
              value={brand}
              onChange={(e) => setBrand(e.target.value)}
              disabled={submitting}
              placeholder="e.g., Sony / Apple / Hydro Flask"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none disabled:opacity-60"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="item-features"
            className="mb-1.5 block text-xs font-medium text-slate-300"
          >
            Distinctive Characteristics
          </label>
          <input
            id="item-features"
            type="text"
            value={distinctiveFeatures}
            onChange={(e) => setDistinctiveFeatures(e.target.value)}
            disabled={submitting}
            placeholder="e.g., Small silver star sticker on left side, minor scuff near hinge"
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none disabled:opacity-60"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="item-location"
              className="mb-1.5 block text-xs font-medium text-slate-300"
            >
              Location {itemType === 'lost' ? 'Lost' : 'Found'}{' '}
              <span className="text-rose-400">*</span>
            </label>
            <input
              id="item-location"
              type="text"
              required
              minLength={2}
              value={locationName}
              onChange={(e) => setLocationName(e.target.value)}
              disabled={submitting}
              placeholder="e.g., Engineering Library 2nd Floor"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none disabled:opacity-60"
            />
          </div>

          <div>
            <label htmlFor="item-date" className="mb-1.5 block text-xs font-medium text-slate-300">
              Date {itemType === 'lost' ? 'Lost' : 'Found'} <span className="text-rose-400">*</span>
            </label>
            <input
              id="item-date"
              type="date"
              required
              max={todayIsoDate()}
              value={eventDate}
              onChange={(e) => setEventDate(e.target.value)}
              disabled={submitting}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none disabled:opacity-60"
            />
          </div>
        </div>

        <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-4">
          <label
            htmlFor="private-clue"
            className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-amber-300"
          >
            <ShieldAlert className="h-4 w-4" />
            Private Verification Clue (Optional — Owner Only)
          </label>
          <p className="mb-2 text-[11px] text-slate-400">
            Save a hidden detail (e.g., lockscreen wallpaper, item inside pocket, serial suffix). Stored separately and never shown publicly.
          </p>
          <input
            id="private-clue"
            type="text"
            value={privateClue}
            onChange={(e) => setPrivateClue(e.target.value)}
            disabled={submitting}
            placeholder="e.g., Contains a blue metro card inside front zipper"
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white placeholder:text-slate-500 focus:border-amber-500 focus:outline-none disabled:opacity-60"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-500 px-4 py-3 text-sm font-semibold text-white transition hover:bg-indigo-400 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              {imageFile ? 'Uploading photo & saving report...' : 'Saving report...'}
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" />
              Publish {itemType === 'lost' ? 'Lost' : 'Found'} Report
            </>
          )}
        </button>
      </form>
    </div>
  );
}
