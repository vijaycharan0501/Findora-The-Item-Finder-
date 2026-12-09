import { CheckCircle2, Clock, XCircle } from 'lucide-react';
import type { ClaimStatus } from '../../types/claim.types';

interface ClaimStatusBadgeProps {
  status: ClaimStatus;
}

export function ClaimStatusBadge({ status }: ClaimStatusBadgeProps) {
  const config: Record<ClaimStatus, { style: string; Icon: typeof Clock }> = {
    pending: {
      style: 'bg-amber-50 text-amber-700 ring-amber-200',
      Icon: Clock,
    },
    approved: {
      style: 'bg-green-50 text-[#16A34A] ring-green-200',
      Icon: CheckCircle2,
    },
    rejected: {
      style: 'bg-rose-50 text-rose-700 ring-rose-200',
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
