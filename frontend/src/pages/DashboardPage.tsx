import { useCallback, useEffect, useMemo, useState } from 'react';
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
  PackageCheck,
  PackageSearch,
  PlusCircle,
  RefreshCw,
  ShieldCheck,
  Trash2,
  XCircle,
} from 'lucide-react';
import { ClaimStatusBadge } from '../components/claims/ClaimStatusBadge';
import { StatusBadge } from '../components/items/StatusBadge';
import { ITEM_STATUSES, type ItemStatus, type ItemType } from '../config/constants';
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

function DashboardSectionSkeleton({ rows = 2 }: { rows?: number }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: rows }, (_, idx) => (
        <div
          key={idx}
          className="flex items-center gap-4 rounded-xl border border-[#E2E8F0] bg-slate-50 p-4"
        >
          <div className="h-14 w-14 shrink-0 animate-pulse rounded-lg bg-slate-200" />
          <div className="min-w-0 flex-1 space-y-2">
            <div className="h-3.5 w-32 animate-pulse rounded bg-slate-200" />
            <div className="h-4 w-2/3 animate-pulse rounded bg-slate-200" />
            <div className="h-3 w-1/2 animate-pulse rounded bg-slate-200/80" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function DashboardPage() {
  const { user } = useAuth();
  const [myItems, setMyItems] = useState<ItemRecord[]>([]);
  const [receivedClaims, setReceivedClaims] = useState<ReceivedClaim[]>([]);
  const [myClaims, setMyClaims] = useState<ClaimWithItem[]>([]);
  const [itemFilter, setItemFilter] = useState<'all' | ItemType>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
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
      setConfirmDeleteId(null);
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

  const {
    myLostItems,
    myFoundItems,
    pendingReceivedCount,
    approvedMyClaimsCount,
    returnedItemsCount,
    visibleItems,
  } = useMemo(() => {
    const lost = myItems.filter((it) => it.type === 'lost');
    const found = myItems.filter((it) => it.type === 'found');
    const pendingIn = receivedClaims.filter((c) => c.status === 'pending').length;
    const approvedOut = myClaims.filter((c) => c.status === 'approved').length;
    const returned = myItems.filter((it) => it.status === 'returned').length;
    const filtered =
      itemFilter === 'all' ? myItems : myItems.filter((it) => it.type === itemFilter);

    return {
      myLostItems: lost,
      myFoundItems: found,
      pendingReceivedCount: pendingIn,
      approvedMyClaimsCount: approvedOut,
      returnedItemsCount: returned,
      visibleItems: filtered,
    };
  }, [myItems, receivedClaims, myClaims, itemFilter]);

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-sm sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#111827] sm:text-3xl">
            My Detective Dashboard
          </h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Manage your Lost &amp; Found reports, verify incoming claims, and complete item handovers.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={loading}
            onClick={() => void loadDashboard()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-xs font-semibold text-[#111827] shadow-xs transition hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 text-[#64748B] ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <Link
            to="/report"
            className="inline-flex items-center gap-2 rounded-xl bg-[#4F46E5] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
          >
            <PlusCircle className="h-4 w-4" />
            New Report
          </Link>
        </div>
      </div>

      {/* Summary Cards: My Lost Items, My Found Items, Claims Received, My Claims */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#64748B]">My Lost Items</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
              <PackageSearch className="h-4 w-4" />
            </span>
          </div>
          {loading ? (
            <div className="mt-3 h-7 w-16 animate-pulse rounded bg-slate-200" />
          ) : (
            <>
              <p className="mt-2 text-2xl font-bold text-[#111827]">{myLostItems.length}</p>
              <p className="mt-1 text-[11px] text-[#64748B]">
                {myLostItems.filter((it) => it.status === 'active').length} active •{' '}
                {myLostItems.filter((it) => it.status === 'returned').length} returned
              </p>
            </>
          )}
        </div>

        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#64748B]">My Found Items</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-green-50 text-[#16A34A]">
              <PackageCheck className="h-4 w-4" />
            </span>
          </div>
          {loading ? (
            <div className="mt-3 h-7 w-16 animate-pulse rounded bg-slate-200" />
          ) : (
            <>
              <p className="mt-2 text-2xl font-bold text-[#111827]">{myFoundItems.length}</p>
              <p className="mt-1 text-[11px] text-[#64748B]">
                {myFoundItems.filter((it) => it.status === 'active').length} active •{' '}
                {returnedItemsCount} total returned
              </p>
            </>
          )}
        </div>

        <div className="rounded-2xl border border-indigo-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#4F46E5]">Claims Received</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-[#4F46E5]">
              <ShieldCheck className="h-4 w-4" />
            </span>
          </div>
          {loading ? (
            <div className="mt-3 h-7 w-16 animate-pulse rounded bg-indigo-100" />
          ) : (
            <>
              <p className="mt-2 text-2xl font-bold text-[#4F46E5]">{receivedClaims.length}</p>
              <p className="mt-1 text-[11px] text-[#64748B]">
                {pendingReceivedCount > 0 ? (
                  <span className="font-semibold text-amber-700">
                    {pendingReceivedCount} awaiting your review
                  </span>
                ) : (
                  'All incoming claims reviewed'
                )}
              </p>
            </>
          )}
        </div>

        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#64748B]">My Claims</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-green-50 text-[#16A34A]">
              <Inbox className="h-4 w-4" />
            </span>
          </div>
          {loading ? (
            <div className="mt-3 h-7 w-16 animate-pulse rounded bg-slate-200" />
          ) : (
            <>
              <p className="mt-2 text-2xl font-bold text-[#16A34A]">{myClaims.length}</p>
              <p className="mt-1 text-[11px] text-[#64748B]">
                {approvedMyClaimsCount} approved •{' '}
                {myClaims.filter((c) => c.status === 'pending').length} pending
              </p>
            </>
          )}
        </div>
      </div>

      {/* Beginner-Friendly Status Guide */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-[#E2E8F0] bg-white px-4 py-3 text-xs text-[#64748B] shadow-xs">
        <span className="font-semibold text-[#111827]">Status Guide:</span>
        <span className="inline-flex items-center gap-1.5">
          <ClaimStatusBadge status="pending" />
          <span>Waiting for finder review</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <ClaimStatusBadge status="approved" />
          <span>Verified — ready for handover</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <ClaimStatusBadge status="rejected" />
          <span>Not matched</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <StatusBadge status="returned" />
          <span>Handover completed</span>
        </span>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <span>{errorMessage}</span>
        </div>
      )}

      {successMessage && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-green-200 bg-green-50 p-3.5 text-xs text-green-800"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#16A34A]" />
          <span>{successMessage}</span>
        </div>
      )}

      {/* Finder's Claim Review: Claims Received */}
      <section className="space-y-4 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-5 w-5 text-[#16A34A]" />
            <div>
              <h2 className="text-lg font-semibold text-[#111827]">Claims Received</h2>
              <p className="text-xs text-[#64748B]">
                Compare claimant verification answers with your private clue before approving.
              </p>
            </div>
          </div>
          <span className="rounded-full border border-[#E2E8F0] bg-slate-50 px-3 py-1 text-xs font-medium text-[#64748B]">
            {receivedClaims.length} {receivedClaims.length === 1 ? 'claim' : 'claims'}
          </span>
        </div>

        {loading ? (
          <DashboardSectionSkeleton rows={2} />
        ) : receivedClaims.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#E2E8F0] bg-slate-50 p-8 text-center">
            <ShieldCheck className="mx-auto h-8 w-8 text-slate-400" />
            <p className="mt-2.5 text-sm font-medium text-[#111827]">
              No incoming claims yet
            </p>
            <p className="mx-auto mt-1 max-w-md text-xs text-[#64748B]">
              When someone submits a verification claim on one of your Found items, you can review their answer and approve or reject it here.
            </p>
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
                  className={`space-y-4 rounded-xl border p-4 sm:p-5 ${
                    canReview
                      ? 'border-indigo-200 bg-indigo-50/30'
                      : 'border-[#E2E8F0] bg-slate-50/70'
                  }`}
                >
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                    <div className="flex min-w-0 items-center gap-3.5">
                      <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-[#E2E8F0] bg-slate-100">
                        {item?.image_url ? (
                          <img
                            src={item.image_url}
                            alt={item.title}
                            loading="lazy"
                            decoding="async"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-slate-400">
                            <ImageOff className="h-5 w-5" />
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <ClaimStatusBadge status={claim.status} />
                          {item && <StatusBadge status={item.status} />}
                          {canReview && (
                            <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-[#4F46E5]">
                              Action Needed
                            </span>
                          )}
                          <span className="inline-flex items-center gap-1 text-xs text-[#64748B]">
                            <Calendar className="h-3 w-3" />
                            {formatClaimDate(claim.created_at)}
                          </span>
                        </div>
                        {item ? (
                          <Link
                            to={`/items/${item.id}`}
                            className="block truncate text-sm font-semibold text-[#111827] hover:text-[#4F46E5]"
                          >
                            {item.title}
                          </Link>
                        ) : (
                          <p className="text-sm font-semibold text-[#111827]">Item Report</p>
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
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#16A34A] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-green-700 disabled:opacity-50"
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
                            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 disabled:opacity-50"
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
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#16A34A] px-4 py-2 text-xs font-semibold text-white transition hover:bg-green-700 disabled:opacity-50"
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

                  <div className="rounded-lg border border-[#E2E8F0] bg-white p-3 text-xs">
                    <p className="font-semibold text-[#64748B]">Claimant&apos;s Message</p>
                    <p className="mt-1 break-words text-[#111827]">{claim.message}</p>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="rounded-lg border border-indigo-200 bg-indigo-50/70 p-3 text-xs">
                      <p className="font-semibold text-[#4F46E5]">
                        Claimant&apos;s Verification Answer
                      </p>
                      <p className="mt-1 break-words text-[#111827]">{claim.verification_answer}</p>
                    </div>

                    <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3 text-xs">
                      <p className="flex items-center gap-1.5 font-semibold text-amber-800">
                        <Lock className="h-3.5 w-3.5" />
                        Your Private Verification Clue
                      </p>
                      <p className="mt-1 break-words text-[#111827]">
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
      <section className="space-y-4 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <Inbox className="h-5 w-5 text-[#4F46E5]" />
            <div>
              <h2 className="text-lg font-semibold text-[#111827]">My Claims</h2>
              <p className="text-xs text-[#64748B]">
                Track ownership verification requests you have submitted.
              </p>
            </div>
          </div>
          <span className="rounded-full border border-[#E2E8F0] bg-slate-50 px-3 py-1 text-xs font-medium text-[#64748B]">
            {myClaims.length} {myClaims.length === 1 ? 'claim' : 'claims'}
          </span>
        </div>

        {loading ? (
          <DashboardSectionSkeleton rows={2} />
        ) : myClaims.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#E2E8F0] bg-slate-50 p-8 text-center">
            <Inbox className="mx-auto h-8 w-8 text-slate-400" />
            <p className="mt-2.5 text-sm font-medium text-[#111827]">
              You haven&apos;t submitted any claims yet
            </p>
            <p className="mx-auto mt-1 max-w-md text-xs text-[#64748B]">
              Browse active Found reports or AI Detective matches to claim your lost item with private verification.
            </p>
            <Link
              to="/"
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2 text-xs font-semibold text-[#4F46E5] transition hover:bg-indigo-100"
            >
              Explore Active Reports
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {myClaims.map((claim) => {
              const item = claim.item;
              const isWithdrawing = busyClaimId === claim.id;

              const statusGuidance =
                claim.status === 'pending'
                  ? 'Pending review: waiting for the finder to verify your ownership details.'
                  : claim.status === 'approved'
                    ? item?.status === 'returned'
                      ? 'Completed: your claim was approved and the item has been marked as Returned.'
                      : 'Approved! Your ownership was verified — coordinate handover with the finder.'
                    : 'Rejected: the finder did not approve this verification claim.';

              return (
                <div
                  key={claim.id}
                  className="flex flex-col justify-between gap-4 rounded-xl border border-[#E2E8F0] bg-slate-50/70 p-4 sm:flex-row sm:items-center"
                >
                  <div className="flex min-w-0 items-start gap-3.5">
                    <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-[#E2E8F0] bg-slate-100">
                      {item?.image_url ? (
                        <img
                          src={item.image_url}
                          alt={item.title}
                          loading="lazy"
                          decoding="async"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-slate-400">
                          <ImageOff className="h-5 w-5" />
                        </div>
                      )}
                    </div>

                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <ClaimStatusBadge status={claim.status} />
                        {item?.status === 'returned' && <StatusBadge status="returned" />}
                        <span className="inline-flex items-center gap-1 text-xs text-[#64748B]">
                          <Calendar className="h-3 w-3" />
                          Submitted {formatClaimDate(claim.created_at)}
                        </span>
                      </div>

                      {item ? (
                        <Link
                          to={`/items/${item.id}`}
                          className="block truncate text-sm font-semibold text-[#111827] hover:text-[#4F46E5]"
                        >
                          {item.title}
                        </Link>
                      ) : (
                        <p className="text-sm font-semibold text-[#111827]">Claimed Item</p>
                      )}

                      <p className="text-xs text-[#64748B]">{statusGuidance}</p>
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    {item && (
                      <Link
                        to={`/items/${item.id}`}
                        className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-medium text-[#111827] transition hover:bg-slate-100"
                      >
                        View Item
                      </Link>
                    )}

                    {claim.status === 'pending' && (
                      <button
                        type="button"
                        disabled={isWithdrawing}
                        onClick={() => void handleWithdrawClaim(claim.id)}
                        className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700 transition hover:bg-rose-100 disabled:opacity-50"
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

      {/* My Reported Items (Lost & Found List with Tabs) */}
      <section className="space-y-4 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <FolderSearch className="h-5 w-5 text-[#4F46E5]" />
            <div>
              <h2 className="text-lg font-semibold text-[#111827]">My Reported Items</h2>
              <p className="text-xs text-[#64748B]">
                Filter between your Lost and Found reports, update status, or inspect AI matches.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { key: 'all', label: `All (${myItems.length})` },
                { key: 'lost', label: `Lost (${myLostItems.length})` },
                { key: 'found', label: `Found (${myFoundItems.length})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setItemFilter(tab.key)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  itemFilter === tab.key
                    ? 'bg-[#4F46E5] text-white'
                    : 'bg-slate-100 text-[#64748B] hover:bg-slate-200 hover:text-[#111827]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <DashboardSectionSkeleton rows={3} />
        ) : visibleItems.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#E2E8F0] bg-slate-50 p-8 text-center">
            <FolderSearch className="mx-auto h-8 w-8 text-slate-400" />
            <p className="mt-2.5 text-sm font-medium text-[#111827]">
              {myItems.length === 0
                ? 'You have not posted any reports yet.'
                : `No ${itemFilter} reports found.`}
            </p>
            <p className="mt-1 text-xs text-[#64748B]">
              {myItems.length === 0
                ? 'Create a Lost or Found report to start tracking items with FINDORA.'
                : 'Switch tabs above or publish a new report.'}
            </p>
            <Link
              to={itemFilter === 'found' ? '/report?type=found' : '/report?type=lost'}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#4F46E5] px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700"
            >
              <PlusCircle className="h-4 w-4" />
              {itemFilter === 'found' ? 'Report Found Item' : 'Create Report'}
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {visibleItems.map((item) => {
              const isBusy = busyItemId === item.id;
              const isConfirmingDelete = confirmDeleteId === item.id;

              return (
                <div
                  key={item.id}
                  className="flex flex-col justify-between gap-4 rounded-xl border border-[#E2E8F0] bg-slate-50/70 p-4 transition hover:border-indigo-200 sm:flex-row sm:items-center"
                >
                  <div className="flex min-w-0 items-center gap-4">
                    <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-[#E2E8F0] bg-slate-100">
                      {item.image_url ? (
                        <img
                          src={item.image_url}
                          alt={item.title}
                          loading="lazy"
                          decoding="async"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-slate-400">
                          <ImageOff className="h-5 w-5" />
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge type={item.type} />
                        <StatusBadge status={item.status} />
                        <span className="text-xs font-medium text-[#4F46E5]">{item.category}</span>
                      </div>
                      <Link
                        to={`/items/${item.id}`}
                        className="block truncate text-sm font-semibold text-[#111827] hover:text-[#4F46E5]"
                      >
                        {item.title}
                      </Link>
                      <p className="inline-flex items-center gap-1 text-xs text-[#64748B]">
                        <MapPin className="h-3 w-3 shrink-0" />
                        <span className="truncate">{item.location_name}</span>
                        <span>•</span>
                        <span className="shrink-0">{item.event_date}</span>
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap shrink-0 items-center gap-2">
                    <Link
                      to={`/items/${item.id}`}
                      className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-medium text-[#111827] transition hover:bg-slate-100"
                    >
                      View Details
                    </Link>

                    {item.status === 'claimed' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleMarkReturned(item.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#16A34A] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-green-700 disabled:opacity-50"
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
                      className="rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-medium capitalize text-[#111827] focus:border-[#4F46E5] focus:outline-none disabled:opacity-50"
                    >
                      {ITEM_STATUSES.map((status) => (
                        <option key={status} value={status}>
                          {status}
                        </option>
                      ))}
                    </select>

                    {!isConfirmingDelete ? (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setConfirmDeleteId(item.id)}
                        title="Delete report"
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-medium text-rose-700 transition hover:bg-rose-100 disabled:opacity-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">Delete</span>
                      </button>
                    ) : (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleDelete(item.id)}
                          className="rounded-lg bg-rose-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
                        >
                          {isBusy ? 'Deleting...' : 'Confirm'}
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => setConfirmDeleteId(null)}
                          className="rounded-lg border border-[#E2E8F0] bg-white px-2 py-1.5 text-xs text-[#64748B] hover:bg-slate-100"
                        >
                          Cancel
                        </button>
                      </div>
                    )}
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
