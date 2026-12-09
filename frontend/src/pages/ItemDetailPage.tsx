import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  ImageOff,
  LayoutDashboard,
  Loader2,
  Lock,
  MapPin,
  Palette,
  Radar,
  ShieldCheck,
  Sparkles,
  Tag,
  Trash2,
} from 'lucide-react';
import { ClaimModal } from '../components/claims/ClaimModal';
import { ClaimStatusBadge } from '../components/claims/ClaimStatusBadge';
import { MatchCard } from '../components/detective/MatchCard';
import { StatusBadge } from '../components/items/StatusBadge';
import { ITEM_STATUSES, type ItemStatus } from '../config/constants';
import { useAuth } from '../context/AuthContext';
import { findMatchesForItem, getMatchesForItem } from '../services/ai.service';
import {
  getUserClaimForItem,
  listUserClaimsForItems,
  markItemAsReturned,
} from '../services/claim.service';
import {
  deleteItemReport,
  getItemById,
  getOwnerVerificationDetail,
  updateItemStatus,
} from '../services/item.service';
import type { ClaimRecord } from '../types/claim.types';
import type { ItemRecord } from '../types/item.types';
import type { MatchWithItem } from '../types/match.types';

function formatEventDate(dateStr: string): string {
  if (!dateStr) return 'Not specified';
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function getItemStatusSummary(status: ItemStatus, type: 'lost' | 'found'): string {
  if (status === 'active') {
    return type === 'found'
      ? 'Active case: open for AI matching and ownership verification claims.'
      : 'Active case: AI Detective can compare this report against found items.';
  }
  if (status === 'claimed') {
    return 'Claim approved: awaiting physical handover confirmation to mark as Returned.';
  }
  return 'Case resolved: this item has been marked as Returned.';
}

export function ItemDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();

  const [item, setItem] = useState<ItemRecord | null>(null);
  const [privateClue, setPrivateClue] = useState<string | null>(null);
  const [matches, setMatches] = useState<MatchWithItem[]>([]);
  const [existingClaim, setExistingClaim] = useState<ClaimRecord | null>(null);
  const [claimsByMatchedItem, setClaimsByMatchedItem] = useState<Record<string, ClaimRecord>>({});
  const [claimTargetItem, setClaimTargetItem] = useState<ItemRecord | null>(null);
  const [loadingMatches, setLoadingMatches] = useState(false);
  const [scanningMatches, setScanningMatches] = useState(false);
  const [matchError, setMatchError] = useState<string | null>(null);
  const [matchInfo, setMatchInfo] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!id) {
      setErrorMessage('Invalid item ID.');
      setLoading(false);
      return;
    }

    let isMounted = true;
    setLoading(true);
    setErrorMessage(null);
    setActionMessage(null);
    setMatchError(null);
    setMatchInfo(null);
    setMatches([]);
    setExistingClaim(null);
    setClaimsByMatchedItem({});
    setClaimTargetItem(null);
    setPrivateClue(null);
    setConfirmDelete(false);

    getItemById(id)
      .then(async (fetched) => {
        if (!isMounted) return;
        setItem(fetched);

        if (fetched) {
          setLoadingMatches(true);
          try {
            const existingMatches = await getMatchesForItem(fetched.id, fetched.type);
            if (isMounted) {
              setMatches(existingMatches);

              if (user && existingMatches.length > 0) {
                const matchedIds = existingMatches.map((m) => m.matched_item.id);
                const claimMap = await listUserClaimsForItems(matchedIds, user.id);
                if (isMounted) setClaimsByMatchedItem(claimMap);
              }
            }
          } catch (matchErr) {
            if (isMounted) {
              setMatchError(
                matchErr instanceof Error ? matchErr.message : 'Unable to load saved matches.'
              );
            }
          } finally {
            if (isMounted) setLoadingMatches(false);
          }

          if (user) {
            if (fetched.user_id === user.id) {
              const clue = await getOwnerVerificationDetail(fetched.id);
              if (isMounted) {
                setPrivateClue(clue);
              }
            } else if (fetched.type === 'found') {
              try {
                const myClaim = await getUserClaimForItem(fetched.id, user.id);
                if (isMounted) setExistingClaim(myClaim);
              } catch {
                // Non-fatal if claim lookup fails
              }
            }
          }
        }
      })
      .catch((err) => {
        if (!isMounted) return;
        setErrorMessage(err instanceof Error ? err.message : 'Unable to load item details.');
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [id, user]);

  const isOwner = Boolean(item && user && item.user_id === user.id);

  const handleStatusChange = async (nextStatus: ItemStatus) => {
    if (!item || !isOwner || nextStatus === item.status) return;
    setUpdatingStatus(true);
    setActionMessage(null);
    setErrorMessage(null);
    try {
      const updated = await updateItemStatus(item.id, nextStatus);
      setItem(updated);
      setActionMessage(`Item status updated to "${nextStatus}".`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to update status.');
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleDelete = async () => {
    if (!item || !isOwner) return;
    setDeleting(true);
    setErrorMessage(null);
    try {
      await deleteItemReport(item.id);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to delete report.');
      setDeleting(false);
    }
  };

  const handleRunDetectiveScan = async () => {
    if (!item) return;
    setScanningMatches(true);
    setMatchError(null);
    setMatchInfo(null);
    try {
      const result = await findMatchesForItem(item.id);
      setMatches(result.matches);
      if (user && result.matches.length > 0) {
        const matchedIds = result.matches.map((m) => m.matched_item.id);
        const claimMap = await listUserClaimsForItems(matchedIds, user.id);
        setClaimsByMatchedItem(claimMap);
      }
      if (result.matches.length === 0) {
        setMatchInfo(
          result.message ??
            `Scanned ${result.analyzedCount} active opposite report(s). No strong matches found yet.`
        );
      } else {
        setMatchInfo(
          `AI Detective scanned ${result.analyzedCount} opposite report(s) and found ${result.matches.length} potential match(es).`
        );
      }
    } catch (err) {
      setMatchError(err instanceof Error ? err.message : 'Failed to run AI Detective scan.');
    } finally {
      setScanningMatches(false);
    }
  };

  const handleMarkReturned = async () => {
    if (!item || !isOwner) return;
    setUpdatingStatus(true);
    setErrorMessage(null);
    setActionMessage(null);
    try {
      const updated = await markItemAsReturned(item.id);
      setItem(updated);
      setActionMessage('Item marked as Returned. Glad this case was resolved!');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not mark item as returned.');
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleClaimSubmitted = (claim: ClaimRecord) => {
    setClaimTargetItem(null);
    if (item && claim.item_id === item.id) {
      setExistingClaim(claim);
    }
    setClaimsByMatchedItem((prev) => ({
      ...prev,
      [claim.item_id]: claim,
    }));
    setActionMessage(
      'Ownership claim submitted with "pending" status. Track approval updates in your Dashboard.'
    );
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="h-5 w-36 animate-pulse rounded bg-slate-800" />
        <div className="grid overflow-hidden rounded-3xl border border-slate-800 bg-slate-900/70 lg:grid-cols-12">
          <div className="h-80 animate-pulse bg-slate-800/70 lg:col-span-5" />
          <div className="space-y-4 p-6 lg:col-span-7">
            <div className="h-5 w-32 animate-pulse rounded bg-slate-800" />
            <div className="h-8 w-3/4 animate-pulse rounded bg-slate-800" />
            <div className="h-16 w-full animate-pulse rounded bg-slate-800/70" />
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="h-16 animate-pulse rounded-xl bg-slate-800/70" />
              <div className="h-16 animate-pulse rounded-xl bg-slate-800/70" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!item) {
    return (
      <div className="mx-auto max-w-2xl space-y-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-8 text-center">
        <AlertCircle className="mx-auto h-9 w-9 text-amber-400" />
        <h1 className="text-xl font-bold text-white">Item Report Not Found</h1>
        <p className="text-sm text-slate-400">
          {errorMessage ??
            'This report may have been removed, claimed, or marked as returned by its owner.'}
        </p>
        <Link
          to="/"
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-500 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-400"
        >
          <ArrowLeft className="h-4 w-4" />
          Return to Feed
        </Link>
      </div>
    );
  }

  const canVisitorClaimFoundItem =
    item.type === 'found' && item.status === 'active' && !isOwner && !existingClaim;

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      {/* Top Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-400 transition hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Explore Feed
        </Link>

        {user && (
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-200 transition hover:bg-slate-800"
          >
            <LayoutDashboard className="h-3.5 w-3.5 text-indigo-400" />
            My Dashboard
          </Link>
        )}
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

      {actionMessage && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-xs text-emerald-200"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
          <span>{actionMessage}</span>
        </div>
      )}

      {/* Prominent Item Details Hero Card */}
      <section className="overflow-hidden rounded-3xl border border-slate-800 bg-slate-900/75 shadow-2xl">
        <div className="grid lg:grid-cols-12">
          {/* Image Stage */}
          <div className="relative flex min-h-[280px] items-center justify-center border-b border-slate-800 bg-gradient-to-br from-slate-950 via-slate-950 to-indigo-950/30 p-4 sm:min-h-[360px] lg:col-span-5 lg:border-r lg:border-b-0">
            {item.image_url ? (
              <img
                src={item.image_url}
                alt={item.title}
                decoding="async"
                className="max-h-[380px] w-full rounded-2xl object-contain"
              />
            ) : (
              <div className="flex flex-col items-center gap-2 p-8 text-slate-600">
                <ImageOff className="h-12 w-12" />
                <span className="text-xs">No photo uploaded</span>
              </div>
            )}

            <div className="absolute top-4 left-4 flex items-center gap-2">
              <StatusBadge type={item.type} />
              <StatusBadge status={item.status} />
            </div>
          </div>

          {/* Item Metadata & Quick Actions */}
          <div className="flex flex-col justify-between space-y-5 p-6 sm:p-7 lg:col-span-7">
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3 py-1 text-xs font-semibold text-indigo-300">
                  <Tag className="h-3.5 w-3.5" />
                  {item.category}
                </span>

                {canVisitorClaimFoundItem &&
                  (user ? (
                    <button
                      type="button"
                      onClick={() => setClaimTargetItem(item)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400"
                    >
                      <ShieldCheck className="h-4 w-4" />
                      Claim This Item
                    </button>
                  ) : (
                    <Link
                      to="/auth"
                      state={{ from: location }}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400"
                    >
                      <ShieldCheck className="h-4 w-4" />
                      Sign in to Claim
                    </Link>
                  ))}

                {isOwner && item.status === 'claimed' && (
                  <button
                    type="button"
                    disabled={updatingStatus}
                    onClick={() => void handleMarkReturned()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    {updatingStatus ? 'Updating...' : 'Mark as Returned'}
                  </button>
                )}
              </div>

              <div>
                <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
                  {item.title}
                </h1>
                <p className="mt-2.5 text-sm leading-relaxed text-slate-300">
                  {item.description || 'No additional narrative description provided.'}
                </p>
              </div>

              {/* Status Banner */}
              <div className="rounded-xl border border-slate-800 bg-slate-950/75 px-3.5 py-2.5 text-xs text-slate-300">
                {getItemStatusSummary(item.status, item.type)}
              </div>

              {/* Structured Attributes */}
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-800/90 bg-slate-950/60 p-3.5 text-xs">
                  <span className="text-slate-400">Brand / Model</span>
                  <p className="mt-1 font-semibold text-white">{item.brand || 'Not specified'}</p>
                </div>

                <div className="rounded-xl border border-slate-800/90 bg-slate-950/60 p-3.5 text-xs">
                  <span className="inline-flex items-center gap-1 text-slate-400">
                    <Palette className="h-3.5 w-3.5 text-indigo-400" />
                    Primary Color
                  </span>
                  <p className="mt-1 font-semibold text-white">{item.color || 'Not specified'}</p>
                </div>

                <div className="rounded-xl border border-slate-800/90 bg-slate-950/60 p-3.5 text-xs">
                  <span className="inline-flex items-center gap-1 text-slate-400">
                    <MapPin className="h-3.5 w-3.5 text-indigo-400" />
                    Location {item.type === 'lost' ? 'Lost' : 'Found'}
                  </span>
                  <p className="mt-1 break-words font-semibold text-white">{item.location_name}</p>
                </div>

                <div className="rounded-xl border border-slate-800/90 bg-slate-950/60 p-3.5 text-xs">
                  <span className="inline-flex items-center gap-1 text-slate-400">
                    <Calendar className="h-3.5 w-3.5 text-indigo-400" />
                    Date Reported
                  </span>
                  <p className="mt-1 font-semibold text-white">{formatEventDate(item.event_date)}</p>
                </div>

                <div className="rounded-xl border border-slate-800/90 bg-slate-950/60 p-3.5 text-xs sm:col-span-2">
                  <span className="text-slate-400">Distinctive Characteristics</span>
                  <p className="mt-1 break-words font-medium text-slate-200">
                    {item.distinctive_features || 'None listed'}
                  </p>
                </div>
              </div>
            </div>

            {item.ai_tags && item.ai_tags.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-800/80 pt-4">
                <span className="mr-1 text-[11px] font-medium text-slate-400">AI Tags:</span>
                {item.ai_tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full bg-indigo-500/15 px-2.5 py-0.5 text-xs text-indigo-300"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Owner Controls & Private Clue (Strictly Owner-Only) */}
      {isOwner && (
        <section className="space-y-4 rounded-2xl border border-indigo-500/30 bg-indigo-950/20 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-white">Manage Your Report</h2>
              <p className="text-xs text-slate-400">
                Update status as your case progresses or remove this listing.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {ITEM_STATUSES.map((statusOption) => (
                <button
                  key={statusOption}
                  type="button"
                  disabled={updatingStatus || item.status === statusOption}
                  onClick={() => void handleStatusChange(statusOption)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition ${
                    item.status === statusOption
                      ? 'bg-indigo-500 text-white'
                      : 'border border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
                  } disabled:opacity-60`}
                >
                  {statusOption}
                </button>
              ))}

              {!confirmDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-300 hover:bg-rose-500/20"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </button>
              ) : (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={deleting}
                    onClick={() => void handleDelete()}
                    className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-500 disabled:opacity-50"
                  >
                    {deleting ? 'Deleting...' : 'Confirm Delete'}
                  </button>
                  <button
                    type="button"
                    disabled={deleting}
                    onClick={() => setConfirmDelete(false)}
                    className="rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs text-slate-300 hover:bg-slate-800"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          </div>

          {privateClue && (
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-200">
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              <div>
                <span className="font-semibold">Your Private Verification Clue (Owner Only): </span>
                <span className="break-words">{privateClue}</span>
              </div>
            </div>
          )}
        </section>
      )}

      {/* AI Detective Matches Section */}
      <section className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Radar className="h-5 w-5 text-indigo-400" />
            <div>
              <h2 className="flex flex-wrap items-center gap-2 text-lg font-semibold text-white">
                AI Detective Suggested Matches
                {matches.length > 0 && (
                  <span className="rounded-full bg-indigo-500/20 px-2.5 py-0.5 text-xs font-semibold text-indigo-300">
                    {matches.length} found
                  </span>
                )}
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Comparing this {item.type} report against active{' '}
                {item.type === 'lost' ? 'found' : 'lost'} items using Google Gemini.
              </p>
            </div>
          </div>

          {item.status === 'active' &&
            (user ? (
              <button
                type="button"
                disabled={scanningMatches}
                onClick={() => void handleRunDetectiveScan()}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-500 px-4 py-2.5 text-xs font-semibold text-white shadow-lg shadow-indigo-500/20 transition hover:bg-indigo-400 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {scanningMatches ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Scanning Cases...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    Run AI Detective Scan
                  </>
                )}
              </button>
            ) : (
              <Link
                to="/auth"
                state={{ from: location }}
                className="rounded-xl border border-indigo-500/40 bg-indigo-500/10 px-3.5 py-2 text-xs font-semibold text-indigo-300 hover:bg-indigo-500/20"
              >
                Sign in to Run AI Scan
              </Link>
            ))}
        </div>

        {matchError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            <span>{matchError}</span>
          </div>
        )}

        {matchInfo && (
          <div className="rounded-xl border border-indigo-500/25 bg-indigo-500/10 p-3 text-xs text-indigo-200">
            {matchInfo}
          </div>
        )}

        {loadingMatches || scanningMatches ? (
          <div className="space-y-4">
            <div className="h-64 animate-pulse rounded-2xl border border-slate-800 bg-slate-950/60" />
          </div>
        ) : matches.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-800 bg-slate-950/50 p-6 text-center text-xs text-slate-400">
            No AI matches saved for this case yet. Click{' '}
            <span className="font-semibold text-indigo-300">Run AI Detective Scan</span> to compare against opposite reports.
          </div>
        ) : (
          <div className="space-y-5">
            {[...matches]
              .sort((a, b) => b.confidence_score - a.confidence_score)
              .map((match) => (
                <MatchCard
                  key={match.id}
                  match={match}
                  currentItem={item}
                  currentUserId={user?.id}
                  existingFoundClaim={claimsByMatchedItem[match.matched_item.id] ?? null}
                  onClaimFoundItem={(foundTarget) => {
                    if (!user) {
                      navigate('/auth', { state: { from: location } });
                      return;
                    }
                    setClaimTargetItem(foundTarget);
                  }}
                />
              ))}
          </div>
        )}
      </section>

      {/* Ownership Verification & Claim Section */}
      <section className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-emerald-300">
            <ShieldCheck className="h-5 w-5" />
            <h2 className="text-base font-semibold text-white">Ownership Verification &amp; Claims</h2>
          </div>

          {isOwner && item.status === 'claimed' && (
            <button
              type="button"
              disabled={updatingStatus}
              onClick={() => void handleMarkReturned()}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
            >
              <CheckCircle2 className="h-4 w-4" />
              {updatingStatus ? 'Updating...' : 'Mark as Returned'}
            </button>
          )}
        </div>

        {item.type === 'found' ? (
          isOwner ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/60 p-4 text-xs text-slate-300">
              <span>
                You reported this found item. Review incoming ownership claims and compare verification answers from your Dashboard.
              </span>
              <Link
                to="/dashboard"
                className="rounded-lg bg-indigo-500 px-3.5 py-2 font-semibold text-white hover:bg-indigo-400"
              >
                Review Claims
              </Link>
            </div>
          ) : !user ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/60 p-4 text-xs text-slate-300">
              <span>
                Think this found item belongs to you? Sign in to submit private ownership verification details.
              </span>
              <Link
                to="/auth"
                state={{ from: location }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 font-semibold text-slate-950 hover:bg-emerald-400"
              >
                <ShieldCheck className="h-4 w-4" />
                Sign in to Claim This Item
              </Link>
            </div>
          ) : existingClaim ? (
            <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/70 p-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-white">Your Claim Submission</span>
                <ClaimStatusBadge status={existingClaim.status} />
              </div>
              <p className="break-words text-slate-300">{existingClaim.message}</p>
              <p className="text-slate-400">
                {existingClaim.status === 'pending'
                  ? 'Pending review by the finder. Check your Dashboard for updates.'
                  : existingClaim.status === 'approved'
                    ? item.status === 'returned'
                      ? 'Your claim was approved and this item has been marked as returned.'
                      : 'Your claim was approved! Coordinate handover with the finder.'
                    : 'This claim was not approved by the finder.'}
              </p>
            </div>
          ) : item.status === 'active' ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/25 bg-emerald-950/15 p-4">
              <p className="text-xs leading-relaxed text-slate-300">
                Think this is your lost item? Submit a private verification clue only the real owner would know so the finder can verify ownership safely.
              </p>
              <button
                type="button"
                onClick={() => setClaimTargetItem(item)}
                className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400"
              >
                <ShieldCheck className="h-4 w-4" />
                Claim This Item
              </button>
            </div>
          ) : (
            <p className="text-xs text-slate-400">
              This item is currently <span className="font-semibold capitalize">{item.status}</span> and is no longer accepting new claims.
            </p>
          )
        ) : (
          <p className="text-xs leading-relaxed text-slate-400">
            This is a <span className="font-semibold text-rose-300">Lost</span> item report. If AI Detective finds a matching <span className="font-semibold text-emerald-300">Found</span> item above, click <span className="font-semibold text-emerald-300">Claim This Item</span> on that match to verify ownership.
          </p>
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
