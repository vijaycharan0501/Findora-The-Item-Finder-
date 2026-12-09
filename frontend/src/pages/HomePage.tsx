import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Inbox,
  Layers,
  PackageCheck,
  PackageSearch,
  Radar,
  RefreshCw,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { ClaimModal } from '../components/claims/ClaimModal';
import { MatchCard } from '../components/detective/MatchCard';
import { ItemCard } from '../components/items/ItemCard';
import { ITEM_CATEGORIES, type ItemType } from '../config/constants';
import { useAuth } from '../context/AuthContext';
import { isSupabaseConfigured, supabaseConfigError } from '../lib/supabaseClient';
import { listActiveMatches } from '../services/ai.service';
import { listUserClaimsForItems } from '../services/claim.service';
import { listActiveItems } from '../services/item.service';
import type { ClaimRecord } from '../types/claim.types';
import type { ItemRecord } from '../types/item.types';
import type { MatchPair, MatchRecord } from '../types/match.types';

export function HomePage() {
  const { user } = useAuth();

  const [items, setItems] = useState<ItemRecord[]>([]);
  const [rawMatches, setRawMatches] = useState<MatchRecord[]>([]);
  const [claimsByFoundItem, setClaimsByFoundItem] = useState<Record<string, ClaimRecord>>({});
  const [claimTargetItem, setClaimTargetItem] = useState<ItemRecord | null>(null);
  const [claimSuccessNote, setClaimSuccessNote] = useState<string | null>(null);
  const [showAllMatches, setShowAllMatches] = useState(false);

  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [activeType, setActiveType] = useState<'all' | ItemType>('all');
  const [activeCategory, setActiveCategory] = useState<string>('All');

  const fetchHomepageData = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setErrorMessage(null);
    try {
      const [activeItems, activeMatches] = await Promise.all([
        listActiveItems(),
        listActiveMatches(),
      ]);
      setItems(activeItems);
      setRawMatches(activeMatches);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to load Lost & Found reports.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchHomepageData();
  }, [fetchHomepageData]);

  const { matchPairs, topMatchScores, stats } = useMemo(() => {
    const itemsById = new Map<string, ItemRecord>();
    let lostCount = 0;
    let foundCount = 0;
    const categories = new Set<string>();

    for (const item of items) {
      itemsById.set(item.id, item);
      if (item.type === 'lost') lostCount += 1;
      else foundCount += 1;
      categories.add(item.category);
    }

    const pairs: MatchPair[] = [];
    const scores: Record<string, number> = {};

    for (const m of rawMatches) {
      const lostItem = itemsById.get(m.lost_item_id);
      const foundItem = itemsById.get(m.found_item_id);
      if (lostItem && foundItem) {
        pairs.push({
          ...m,
          lost_item: lostItem,
          found_item: foundItem,
        });
        scores[lostItem.id] = Math.max(scores[lostItem.id] ?? 0, m.confidence_score);
        scores[foundItem.id] = Math.max(scores[foundItem.id] ?? 0, m.confidence_score);
      }
    }

    pairs.sort((a, b) => b.confidence_score - a.confidence_score);

    return {
      matchPairs: pairs,
      topMatchScores: scores,
      stats: {
        lostCount,
        foundCount,
        matchCount: pairs.length,
        categoryCount: categories.size,
      },
    };
  }, [items, rawMatches]);

  useEffect(() => {
    if (!user || matchPairs.length === 0) {
      setClaimsByFoundItem({});
      return;
    }

    let isMounted = true;
    const foundIds = Array.from(new Set(matchPairs.map((p) => p.found_item.id)));

    listUserClaimsForItems(foundIds, user.id)
      .then((claimMap) => {
        if (isMounted) setClaimsByFoundItem(claimMap);
      })
      .catch(() => {
        // Non-fatal if claim statuses fail to preload
      });

    return () => {
      isMounted = false;
    };
  }, [user, matchPairs]);

  const filteredItems = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return items.filter((item) => {
      const matchesType = activeType === 'all' || item.type === activeType;
      const matchesCategory = activeCategory === 'All' || item.category === activeCategory;

      if (!query) {
        return matchesType && matchesCategory;
      }

      const haystack = [
        item.title,
        item.description,
        item.brand ?? '',
        item.color ?? '',
        item.distinctive_features ?? '',
        item.location_name,
        item.category,
        ...(item.ai_tags ?? []),
      ]
        .join(' ')
        .toLowerCase();

      return matchesType && matchesCategory && haystack.includes(query);
    });
  }, [items, activeType, activeCategory, searchQuery]);

  const visibleMatches = showAllMatches ? matchPairs : matchPairs.slice(0, 2);

  const handleClaimSubmitted = (claim: ClaimRecord) => {
    setClaimTargetItem(null);
    setClaimsByFoundItem((prev) => ({
      ...prev,
      [claim.item_id]: claim,
    }));
    setClaimSuccessNote(
      'Ownership verification claim submitted with "pending" status. Track updates in your Dashboard.'
    );
  };

  return (
    <div className="space-y-12">
      {/* 1. Hero Section + Live Database Stats */}
      <section className="relative overflow-hidden rounded-3xl border border-slate-800/90 bg-gradient-to-br from-slate-900 via-slate-950 to-indigo-950/70 p-6 shadow-2xl sm:p-10">
        <div className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-indigo-500/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-emerald-500/10 blur-3xl" />

        <div className="relative space-y-8">
          <div className="max-w-3xl space-y-5">
            <div className="inline-flex items-center gap-2 rounded-full border border-indigo-500/35 bg-indigo-500/10 px-3.5 py-1 text-xs font-medium text-indigo-200">
              <Sparkles className="h-3.5 w-3.5 text-indigo-400" />
              <span>AI Lost &amp; Found Detective • Powered by Google Gemini &amp; Supabase</span>
            </div>

            <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-5xl">
              Lost something? Let{' '}
              <span className="bg-gradient-to-r from-indigo-400 to-emerald-400 bg-clip-text text-transparent">
                FINDORA
              </span>{' '}
              solve the match.
            </h1>

            <p className="text-base leading-relaxed text-slate-300 sm:text-lg">
              Upload a photo or describe what you lost or found. FINDORA extracts key details, compares active reports with AI confidence scoring, and verifies ownership safely before handover.
            </p>

            <div className="flex flex-wrap gap-3 pt-1">
              <Link
                to="/report?type=lost"
                className="inline-flex items-center gap-2 rounded-xl bg-rose-500 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-rose-500/20 transition hover:bg-rose-400"
              >
                Report Lost Item
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/report?type=found"
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-3 text-sm font-semibold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400"
              >
                Report Found Item
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          {/* Real Database Statistics */}
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            <div className="rounded-2xl border border-slate-800/80 bg-slate-900/75 p-4 backdrop-blur">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Active Lost</span>
                <PackageSearch className="h-4 w-4 text-rose-400" />
              </div>
              {loading ? (
                <div className="mt-2 h-7 w-12 animate-pulse rounded bg-slate-800" />
              ) : (
                <p className="mt-1.5 text-2xl font-bold text-white">{stats.lostCount}</p>
              )}
            </div>

            <div className="rounded-2xl border border-slate-800/80 bg-slate-900/75 p-4 backdrop-blur">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Active Found</span>
                <PackageCheck className="h-4 w-4 text-emerald-400" />
              </div>
              {loading ? (
                <div className="mt-2 h-7 w-12 animate-pulse rounded bg-slate-800" />
              ) : (
                <p className="mt-1.5 text-2xl font-bold text-white">{stats.foundCount}</p>
              )}
            </div>

            <div className="rounded-2xl border border-indigo-500/25 bg-indigo-950/30 p-4 backdrop-blur">
              <div className="flex items-center justify-between text-xs text-indigo-200">
                <span>AI Matches</span>
                <Radar className="h-4 w-4 text-indigo-400" />
              </div>
              {loading ? (
                <div className="mt-2 h-7 w-12 animate-pulse rounded bg-slate-800" />
              ) : (
                <p className="mt-1.5 text-2xl font-bold text-indigo-300">{stats.matchCount}</p>
              )}
            </div>

            <div className="rounded-2xl border border-slate-800/80 bg-slate-900/75 p-4 backdrop-blur">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Categories Active</span>
                <Layers className="h-4 w-4 text-cyan-400" />
              </div>
              {loading ? (
                <div className="mt-2 h-7 w-12 animate-pulse rounded bg-slate-800" />
              ) : (
                <p className="mt-1.5 text-2xl font-bold text-white">{stats.categoryCount}</p>
              )}
            </div>
          </div>
        </div>
      </section>

      {!isSupabaseConfigured && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
          <div>
            <p className="font-semibold">Supabase connection required</p>
            <p className="mt-0.5 text-xs text-amber-200/90">
              {supabaseConfigError ??
                'Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to frontend/.env.local to load live reports.'}
            </p>
          </div>
        </div>
      )}

      {claimSuccessNote && (
        <div
          role="status"
          className="flex items-start justify-between gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-xs text-emerald-200"
        >
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
            <span>{claimSuccessNote}</span>
          </div>
          <Link
            to="/dashboard"
            className="shrink-0 font-semibold text-emerald-300 hover:underline"
          >
            Go to Dashboard →
          </Link>
        </div>
      )}

      {/* Error Banner */}
      {errorMessage && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-200"
        >
          <div className="flex items-center gap-2.5">
            <AlertCircle className="h-5 w-5 shrink-0 text-rose-400" />
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => void fetchHomepageData()}
            className="rounded-lg bg-rose-500/20 px-3 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-500/30"
          >
            Try Again
          </button>
        </div>
      )}

      {/* 2. AI Detective Matches Showcase (From Real Supabase Matches Table) */}
      {isSupabaseConfigured && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-xl font-bold text-white">
                <Sparkles className="h-5 w-5 text-indigo-400" />
                AI Detective Matches
              </h2>
              <p className="text-xs text-slate-400">
                Side-by-side Lost &amp; Found leads ranked from highest AI confidence score.
              </p>
            </div>

            {matchPairs.length > 2 && (
              <button
                type="button"
                onClick={() => setShowAllMatches((prev) => !prev)}
                className="rounded-xl border border-indigo-500/35 bg-indigo-500/10 px-3.5 py-2 text-xs font-semibold text-indigo-200 transition hover:bg-indigo-500/20"
              >
                {showAllMatches ? 'Show Top 2 Matches' : `Show All ${matchPairs.length} Matches`}
              </button>
            )}
          </div>

          {loading ? (
            <div className="h-72 animate-pulse rounded-2xl border border-slate-800 bg-slate-900/60" />
          ) : matchPairs.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 p-8 text-center">
              <Radar className="mx-auto h-8 w-8 text-indigo-400/70" />
              <h3 className="mt-3 text-sm font-semibold text-white">
                No active AI matches detected yet
              </h3>
              <p className="mx-auto mt-1 max-w-md text-xs text-slate-400">
                Once matching Lost and Found items are reported and scanned, AI Detective leads appear right here for quick review and claiming.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              {visibleMatches.map((pair) => (
                <MatchCard
                  key={pair.id}
                  match={pair}
                  currentUserId={user?.id}
                  existingFoundClaim={claimsByFoundItem[pair.found_item.id] ?? null}
                  onClaimFoundItem={(foundItem) => setClaimTargetItem(foundItem)}
                />
              ))}
            </div>
          )}
        </section>
      )}

      {/* 3. Search, Filters & Active Lost & Found Reports */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-white">Active Lost &amp; Found Reports</h2>
            <p className="text-xs text-slate-400">
              Browse live active community reports or filter by item type and category.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void fetchHomepageData()}
              disabled={loading || !isSupabaseConfigured}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:bg-slate-800 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <span className="rounded-full bg-slate-800 px-3 py-1 text-xs font-medium text-slate-300">
              {filteredItems.length} {filteredItems.length === 1 ? 'item' : 'items'}
            </span>
          </div>
        </div>

        <div className="flex flex-col gap-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-4 md:flex-row md:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by item, brand, color, sticker, or location..."
              className="w-full rounded-xl border border-slate-700 bg-slate-950 py-2.5 pr-9 pl-10 text-sm text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearchQuery('')}
                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(['all', 'lost', 'found'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveType(tab)}
                className={`rounded-lg px-3.5 py-2 text-xs font-semibold uppercase tracking-wide transition ${
                  activeType === tab
                    ? 'bg-indigo-500 text-white shadow-sm shadow-indigo-500/30'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {tab}
              </button>
            ))}

            <select
              aria-label="Filter by category"
              value={activeCategory}
              onChange={(e) => setActiveCategory(e.target.value)}
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200 focus:border-indigo-500 focus:outline-none"
            >
              <option value="All">All Categories</option>
              {ITEM_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Feed Grid / Skeletons / Empty State */}
        {loading ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/60"
              >
                <div className="h-44 w-full animate-pulse bg-slate-800/80" />
                <div className="space-y-3 p-5">
                  <div className="h-3 w-20 animate-pulse rounded bg-slate-800" />
                  <div className="h-5 w-3/4 animate-pulse rounded bg-slate-800" />
                  <div className="h-3.5 w-full animate-pulse rounded bg-slate-800/70" />
                  <div className="h-3.5 w-2/3 animate-pulse rounded bg-slate-800/70" />
                </div>
              </div>
            ))}
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 px-6 py-14 text-center">
            <Inbox className="h-10 w-10 text-slate-500" />
            <h3 className="mt-3 text-base font-semibold text-white">No active reports found</h3>
            <p className="mt-1 max-w-md text-xs text-slate-400">
              {items.length === 0
                ? 'Be the first to report a lost or found item on FINDORA.'
                : 'No active reports matched your current search or filter criteria.'}
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              {items.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setActiveType('all');
                    setActiveCategory('All');
                  }}
                  className="rounded-xl border border-slate-700 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800"
                >
                  Clear Filters
                </button>
              )}
              <Link
                to="/report"
                className="rounded-xl bg-indigo-500 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-400"
              >
                Report an Item
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {filteredItems.map((item) => (
              <ItemCard
                key={item.id}
                item={item}
                topMatchScore={topMatchScores[item.id]}
              />
            ))}
          </div>
        )}
      </section>

      {claimTargetItem && (
        <ClaimModal
          item={claimTargetItem}
          onClose={() => setClaimTargetItem(null)}
          onSubmitted={handleClaimSubmitted}
        />
      )}
    </div>
  );
}
