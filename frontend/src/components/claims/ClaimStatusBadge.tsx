import type { ClaimStatus } from '../../types/claim.types';

interface ClaimStatusBadgeProps {
  status: ClaimStatus;
}

export function ClaimStatusBadge({ status }: ClaimStatusBadgeProps) {
  const styles: Record<ClaimStatus, string> = {
    pending: 'bg-amber-500/15 text-amber-300 ring-amber-500/35',
    approved: 'bg-emerald-500/15 text-emerald-300 ring-emerald-500/35',
    rejected: 'bg-rose-500/15 text-rose-300 ring-rose-500/35',
  };

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ring-1 ${styles[status]}`}
    >
      {status}
    </span>
  );
}
