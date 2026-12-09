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
      <section className="rounded-3xl border border-[#E2E8F0] bg-white p-6 shadow-sm sm:p-10">
        <div className="space-y-8">
          <div className="max-w-3xl space-y-5">
            <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50 px-3.5 py-1 text-xs font-semibold text-[#4F46E5]">
              <Sparkles className="h-3.5 w-3.5" />
              <span>AI Lost &amp; Found Detective • Powered by Google Gemini &amp; Supabase</span>
            </div>

            <h1 className="text-3xl font-extrabold tracking-tight text-[#111827] sm:text-5xl">
              Lost something? Let{' '}
              <span className="text-[#4F46E5]">FINDORA</span>{' '}
              solve the match.
            </h1>

            <p className="text-base leading-relaxed text-[#64748B] sm:text-lg">
              Upload a photo or describe what you lost or found. FINDORA extracts key details, compares active reports with AI confidence scoring, and verifies ownership safely before handover.
            </p>

            <div className="flex flex-wrap gap-3 pt-1">
              <Link
                to="/report?type=lost"
                className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-rose-700"
              >
                Report Lost Item
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/report?type=found"
                className="inline-flex items-center gap-2 rounded-xl bg-[#16A34A] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-green-700"
              >
                Report Found Item
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          {/* Real Database Statistics */}
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            <div className="rounded-2xl border border-[#E2E8F0] bg-slate-50/70 p-4">
              <div className="flex items-center justify-between text-xs font-medium text-[#64748B]">
                <span>Active Lost</span>
                <PackageSearch className="h-4 w-4 text-rose-600" />
              </div>
              {loading ? (
                <div className="mt-2 h-7 w-12 animate-pulse rounded bg-slate-200" />
              ) : (
                <p className="mt-1.5 text-2xl font-bold text-[#111827]">{stats.lostCount}</p>
              )}
            </div>

            <div className="rounded-2xl border border-[#E2E8F0] bg-slate-50/70 p-4">
              <div className="flex items-center justify-between text-xs font-medium text-[#64748B]">
                <span>Active Found</span>
                <PackageCheck className="h-4 w-4 text-[#16A34A]" />
              </div>
              {loading ? (
                <div className="mt-2 h-7 w-12 animate-pulse rounded bg-slate-200" />
              ) : (
                <p className="mt-1.5 text-2xl font-bold text-[#111827]">{stats.foundCount}</p>
              )}
            </div>

            <div className="rounded-2xl border border-indigo-200 bg-indigo-50/60 p-4">
              <div className="flex items-center justify-between text-xs font-medium text-[#4F46E5]">
                <span>AI Matches</span>
                <Radar className="h-4 w-4 text-[#4F46E5]" />
              </div>
              {loading ? (
                <div className="mt-2 h-7 w-12 animate-pulse rounded bg-indigo-100" />
              ) : (
                <p className="mt-1.5 text-2xl font-bold text-[#4F46E5]">{stats.matchCount}</p>
              )}
            </div>

            <div className="rounded-2xl border border-[#E2E8F0] bg-slate-50/70 p-4">
              <div className="flex items-center justify-between text-xs font-medium text-[#64748B]">
                <span>Categories Active</span>
                <Layers className="h-4 w-4 text-[#4F46E5]" />
              </div>
              {loading ? (
                <div className="mt-2 h-7 w-12 animate-pulse rounded bg-slate-200" />
              ) : (
                <p className="mt-1.5 text-2xl font-bold text-[#111827]">{stats.categoryCount}</p>
              )}
            </div>
          </div>
        </div>
      </section>

      {!isSupabaseConfigured && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <div>
            <p className="font-semibold">Supabase connection required</p>
            <p className="mt-0.5 text-xs text-amber-700">
              {supabaseConfigError ??
                'Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to frontend/.env.local to load live reports.'}
            </p>
          </div>
        </div>
      )}

      {claimSuccessNote && (
        <div
          role="status"
          className="flex items-start justify-between gap-3 rounded-2xl border border-green-200 bg-green-50 p-4 text-xs text-green-800"
        >
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#16A34A]" />
            <span>{claimSuccessNote}</span>
          </div>
          <Link
            to="/dashboard"
            className="shrink-0 font-semibold text-[#16A34A] hover:underline"
          >
            Go to Dashboard →
          </Link>
        </div>
      )}

      {/* Error Banner */}
      {errorMessage && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"
        >
          <div className="flex items-center gap-2.5">
            <AlertCircle className="h-5 w-5 shrink-0 text-rose-600" />
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => void fetchHomepageData()}
            className="rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
          >
            Try Again
          </button>
        </div>
      )}

      {/* 2. AI Detective Matches Showcase */}
      {isSupabaseConfigured && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-xl font-bold text-[#111827]">
                <Sparkles className="h-5 w-5 text-[#4F46E5]" />
                AI Detective Matches
              </h2>
              <p className="text-xs text-[#64748B]">
                Side-by-side Lost &amp; Found leads ranked from highest AI confidence score.
              </p>
            </div>

            {matchPairs.length > 2 && (
              <button
                type="button"
                onClick={() => setShowAllMatches((prev) => !prev)}
                className="rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-[#4F46E5] transition hover:bg-indigo-100"
              >
                {showAllMatches ? 'Show Top 2 Matches' : `Show All ${matchPairs.length} Matches`}
              </button>
            )}
          </div>

          {loading ? (
            <div className="h-72 animate-pulse rounded-2xl border border-[#E2E8F0] bg-white" />
          ) : matchPairs.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#E2E8F0] bg-white p-8 text-center">
              <Radar className="mx-auto h-8 w-8 text-[#4F46E5]/70" />
              <h3 className="mt-3 text-sm font-semibold text-[#111827]">
                No active AI matches detected yet
              </h3>
              <p className="mx-auto mt-1 max-w-md text-xs text-[#64748B]">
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
            <h2 className="text-xl font-bold text-[#111827]">Active Lost &amp; Found Reports</h2>
            <p className="text-xs text-[#64748B]">
              Browse live active community reports or filter by item type and category.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void fetchHomepageData()}
              disabled={loading || !isSupabaseConfigured}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-medium text-[#111827] shadow-xs transition hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 text-[#64748B] ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <span className="rounded-full border border-[#E2E8F0] bg-white px-3 py-1 text-xs font-medium text-[#64748B]">
              {filteredItems.length} {filteredItems.length === 1 ? 'item' : 'items'}
            </span>
          </div>
        </div>

        <div className="flex flex-col gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs md:flex-row md:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by item, brand, color, sticker, or location..."
              className="w-full rounded-xl border border-[#E2E8F0] bg-slate-50 py-2.5 pr-9 pl-10 text-sm text-[#111827] placeholder:text-slate-400 focus:border-[#4F46E5] focus:bg-white focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearchQuery('')}
                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-slate-200 hover:text-[#111827]"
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
                    ? 'bg-[#4F46E5] text-white shadow-xs'
                    : 'bg-slate-100 text-[#64748B] hover:bg-slate-200 hover:text-[#111827]'
                }`}
              >
                {tab}
              </button>
            ))}

            <select
              aria-label="Filter by category"
              value={activeCategory}
              onChange={(e) => setActiveCategory(e.target.value)}
              className="rounded-lg border border-[#E2E8F0] bg-slate-50 px-3 py-2 text-xs font-medium text-[#111827] focus:border-[#4F46E5] focus:bg-white focus:outline-none"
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
                className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-xs"
              >
                <div className="h-44 w-full animate-pulse bg-slate-200" />
                <div className="space-y-3 p-5">
                  <div className="h-3 w-20 animate-pulse rounded bg-slate-200" />
                  <div className="h-5 w-3/4 animate-pulse rounded bg-slate-200" />
                  <div className="h-3.5 w-full animate-pulse rounded bg-slate-100" />
                  <div className="h-3.5 w-2/3 animate-pulse rounded bg-slate-100" />
                </div>
              </div>
            ))}
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#E2E8F0] bg-white px-6 py-14 text-center">
            <Inbox className="h-10 w-10 text-slate-400" />
            <h3 className="mt-3 text-base font-semibold text-[#111827]">No active reports found</h3>
            <p className="mt-1 max-w-md text-xs text-[#64748B]">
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
                  className="rounded-xl border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-semibold text-[#111827] hover:bg-slate-50"
                >
                  Clear Filters
                </button>
              )}
              <Link
                to="/report"
                className="rounded-xl bg-[#4F46E5] px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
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
