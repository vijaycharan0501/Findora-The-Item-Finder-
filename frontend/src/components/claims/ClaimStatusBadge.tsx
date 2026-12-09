import { CheckCircle2, Clock, XCircle } from 'lucide-react';
import type { ClaimStatus } from '../../types/claim.types';

interface ClaimStatusBadgeProps {
  status: ClaimStatus;
}

export function ClaimStatusBadge({ status }: ClaimStatusBadgeProps) {
  const config: Record<ClaimStatus, { style: string; Icon: typeof Clock }> = {
    pending: {
      style: 'bg-amber-500/15 text-amber-300 ring-amber-500/35',
      Icon: Clock,
    },
    approved: {
      style: 'bg-emerald-500/15 text-emerald-300 ring-emerald-500/35',
      Icon: CheckCircle2,
    },
    rejected: {
      style: 'bg-rose-500/15 text-rose-300 ring-rose-500/35',
      Icon: XCircle,
    },
  };

  const { style, Icon } = config[status];

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ring-1 ${style}`}
    >
      <Icon className="h-3 w-3 shrink-0" />
      {status}
    </span>
  );
}
