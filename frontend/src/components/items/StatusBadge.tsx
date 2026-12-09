import type { ItemStatus, ItemType } from '../../config/constants';

interface StatusBadgeProps {
  type?: ItemType;
  status?: ItemStatus;
}

export function StatusBadge({ type, status }: StatusBadgeProps) {
  if (type) {
    const styles =
      type === 'lost'
        ? 'bg-rose-50 text-rose-700 ring-rose-200'
        : 'bg-green-50 text-[#16A34A] ring-green-200';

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
      active: 'bg-indigo-50 text-[#4F46E5] ring-indigo-200',
      claimed: 'bg-amber-50 text-amber-700 ring-amber-200',
      returned: 'bg-green-50 text-[#16A34A] ring-green-200',
    };

    return (
      <span
        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ring-1 ${statusMap[status]}`}
      >
        {status}
      </span>
    );
  }

  return null;
}
