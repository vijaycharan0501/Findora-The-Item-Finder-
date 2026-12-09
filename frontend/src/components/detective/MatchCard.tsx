import { memo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ImageOff,
  MapPin,
  Radar,
  ShieldCheck,
  Sparkles,
  Tag,
} from 'lucide-react';
import type { ClaimRecord } from '../../types/claim.types';
import type { ItemRecord } from '../../types/item.types';
import type { MatchPair, MatchWithItem } from '../../types/match.types';
import { ClaimStatusBadge } from '../claims/ClaimStatusBadge';
import { ConfidenceMeter } from './ConfidenceMeter';

interface MatchCardProps {
  match: MatchWithItem | MatchPair;
  currentItem?: ItemRecord;
  currentUserId?: string | null;
  existingFoundClaim?: ClaimRecord | null;
  onClaimFoundItem?: (foundItem: ItemRecord) => void;
}

const STOP_WORDS = new Set([
  'the',
  'and',
  'with',
  'near',
  'from',
  'for',
  'that',
  'this',
  'item',
  'case',
  'small',
  'large',
  'side',
  'front',
  'back',
  'floor',
  'building',
]);

function extractTokens(value: string | null | undefined): string[] {
  if (!value) return [];
  return value
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length >= 3 && !STOP_WORDS.has(token));
}

function getSharedTokens(a: string | null | undefined, b: string | null | undefined): string[] {
  const tokensA = new Set(extractTokens(a));
  if (tokensA.size === 0) return [];
  const shared = new Set<string>();
  for (const token of extractTokens(b)) {
    if (tokensA.has(token)) {
      shared.add(token);
    }
  }
  return Array.from(shared);
}

/**
 * Derives concise comparison points strictly from actual overlapping fields
 * between the Lost and Found Supabase records (never inventing reasons).
 */
function deriveFactualMatchPoints(lostItem: ItemRecord, foundItem: ItemRecord): string[] {
  const points: string[] = [];

  if (lostItem.category && lostItem.category === foundItem.category) {
    points.push(`Matching category: ${lostItem.category}`);
  }

  const sharedColors = getSharedTokens(lostItem.color, foundItem.color);
  if (sharedColors.length > 0) {
    points.push(`Matching primary color (${foundItem.color || lostItem.color})`);
  }

  const sharedBrands = getSharedTokens(lostItem.brand, foundItem.brand);
  if (sharedBrands.length > 0) {
    points.push(`Similar brand or model (${foundItem.brand || lostItem.brand})`);
  }

  const lostFeatureTokens = new Set([
    ...extractTokens(lostItem.distinctive_features),
    ...(lostItem.ai_tags ?? []).map((t) => t.toLowerCase()),
  ]);
  const foundFeatureTokens = [
    ...extractTokens(foundItem.distinctive_features),
    ...(foundItem.ai_tags ?? []).map((t) => t.toLowerCase()),
  ];
  const sharedFeatures = Array.from(
    new Set(foundFeatureTokens.filter((token) => lostFeatureTokens.has(token)))
  );

  if (sharedFeatures.length > 0) {
    points.push(`Matching distinctive features (${sharedFeatures.slice(0, 3).join(', ')})`);
  }

  const sharedLocation = getSharedTokens(lostItem.location_name, foundItem.location_name);
  if (sharedLocation.length > 0) {
    points.push('Reported near a similar location');
  }

  return points;
}

function ItemPhotoPanel({ item, label }: { item: ItemRecord; label: 'LOST ITEM' | 'FOUND ITEM' }) {
  const isLost = label === 'LOST ITEM';

  return (
    <div className="group relative overflow-hidden rounded-xl border border-[#E2E8F0] bg-slate-100">
      <div className="h-52 w-full overflow-hidden bg-slate-100">
        {item.image_url ? (
          <img
            src={item.image_url}
            alt={`${label}: ${item.title}`}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-slate-400">
            <ImageOff className="h-8 w-8" />
            <span className="text-xs">No photo uploaded</span>
          </div>
        )}
      </div>

      <span
        className={`absolute top-3 left-3 inline-flex items-center rounded-full px-3 py-1 text-[11px] font-bold tracking-wider uppercase shadow-sm ${
          isLost ? 'bg-rose-600 text-white' : 'bg-[#16A34A] text-white'
        }`}
      >
        {label}
      </span>
    </div>
  );
}

function ItemComparisonColumn({
  item,
  heading,
  tone,
}: {
  item: ItemRecord;
  heading: string;
  tone: 'lost' | 'found';
}) {
  const accent =
    tone === 'lost'
      ? 'border-rose-200 bg-rose-50/50 text-rose-700'
      : 'border-green-200 bg-green-50/50 text-[#16A34A]';

  return (
    <div className={`space-y-3 rounded-xl border p-4 ${accent}`}>
      <p className="text-xs font-bold tracking-wider uppercase">{heading}</p>

      <div className="space-y-2 text-xs">
        <div>
          <span className="text-[#64748B]">Item Title</span>
          <p className="mt-0.5 text-sm font-semibold text-[#111827]">{item.title}</p>
        </div>

        <div className="grid grid-cols-2 gap-2 pt-1">
          <div>
            <span className="text-[#64748B]">Category</span>
            <p className="mt-0.5 inline-flex items-center gap-1 font-medium text-[#111827]">
              <Tag className="h-3 w-3 text-[#4F46E5]" />
              {item.category}
            </p>
          </div>

          <div>
            <span className="text-[#64748B]">Primary Color</span>
            <p className="mt-0.5 font-medium text-[#111827]">
              {item.color || 'Not specified'}
            </p>
          </div>
        </div>

        {item.brand && (
          <div>
            <span className="text-[#64748B]">Brand / Model</span>
            <p className="mt-0.5 font-medium text-[#111827]">{item.brand}</p>
          </div>
        )}

        {item.location_name && (
          <div>
            <span className="text-[#64748B]">Report Location</span>
            <p className="mt-0.5 inline-flex items-center gap-1 font-medium text-[#111827]">
              <MapPin className="h-3 w-3 shrink-0 text-[#4F46E5]" />
              <span>{item.location_name}</span>
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

function ExpandedItemExtra({
  item,
  label,
}: {
  item: ItemRecord;
  label: string;
}) {
  return (
    <div className="space-y-2.5 rounded-xl border border-[#E2E8F0] bg-slate-50 p-4 text-xs">
      <div className="flex items-center justify-between gap-2">
        <span className="font-semibold text-[#111827]">{label}</span>
        <Link
          to={`/items/${item.id}`}
          className="font-semibold text-[#4F46E5] hover:text-indigo-700"
        >
          Open Full Page →
        </Link>
      </div>

      <div>
        <span className="text-[#64748B]">Description</span>
        <p className="mt-0.5 leading-relaxed text-[#111827]">
          {item.description || 'No description provided.'}
        </p>
      </div>

      <div>
        <span className="text-[#64748B]">Distinctive Features</span>
        <p className="mt-0.5 text-[#111827]">
          {item.distinctive_features || 'None listed'}
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[#64748B]">
        <span className="inline-flex items-center gap-1">
          <Calendar className="h-3.5 w-3.5 text-[#4F46E5]" />
          Reported: {item.event_date}
        </span>
      </div>

      {item.ai_tags && item.ai_tags.length > 0 && (
        <div className="flex flex-wrap gap-1.5 pt-1">
          {item.ai_tags.map((tag) => (
            <span
              key={tag}
              className="rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-[#4F46E5]"
            >
              #{tag}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

function resolvePair(
  match: MatchWithItem | MatchPair,
  currentItem?: ItemRecord
): { lostItem: ItemRecord; foundItem: ItemRecord; detailTargetId: string } {
  if ('lost_item' in match && 'found_item' in match) {
    return {
      lostItem: match.lost_item,
      foundItem: match.found_item,
      detailTargetId: match.found_item.id,
    };
  }

  const base = currentItem ?? match.matched_item;
  const lostItem = base.type === 'lost' ? base : match.matched_item;
  const foundItem = base.type === 'found' ? base : match.matched_item;

  return {
    lostItem,
    foundItem,
    detailTargetId: match.matched_item.id,
  };
}

export const MatchCard = memo(function MatchCard({
  match,
  currentItem,
  currentUserId,
  existingFoundClaim,
  onClaimFoundItem,
}: MatchCardProps) {
  const [expanded, setExpanded] = useState(false);

  const { confidence_score, ai_reason } = match;
  const { lostItem, foundItem, detailTargetId } = resolvePair(match, currentItem);
  const isHighConfidence = confidence_score >= 75;
  const factualPoints = deriveFactualMatchPoints(lostItem, foundItem);

  const isOwnFoundItem = Boolean(currentUserId && currentUserId === foundItem.user_id);
  const isClaimContextAllowed = !currentItem || currentItem.type === 'lost';
  const canClaimMatchedFound =
    isClaimContextAllowed &&
    foundItem.status === 'active' &&
    !isOwnFoundItem &&
    !existingFoundClaim;

  return (
    <article
      className={`overflow-hidden rounded-2xl border bg-white shadow-sm transition duration-200 hover:shadow-md ${
        isHighConfidence
          ? 'border-green-300 hover:border-green-400'
          : 'border-[#E2E8F0] hover:border-indigo-300'
      }`}
    >
      {/* A. Match Header */}
      <div className="border-b border-[#E2E8F0] bg-slate-50/80 p-5">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-[#4F46E5]">
                <Sparkles className="h-3 w-3" />
                Potential Match
              </span>
              {isHighConfidence && (
                <span className="inline-flex items-center rounded-full border border-green-200 bg-green-50 px-2.5 py-0.5 text-[11px] font-semibold text-[#16A34A]">
                  Top Detective Lead
                </span>
              )}
            </div>

            <h3 className="flex items-center gap-2 text-lg font-bold tracking-tight text-[#111827] sm:text-xl">
              <Radar className="h-5 w-5 text-[#4F46E5]" />
              AI Detective Found a Match!
            </h3>
          </div>

          <div className="w-full md:max-w-xs">
            <ConfidenceMeter score={confidence_score} variant="both" />
          </div>
        </div>
      </div>

      <div className="space-y-6 p-5">
        {/* B. Side-by-Side Item Photos */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <ItemPhotoPanel item={lostItem} label="LOST ITEM" />
          <ItemPhotoPanel item={foundItem} label="FOUND ITEM" />
        </div>

        {/* C. AI Match Explanation */}
        <div className="space-y-3 rounded-xl border border-indigo-200 bg-indigo-50/60 p-4">
          <h4 className="flex items-center gap-2 text-sm font-semibold text-[#4F46E5]">
            <Sparkles className="h-4 w-4" />
            Why AI Thinks They Match
          </h4>

          <p className="text-sm leading-relaxed text-[#111827]">{ai_reason}</p>

          {factualPoints.length > 0 && (
            <ul className="grid gap-1.5 pt-1 sm:grid-cols-2">
              {factualPoints.map((point) => (
                <li
                  key={point}
                  className="flex items-start gap-2 text-xs text-[#64748B]"
                >
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#16A34A]" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* D. Lost vs Found Item Comparison */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <ItemComparisonColumn item={lostItem} heading="Lost Item Details" tone="lost" />
          <ItemComparisonColumn item={foundItem} heading="Found Item Details" tone="found" />
        </div>

        {/* Expandable More Details Section */}
        <div>
          <button
            type="button"
            aria-expanded={expanded}
            onClick={() => setExpanded((prev) => !prev)}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#E2E8F0] bg-slate-50 px-4 py-2.5 text-xs font-semibold text-[#111827] transition hover:border-indigo-300 hover:bg-indigo-50/50"
          >
            {expanded ? (
              <>
                <ChevronUp className="h-4 w-4 text-[#4F46E5]" />
                Hide Extra Details
              </>
            ) : (
              <>
                <ChevronDown className="h-4 w-4 text-[#4F46E5]" />
                View More Details
              </>
            )}
          </button>

          {expanded && (
            <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <ExpandedItemExtra item={lostItem} label="Lost Item Extra Details" />
              <ExpandedItemExtra item={foundItem} label="Found Item Extra Details" />
            </div>
          )}
        </div>

        {/* E. Quick Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] pt-4">
          <div className="flex flex-wrap items-center gap-2">
            {existingFoundClaim && (
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-2 rounded-xl border border-[#E2E8F0] bg-slate-50 px-3.5 py-2 text-xs font-semibold text-[#111827] transition hover:bg-slate-100"
              >
                <span>View Claim Status</span>
                <ClaimStatusBadge status={existingFoundClaim.status} />
              </Link>
            )}

            {isOwnFoundItem && (
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-[#4F46E5] transition hover:bg-indigo-100"
              >
                <ShieldCheck className="h-4 w-4" />
                Review Claim
              </Link>
            )}
          </div>

          <div className="flex w-full flex-wrap justify-end gap-3 sm:w-auto">
            {canClaimMatchedFound &&
              (currentUserId && onClaimFoundItem ? (
                <button
                  type="button"
                  onClick={() => onClaimFoundItem(foundItem)}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-green-300 bg-green-50 px-5 py-3 text-sm font-semibold text-[#16A34A] transition hover:bg-green-100 sm:w-auto"
                >
                  <ShieldCheck className="h-4 w-4" />
                  Claim This Item
                </button>
              ) : !currentUserId ? (
                <Link
                  to="/auth"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-green-300 bg-green-50 px-5 py-3 text-sm font-semibold text-[#16A34A] transition hover:bg-green-100 sm:w-auto"
                >
                  <ShieldCheck className="h-4 w-4" />
                  Claim This Item
                </Link>
              ) : null)}

            <Link
              to={`/items/${detailTargetId}`}
              className={`inline-flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold text-white shadow-xs transition sm:w-auto ${
                isHighConfidence
                  ? 'bg-[#16A34A] hover:bg-green-700'
                  : 'bg-[#4F46E5] hover:bg-indigo-700'
              }`}
            >
              View Item Details
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
});
