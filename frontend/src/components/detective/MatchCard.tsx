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
    <div className="group relative overflow-hidden rounded-xl border border-slate-800 bg-slate-950">
      <div className="h-52 w-full overflow-hidden bg-slate-950">
        {item.image_url ? (
          <img
            src={item.image_url}
            alt={`${label}: ${item.title}`}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-slate-600">
            <ImageOff className="h-8 w-8" />
            <span className="text-xs">No photo uploaded</span>
          </div>
        )}
      </div>

      <span
        className={`absolute top-3 left-3 inline-flex items-center rounded-full px-3 py-1 text-[11px] font-bold tracking-wider uppercase shadow-md ${
          isLost ? 'bg-rose-500 text-white' : 'bg-emerald-400 text-slate-950'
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
      ? 'border-rose-500/25 bg-rose-950/15 text-rose-300'
      : 'border-emerald-500/25 bg-emerald-950/15 text-emerald-300';

  return (
    <div className={`space-y-3 rounded-xl border p-4 ${accent}`}>
      <p className="text-xs font-bold tracking-wider uppercase">{heading}</p>

      <div className="space-y-2 text-xs">
        <div>
          <span className="text-slate-400">Item Title</span>
          <p className="mt-0.5 text-sm font-semibold text-white">{item.title}</p>
        </div>

        <div className="grid grid-cols-2 gap-2 pt-1">
          <div>
            <span className="text-slate-400">Category</span>
            <p className="mt-0.5 inline-flex items-center gap-1 font-medium text-slate-200">
              <Tag className="h-3 w-3 text-indigo-400" />
              {item.category}
            </p>
          </div>

          <div>
            <span className="text-slate-400">Primary Color</span>
            <p className="mt-0.5 font-medium text-slate-200">
              {item.color || 'Not specified'}
            </p>
          </div>
        </div>

        {item.brand && (
          <div>
            <span className="text-slate-400">Brand / Model</span>
            <p className="mt-0.5 font-medium text-slate-200">{item.brand}</p>
          </div>
        )}

        {item.location_name && (
          <div>
            <span className="text-slate-400">Report Location</span>
            <p className="mt-0.5 inline-flex items-center gap-1 font-medium text-slate-200">
              <MapPin className="h-3 w-3 shrink-0 text-indigo-400" />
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
    <div className="space-y-2.5 rounded-xl border border-slate-800 bg-slate-900/70 p-4 text-xs">
      <div className="flex items-center justify-between gap-2">
        <span className="font-semibold text-white">{label}</span>
        <Link
          to={`/items/${item.id}`}
          className="font-semibold text-indigo-400 hover:text-indigo-300"
        >
          Open Full Page →
        </Link>
      </div>

      <div>
        <span className="text-slate-400">Description</span>
        <p className="mt-0.5 leading-relaxed text-slate-200">
          {item.description || 'No description provided.'}
        </p>
      </div>

      <div>
        <span className="text-slate-400">Distinctive Features</span>
        <p className="mt-0.5 text-slate-200">
          {item.distinctive_features || 'None listed'}
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-slate-400">
        <span className="inline-flex items-center gap-1">
          <Calendar className="h-3.5 w-3.5 text-indigo-400" />
          Reported: {item.event_date}
        </span>
      </div>

      {item.ai_tags && item.ai_tags.length > 0 && (
        <div className="flex flex-wrap gap-1.5 pt-1">
          {item.ai_tags.map((tag) => (
            <span
              key={tag}
              className="rounded-full bg-indigo-500/15 px-2 py-0.5 text-[11px] text-indigo-300"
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
      className={`overflow-hidden rounded-2xl border bg-gradient-to-b from-slate-900/95 via-slate-950 to-slate-950 shadow-xl transition duration-300 hover:-translate-y-0.5 ${
        isHighConfidence
          ? 'border-emerald-500/35 shadow-emerald-950/30 hover:border-emerald-400/60'
          : 'border-indigo-500/30 shadow-indigo-950/30 hover:border-indigo-400/60'
      }`}
    >
      {/* A. Match Header */}
      <div className="border-b border-slate-800/80 bg-gradient-to-r from-indigo-950/60 via-slate-900/90 to-slate-900/80 p-5">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-400/30 bg-indigo-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-200">
                <Sparkles className="h-3 w-3 text-indigo-300" />
                Potential Match
              </span>
              {isHighConfidence && (
                <span className="inline-flex items-center rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                  Top Detective Lead
                </span>
              )}
            </div>

            <h3 className="flex items-center gap-2 text-lg font-bold tracking-tight text-white sm:text-xl">
              <Radar className="h-5 w-5 text-indigo-400" />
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
        <div className="space-y-3 rounded-xl border border-indigo-500/25 bg-indigo-950/20 p-4">
          <h4 className="flex items-center gap-2 text-sm font-semibold text-indigo-200">
            <Sparkles className="h-4 w-4 text-indigo-400" />
            Why AI Thinks They Match
          </h4>

          <p className="text-sm leading-relaxed text-slate-200">{ai_reason}</p>

          {factualPoints.length > 0 && (
            <ul className="grid gap-1.5 pt-1 sm:grid-cols-2">
              {factualPoints.map((point) => (
                <li
                  key={point}
                  className="flex items-start gap-2 text-xs text-slate-300"
                >
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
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
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-800 bg-slate-900/70 px-4 py-2.5 text-xs font-semibold text-slate-200 transition hover:border-indigo-500/40 hover:bg-slate-900"
          >
            {expanded ? (
              <>
                <ChevronUp className="h-4 w-4 text-indigo-400" />
                Hide Extra Details
              </>
            ) : (
              <>
                <ChevronDown className="h-4 w-4 text-indigo-400" />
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
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800/80 pt-4">
          <div className="flex flex-wrap items-center gap-2">
            {existingFoundClaim && (
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-200 transition hover:bg-slate-800"
              >
                <span>View Claim Status</span>
                <ClaimStatusBadge status={existingFoundClaim.status} />
              </Link>
            )}

            {isOwnFoundItem && (
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-400/35 bg-indigo-500/15 px-3.5 py-2 text-xs font-semibold text-indigo-200 transition hover:bg-indigo-500/25"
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
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-5 py-3 text-sm font-semibold text-emerald-300 transition hover:bg-emerald-500/25 sm:w-auto"
                >
                  <ShieldCheck className="h-4 w-4" />
                  Claim This Item
                </button>
              ) : !currentUserId ? (
                <Link
                  to="/auth"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-5 py-3 text-sm font-semibold text-emerald-300 transition hover:bg-emerald-500/25 sm:w-auto"
                >
                  <ShieldCheck className="h-4 w-4" />
                  Claim This Item
                </Link>
              ) : null)}

            <Link
              to={`/items/${detailTargetId}`}
              className={`inline-flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold transition sm:w-auto ${
                isHighConfidence
                  ? 'bg-emerald-500 text-slate-950 shadow-lg shadow-emerald-500/20 hover:bg-emerald-400'
                  : 'bg-indigo-500 text-white shadow-lg shadow-indigo-500/20 hover:bg-indigo-400'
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
