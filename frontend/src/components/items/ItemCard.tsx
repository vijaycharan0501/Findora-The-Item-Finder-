import { memo } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, ImageOff, MapPin, Sparkles, Tag } from 'lucide-react';
import type { ItemRecord } from '../../types/item.types';
import { StatusBadge } from './StatusBadge';

interface ItemCardProps {
  item: ItemRecord;
  topMatchScore?: number;
}

export const ItemCard = memo(function ItemCard({ item, topMatchScore }: ItemCardProps) {
  const formattedDate = item.event_date
    ? new Date(`${item.event_date}T00:00:00`).toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
    : 'Recent';

  return (
    <Link
      to={`/items/${item.id}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-sm transition hover:border-indigo-300 hover:shadow-md"
    >
      <div className="relative h-44 w-full overflow-hidden border-b border-[#E2E8F0] bg-slate-100">
        {item.image_url ? (
          <img
            src={item.image_url}
            alt={item.title}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 text-slate-400">
            <ImageOff className="h-7 w-7" />
            <span className="text-xs">No photo attached</span>
          </div>
        )}

        <div className="absolute top-3 left-3 flex items-center gap-2 rounded-full bg-white/90 px-1 py-0.5 shadow-xs backdrop-blur-xs">
          <StatusBadge type={item.type} />
          <StatusBadge status={item.status} />
        </div>

        {typeof topMatchScore === 'number' && topMatchScore > 0 && (
          <div className="absolute top-3 right-3">
            <span className="inline-flex items-center gap-1 rounded-full bg-[#4F46E5] px-2.5 py-0.5 text-xs font-semibold text-white shadow-sm">
              <Sparkles className="h-3 w-3" />
              {topMatchScore}% Match
            </span>
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col justify-between p-5">
        <div className="space-y-2.5">
          <div>
            <p className="inline-flex items-center gap-1 text-xs font-semibold text-[#4F46E5]">
              <Tag className="h-3 w-3" />
              {item.category}
            </p>
            <h3 className="mt-1 line-clamp-1 text-base font-semibold text-[#111827] group-hover:text-[#4F46E5]">
              {item.title}
            </h3>
          </div>

          <p className="line-clamp-2 text-sm text-[#64748B]">
            {item.description || item.distinctive_features || 'No additional description provided.'}
          </p>

          {(item.brand || item.color) && (
            <div className="flex flex-wrap gap-1.5 pt-0.5 text-[11px] text-[#111827]">
              {item.brand && (
                <span className="rounded-md border border-[#E2E8F0] bg-slate-50 px-2 py-0.5">
                  Brand: {item.brand}
                </span>
              )}
              {item.color && (
                <span className="rounded-md border border-[#E2E8F0] bg-slate-50 px-2 py-0.5">
                  Color: {item.color}
                </span>
              )}
            </div>
          )}
        </div>

        <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#E2E8F0] pt-3 text-xs text-[#64748B]">
          <span className="inline-flex items-center gap-1.5 truncate">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span className="truncate">{item.location_name}</span>
          </span>
          <span className="inline-flex shrink-0 items-center gap-1">
            <Calendar className="h-3.5 w-3.5 text-slate-400" />
            {formattedDate}
          </span>
        </div>
      </div>
    </Link>
  );
});
