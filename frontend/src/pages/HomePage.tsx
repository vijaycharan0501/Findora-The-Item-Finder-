import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Inbox,
  RefreshCw,
  Search,
  Sparkles,
} from 'lucide-react';
import { ItemCard } from '../components/items/ItemCard';
import { ITEM_CATEGORIES, type ItemType } from '../config/constants';
import { isSupabaseConfigured, supabaseConfigError } from '../lib/supabaseClient';
import { getTopMatchScoresByItem } from '../services/ai.service';
import { listActiveItems } from '../services/item.service';
import type { ItemRecord } from '../types/item.types';

export function HomePage() {
  const [items, setItems] = useState<ItemRecord[]>([]);
  const [topMatchScores, setTopMatchScores] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [activeType, setActiveType] = useState<'all' | ItemType>('all');
  const [activeCategory, setActiveCategory] = useState<string>('All');

  const fetchItems = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setErrorMessage(null);
    try {
      const [data, scores] = await Promise.all([
        listActiveItems(),
        getTopMatchScoresByItem(),
      ]);
      setItems(data);
      setTopMatchScores(scores);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to load Lost & Found reports.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchItems();
  }, [fetchItems]);

  const filteredItems = items.filter((item) => {
    const matchesType = activeType === 'all' || item.type === activeType;
    const matchesCategory = activeCategory === 'All' || item.category === activeCategory;
    const query = searchQuery.trim().toLowerCase();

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

  return (
    <div className="space-y-10">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl border border-slate-800 bg-gradient-to-br from-slate-900 via-slate-900 to-indigo-950/60 p-6 sm:p-10">
        <div className="max-w-3xl space-y-5">
          <div className="inline-flex items-center gap-2 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3 py-1 text-xs font-medium text-indigo-300">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Live Lost &amp; Found Feed • AI Detective powered by Google Gemini</span>
          </div>

          <h1 className="text-3xl font-bold tracking-tight text-white sm:text-5xl">
            Lost something? Let <span className="text-indigo-400">FINDORA</span> investigate.
          </h1>

          <p className="text-base leading-relaxed text-slate-300 sm:text-lg">
            Upload a photo or describe what you lost or found. Search active reports instantly or post a case so owners and finders can reconnect safely.
          </p>

          <div className="flex flex-wrap gap-3 pt-1">
            <Link
              to="/report?type=lost"
              className="inline-flex items-center gap-2 rounded-xl bg-rose-500 px-5 py-3 text-sm font-semibold text-white transition hover:bg-rose-400"
            >
              Report Lost Item
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/report?type=found"
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-3 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400"
            >
              Report Found Item
              <ArrowRight className="h-4 w-4" />
            </Link>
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

      {/* Search & Filters */}
      <section className="space-y-4">
        <div className="flex flex-col gap-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by item, brand, color, sticker, or location..."
              className="w-full rounded-xl border border-slate-700 bg-slate-950 py-2.5 pr-4 pl-10 text-sm text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(['all', 'lost', 'found'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveType(tab)}
                className={`rounded-lg px-3 py-2 text-xs font-semibold uppercase tracking-wide transition ${
                  activeType === tab
                    ? 'bg-indigo-500 text-white'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {tab}
              </button>
            ))}

            <select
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

        {/* Feed Header */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-xl font-semibold text-white">Active Lost &amp; Found Reports</h2>
            <p className="text-xs text-slate-400">
              Showing live active reports stored in Supabase.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void fetchItems()}
              disabled={loading || !isSupabaseConfigured}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:bg-slate-800 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <span className="rounded-full bg-slate-800 px-3 py-1 text-xs text-slate-300">
              {filteredItems.length} {filteredItems.length === 1 ? 'item' : 'items'}
            </span>
          </div>
        </div>

        {/* Error State */}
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
              onClick={() => void fetchItems()}
              className="rounded-lg bg-rose-500/20 px-3 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-500/30"
            >
              Try Again
            </button>
          </div>
        )}

        {/* Loading State */}
        {loading ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-80 animate-pulse rounded-2xl border border-slate-800 bg-slate-900/60"
              />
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
            <div className="mt-5 flex gap-3">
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
    </div>
  );
}
