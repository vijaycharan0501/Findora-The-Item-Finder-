import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  FolderSearch,
  ImageOff,
  Inbox,
  Loader2,
  Lock,
  MapPin,
  PlusCircle,
  ShieldCheck,
  Trash2,
  XCircle,
} from 'lucide-react';
import { ClaimStatusBadge } from '../components/claims/ClaimStatusBadge';
import { StatusBadge } from '../components/items/StatusBadge';
import { ITEM_STATUSES, type ItemStatus } from '../config/constants';
import { useAuth } from '../context/AuthContext';
import {
  listMyClaims,
  listReceivedClaims,
  markItemAsReturned,
  reviewClaimDecision,
  withdrawPendingClaim,
} from '../services/claim.service';
import { deleteItemReport, listUserItems, updateItemStatus } from '../services/item.service';
import type { ClaimWithItem, ReceivedClaim } from '../types/claim.types';
import type { ItemRecord } from '../types/item.types';

function formatClaimDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function DashboardPage() {
  const { user } = useAuth();
  const [myItems, setMyItems] = useState<ItemRecord[]>([]);
  const [receivedClaims, setReceivedClaims] = useState<ReceivedClaim[]>([]);
  const [myClaims, setMyClaims] = useState<ClaimWithItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [busyItemId, setBusyItemId] = useState<string | null>(null);
  const [busyClaimId, setBusyClaimId] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setErrorMessage(null);
    try {
      const [items, incoming, submitted] = await Promise.all([
        listUserItems(user.id),
        listReceivedClaims(user.id),
        listMyClaims(user.id),
      ]);
      setMyItems(items);
      setReceivedClaims(incoming);
      setMyClaims(submitted);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to load dashboard data.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const handleStatusUpdate = async (itemId: string, status: ItemStatus) => {
    setBusyItemId(itemId);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      const updated = await updateItemStatus(itemId, status);
      setMyItems((prev) => prev.map((it) => (it.id === itemId ? updated : it)));
      setReceivedClaims((prev) =>
        prev.map((claim) =>
          claim.item_id === itemId ? { ...claim, item: updated } : claim
        )
      );
      setSuccessMessage(`Item status updated to "${status}".`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not update status.');
    } finally {
      setBusyItemId(null);
    }
  };

  const handleDelete = async (itemId: string) => {
    setBusyItemId(itemId);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      await deleteItemReport(itemId);
      setMyItems((prev) => prev.filter((it) => it.id !== itemId));
      setReceivedClaims((prev) => prev.filter((claim) => claim.item_id !== itemId));
      setSuccessMessage('Item report deleted.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not delete report.');
    } finally {
      setBusyItemId(null);
    }
  };

  const handleReviewClaim = async (claimId: string, decision: 'approved' | 'rejected') => {
    setBusyClaimId(claimId);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      await reviewClaimDecision(claimId, decision);
      await loadDashboard();
      setSuccessMessage(
        decision === 'approved'
          ? 'Claim approved! Item status is now Claimed, and any other pending claims for this item were rejected.'
          : 'Claim rejected.'
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : `Failed to mark claim as ${decision}.`
      );
    } finally {
      setBusyClaimId(null);
    }
  };

  const handleMarkReturned = async (itemId: string) => {
    setBusyItemId(itemId);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      const updated = await markItemAsReturned(itemId);
      setMyItems((prev) => prev.map((it) => (it.id === itemId ? updated : it)));
      setReceivedClaims((prev) =>
        prev.map((claim) =>
          claim.item_id === itemId ? { ...claim, item: updated } : claim
        )
      );
      setSuccessMessage('Item marked as Returned. Case completed!');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not mark item as returned.');
    } finally {
      setBusyItemId(null);
    }
  };

  const handleWithdrawClaim = async (claimId: string) => {
    setBusyClaimId(claimId);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      await withdrawPendingClaim(claimId);
      setMyClaims((prev) => prev.filter((c) => c.id !== claimId));
      setSuccessMessage('Pending claim withdrawn.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not withdraw claim.');
    } finally {
      setBusyClaimId(null);
    }
  };

  const activeCount = myItems.filter((it) => it.status === 'active').length;
  const pendingReceivedCount = receivedClaims.filter((c) => c.status === 'pending').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white sm:text-3xl">My Detective Dashboard</h1>
          <p className="mt-1 text-sm text-slate-400">
            Manage your reports, verify ownership claims, and track item handovers.
          </p>
        </div>

        <Link
          to="/report"
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-500 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-400"
        >
          <PlusCircle className="h-4 w-4" />
          New Report
        </Link>
      </div>

      {/* Summary Stats */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
          <p className="text-xs font-medium text-slate-400">Total Reports</p>
          <p className="mt-1 text-2xl font-bold text-white">{myItems.length}</p>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
          <p className="text-xs font-medium text-slate-400">Active Cases</p>
          <p className="mt-1 text-2xl font-bold text-sky-400">{activeCount}</p>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
          <p className="text-xs font-medium text-slate-400">Claims Received</p>
          <p className="mt-1 text-2xl font-bold text-indigo-400">
            {receivedClaims.length}
            {pendingReceivedCount > 0 && (
              <span className="ml-2 text-xs font-medium text-amber-300">
                ({pendingReceivedCount} pending)
              </span>
            )}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
          <p className="text-xs font-medium text-slate-400">My Submitted Claims</p>
          <p className="mt-1 text-2xl font-bold text-emerald-400">{myClaims.length}</p>
        </div>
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

      {successMessage && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-xs text-emerald-200"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
          <span>{successMessage}</span>
        </div>
      )}

      {/* Finder's Claim Review: Claims Received */}
      <section className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-5 w-5 text-emerald-400" />
            <div>
              <h2 className="text-lg font-semibold text-white">Claims Received</h2>
              <p className="text-xs text-slate-400">
                Compare claimant verification answers with your private clue before approving.
              </p>
            </div>
          </div>
          <span className="rounded-full bg-slate-800 px-3 py-1 text-xs text-slate-300">
            {receivedClaims.length} {receivedClaims.length === 1 ? 'claim' : 'claims'}
          </span>
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-2 py-8 text-sm text-slate-400">
            <Loader2 className="h-5 w-5 animate-spin text-indigo-400" />
            <span>Loading incoming claims...</span>
          </div>
        ) : receivedClaims.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-800 bg-slate-950/50 p-6 text-center text-xs text-slate-400">
            No ownership claims have been submitted for your reported items yet.
          </div>
        ) : (
          <div className="space-y-4">
            {receivedClaims.map((claim) => {
              const isReviewing = busyClaimId === claim.id;
              const isItemBusy = busyItemId === claim.item_id;
              const item = claim.item;
              const canReview = claim.status === 'pending' && item?.status === 'active';
              const canMarkReturned = claim.status === 'approved' && item?.status === 'claimed';

              return (
                <div
                  key={claim.id}
                  className="space-y-4 rounded-xl border border-slate-800 bg-slate-950/70 p-4 sm:p-5"
                >
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                    <div className="flex min-w-0 items-center gap-3.5">
                      <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-slate-800 bg-slate-900">
                        {item?.image_url ? (
                          <img
                            src={item.image_url}
                            alt={item.title}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-slate-600">
                            <ImageOff className="h-5 w-5" />
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <ClaimStatusBadge status={claim.status} />
                          {item && <StatusBadge status={item.status} />}
                          <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                            <Calendar className="h-3 w-3" />
                            {formatClaimDate(claim.created_at)}
                          </span>
                        </div>
                        {item ? (
                          <Link
                            to={`/items/${item.id}`}
                            className="block truncate text-sm font-semibold text-white hover:text-indigo-300"
                          >
                            {item.title}
                          </Link>
                        ) : (
                          <p className="text-sm font-semibold text-slate-300">Item Report</p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {canReview && (
                        <>
                          <button
                            type="button"
                            disabled={isReviewing}
                            onClick={() => void handleReviewClaim(claim.id, 'approved')}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
                          >
                            {isReviewing ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <CheckCircle2 className="h-3.5 w-3.5" />
                            )}
                            Approve Claim
                          </button>
                          <button
                            type="button"
                            disabled={isReviewing}
                            onClick={() => void handleReviewClaim(claim.id, 'rejected')}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-xs font-semibold text-rose-300 transition hover:bg-rose-500/20 disabled:opacity-50"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            Reject
                          </button>
                        </>
                      )}

                      {canMarkReturned && item && (
                        <button
                          type="button"
                          disabled={isItemBusy}
                          onClick={() => void handleMarkReturned(item.id)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
                        >
                          {isItemBusy ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          )}
                          Mark as Returned
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="rounded-lg border border-slate-800/90 bg-slate-900/60 p-3 text-xs">
                    <p className="font-semibold text-slate-400">Claimant&apos;s Message</p>
                    <p className="mt-1 text-slate-200">{claim.message}</p>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="rounded-lg border border-indigo-500/25 bg-indigo-950/20 p-3 text-xs">
                      <p className="font-semibold text-indigo-300">
                        Claimant&apos;s Verification Answer
                      </p>
                      <p className="mt-1 text-slate-200">{claim.verification_answer}</p>
                    </div>

                    <div className="rounded-lg border border-amber-500/25 bg-amber-950/15 p-3 text-xs">
                      <p className="flex items-center gap-1.5 font-semibold text-amber-300">
                        <Lock className="h-3.5 w-3.5" />
                        Your Private Verification Clue
                      </p>
                      <p className="mt-1 text-slate-200">
                        {claim.private_verification_detail ??
                          'No private verification clue was saved on this item.'}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Claimant Dashboard: My Claims */}
      <section className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <Inbox className="h-5 w-5 text-indigo-400" />
            <div>
              <h2 className="text-lg font-semibold text-white">My Claims</h2>
              <p className="text-xs text-slate-400">
                Track ownership verification requests you have submitted.
              </p>
            </div>
          </div>
          <span className="rounded-full bg-slate-800 px-3 py-1 text-xs text-slate-300">
            {myClaims.length} {myClaims.length === 1 ? 'claim' : 'claims'}
          </span>
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-2 py-8 text-sm text-slate-400">
            <Loader2 className="h-5 w-5 animate-spin text-indigo-400" />
            <span>Loading your claims...</span>
          </div>
        ) : myClaims.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-800 bg-slate-950/50 p-6 text-center text-xs text-slate-400">
            You haven&apos;t claimed any found items yet. Open an active found item or AI match to submit a verification claim.
          </div>
        ) : (
          <div className="space-y-3">
            {myClaims.map((claim) => {
              const item = claim.item;
              const isWithdrawing = busyClaimId === claim.id;

              const statusGuidance =
                claim.status === 'pending'
                  ? 'Pending review: waiting for the finder to verify your answer.'
                  : claim.status === 'approved'
                    ? item?.status === 'returned'
                      ? 'Completed: your claim was approved and the item has been marked as Returned.'
                      : 'Approved! Your ownership was verified — coordinate handover with the finder.'
                    : 'Rejected: the finder did not approve this verification claim.';

              return (
                <div
                  key={claim.id}
                  className="flex flex-col justify-between gap-4 rounded-xl border border-slate-800 bg-slate-950/70 p-4 sm:flex-row sm:items-center"
                >
                  <div className="flex min-w-0 items-start gap-3.5">
                    <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-slate-800 bg-slate-900">
                      {item?.image_url ? (
                        <img
                          src={item.image_url}
                          alt={item.title}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-slate-600">
                          <ImageOff className="h-5 w-5" />
                        </div>
                      )}
                    </div>

                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <ClaimStatusBadge status={claim.status} />
                        {item?.status === 'returned' && <StatusBadge status="returned" />}
                        <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                          <Calendar className="h-3 w-3" />
                          Submitted {formatClaimDate(claim.created_at)}
                        </span>
                      </div>

                      {item ? (
                        <Link
                          to={`/items/${item.id}`}
                          className="block truncate text-sm font-semibold text-white hover:text-indigo-300"
                        >
                          {item.title}
                        </Link>
                      ) : (
                        <p className="text-sm font-semibold text-slate-300">Claimed Item</p>
                      )}

                      <p className="text-xs text-slate-300">{statusGuidance}</p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    {item && (
                      <Link
                        to={`/items/${item.id}`}
                        className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
                      >
                        View Item
                      </Link>
                    )}

                    {claim.status === 'pending' && (
                      <button
                        type="button"
                        disabled={isWithdrawing}
                        onClick={() => void handleWithdrawClaim(claim.id)}
                        className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-medium text-rose-300 hover:bg-rose-500/20 disabled:opacity-50"
                      >
                        {isWithdrawing ? 'Withdrawing...' : 'Withdraw'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* My Reported Items */}
      <section className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-6">
        <div className="flex items-center gap-2.5">
          <FolderSearch className="h-5 w-5 text-indigo-400" />
          <h2 className="text-lg font-semibold text-white">My Reported Items</h2>
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-2 py-10 text-sm text-slate-400">
            <Loader2 className="h-5 w-5 animate-spin text-indigo-400" />
            <span>Loading your reports...</span>
          </div>
        ) : myItems.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-800 bg-slate-950/50 p-8 text-center">
            <p className="text-sm font-medium text-slate-200">You have not posted any reports yet.</p>
            <p className="mt-1 text-xs text-slate-400">
              Create a Lost or Found report to start tracking items.
            </p>
            <Link
              to="/report"
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-indigo-500 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-400"
            >
              <PlusCircle className="h-4 w-4" />
              Create First Report
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {myItems.map((item) => {
              const isBusy = busyItemId === item.id;
              return (
                <div
                  key={item.id}
                  className="flex flex-col justify-between gap-4 rounded-xl border border-slate-800 bg-slate-950/70 p-4 sm:flex-row sm:items-center"
                >
                  <div className="flex min-w-0 items-center gap-4">
                    {item.image_url && (
                      <img
                        src={item.image_url}
                        alt={item.title}
                        className="h-14 w-14 shrink-0 rounded-lg border border-slate-800 object-cover"
                      />
                    )}
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge type={item.type} />
                        <StatusBadge status={item.status} />
                        <span className="text-xs text-indigo-400">{item.category}</span>
                      </div>
                      <Link
                        to={`/items/${item.id}`}
                        className="block truncate text-sm font-semibold text-white hover:text-indigo-300"
                      >
                        {item.title}
                      </Link>
                      <p className="inline-flex items-center gap-1 text-xs text-slate-400">
                        <MapPin className="h-3 w-3" />
                        {item.location_name} • {item.event_date}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap shrink-0 items-center gap-2">
                    {item.status === 'claimed' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleMarkReturned(item.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Mark as Returned
                      </button>
                    )}

                    <select
                      aria-label={`Change status for ${item.title}`}
                      value={item.status}
                      disabled={isBusy}
                      onChange={(e) => void handleStatusUpdate(item.id, e.target.value as ItemStatus)}
                      className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium capitalize text-slate-200 focus:border-indigo-500 focus:outline-none disabled:opacity-50"
                    >
                      {ITEM_STATUSES.map((status) => (
                        <option key={status} value={status}>
                          {status}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleDelete(item.id)}
                      title="Delete report"
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-xs font-medium text-rose-300 transition hover:bg-rose-500/20 disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Delete</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
