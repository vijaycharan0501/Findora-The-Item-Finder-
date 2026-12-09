import type { ItemStatus, ItemType } from '../../config/constants';

interface StatusBadgeProps {
  type?: ItemType;
  status?: ItemStatus;
}

export function StatusBadge({ type, status }: StatusBadgeProps) {
  if (type) {
    const styles =
      type === 'lost'
        ? 'bg-rose-500/15 text-rose-300 ring-rose-500/30'
        : 'bg-emerald-500/15 text-emerald-300 ring-emerald-500/30';

    return (
      <span
        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wide ring-1 ${styles}`}
      >
        {type}
      </span>
    );
  }

  if (status) {
    const statusMap: Record<ItemStatus, string> = {
      active: 'bg-sky-500/15 text-sky-300 ring-sky-500/30',
      claimed: 'bg-amber-500/15 text-amber-300 ring-amber-500/30',
      returned: 'bg-emerald-500/15 text-emerald-300 ring-emerald-500/30',
    };

    return (
      <span
        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ring-1 ${statusMap[status]}`}
      >
        {status}
      </span>
    );
  }

  return null;
}
