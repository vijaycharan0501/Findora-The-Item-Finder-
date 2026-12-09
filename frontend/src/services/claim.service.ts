import { getSupabaseClient } from '../lib/supabaseClient';
import type { ClaimRecord, ClaimWithItem, ReceivedClaim } from '../types/claim.types';
import type { ItemRecord } from '../types/item.types';

const PUBLIC_ITEM_COLUMNS =
  'id, user_id, type, title, description, category, color, brand, distinctive_features, location_name, event_date, image_url, ai_tags, status, created_at, updated_at';

export interface SubmitClaimInput {
  itemId: string;
  claimantId: string;
  message: string;
  verificationAnswer: string;
}

function mapClaimError(error: { code?: string; message: string }, fallback: string): Error {
  const lower = error.message.toLowerCase();
  if (error.code === '23505' || lower.includes('uq_claim_per_user_item')) {
    return new Error('You have already submitted a claim for this item.');
  }
  if (lower.includes('uq_one_approved_claim_per_item') || lower.includes('already been approved')) {
    return new Error('Another claim has already been approved for this item.');
  }
  if (error.code === '42501' || lower.includes('row-level security')) {
    return new Error(
      'You are not authorized for this action (you cannot claim your own item or items that are no longer active).'
    );
  }
  if (error.code === '42883' || error.code === 'PGRST202') {
    return new Error(
      'Database migration 004_claims_workflow.sql has not been executed yet in your Supabase SQL Editor.'
    );
  }
  return new Error(error.message || fallback);
}

export async function submitItemClaim(input: SubmitClaimInput): Promise<ClaimRecord> {
  const supabase = getSupabaseClient();
  const message = input.message.trim();
  const verificationAnswer = input.verificationAnswer.trim();

  if (message.length < 2) {
    throw new Error('Please write a brief claim message (at least 2 characters).');
  }
  if (verificationAnswer.length < 2) {
    throw new Error('Please provide ownership verification details (at least 2 characters).');
  }

  const { data, error } = await supabase
    .from('claims')
    .insert({
      item_id: input.itemId,
      claimant_id: input.claimantId,
      message,
      verification_answer: verificationAnswer,
      status: 'pending',
    })
    .select('id, item_id, claimant_id, message, verification_answer, status, created_at, updated_at')
    .single();

  if (error) {
    throw mapClaimError(error, 'Could not submit your claim.');
  }

  return data as ClaimRecord;
}

export async function getUserClaimForItem(
  itemId: string,
  claimantId: string
): Promise<ClaimRecord | null> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('claims')
    .select('id, item_id, claimant_id, message, verification_answer, status, created_at, updated_at')
    .eq('item_id', itemId)
    .eq('claimant_id', claimantId)
    .maybeSingle();

  if (error) {
    throw mapClaimError(error, 'Failed to check existing claim status.');
  }

  return (data as ClaimRecord | null) ?? null;
}

export async function listUserClaimsForItems(
  itemIds: string[],
  claimantId: string
): Promise<Record<string, ClaimRecord>> {
  if (itemIds.length === 0) return {};

  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('claims')
    .select('id, item_id, claimant_id, message, verification_answer, status, created_at, updated_at')
    .eq('claimant_id', claimantId)
    .in('item_id', itemIds);

  if (error || !data) {
    return {};
  }

  const byItemId: Record<string, ClaimRecord> = {};
  for (const claim of data as ClaimRecord[]) {
    byItemId[claim.item_id] = claim;
  }
  return byItemId;
}

export async function listMyClaims(claimantId: string): Promise<ClaimWithItem[]> {
  const supabase = getSupabaseClient();
  const { data: claimRows, error } = await supabase
    .from('claims')
    .select('id, item_id, claimant_id, message, verification_answer, status, created_at, updated_at')
    .eq('claimant_id', claimantId)
    .order('created_at', { ascending: false });

  if (error) {
    throw mapClaimError(error, 'Failed to load your submitted claims.');
  }

  const claims = (claimRows ?? []) as ClaimRecord[];
  if (claims.length === 0) return [];

  const itemIds = Array.from(new Set(claims.map((c) => c.item_id)));
  const { data: itemRows, error: itemsError } = await supabase
    .from('items')
    .select(PUBLIC_ITEM_COLUMNS)
    .in('id', itemIds);

  if (itemsError) {
    throw new Error(`Failed to load claimed item details: ${itemsError.message}`);
  }

  const itemsById = new Map<string, ItemRecord>();
  for (const item of (itemRows ?? []) as ItemRecord[]) {
    itemsById.set(item.id, item);
  }

  return claims.map((claim) => ({
    ...claim,
    item: itemsById.get(claim.item_id) ?? null,
  }));
}

export async function listReceivedClaims(ownerId: string): Promise<ReceivedClaim[]> {
  const supabase = getSupabaseClient();

  const { data: ownerItemsData, error: ownerItemsError } = await supabase
    .from('items')
    .select(PUBLIC_ITEM_COLUMNS)
    .eq('user_id', ownerId);

  if (ownerItemsError) {
    throw new Error(`Failed to load your items for claim review: ${ownerItemsError.message}`);
  }

  const ownerItems = (ownerItemsData ?? []) as ItemRecord[];
  if (ownerItems.length === 0) return [];

  const itemIds = ownerItems.map((it) => it.id);
  const itemsById = new Map(ownerItems.map((it) => [it.id, it]));

  const [claimsRes, verificationsRes] = await Promise.all([
    supabase
      .from('claims')
      .select(
        'id, item_id, claimant_id, message, verification_answer, status, created_at, updated_at'
      )
      .in('item_id', itemIds)
      .order('created_at', { ascending: false }),
    supabase
      .from('item_verifications')
      .select('item_id, private_verification_detail')
      .eq('owner_id', ownerId)
      .in('item_id', itemIds),
  ]);

  if (claimsRes.error) {
    throw mapClaimError(claimsRes.error, 'Failed to load incoming claims.');
  }

  const cluesByItemId = new Map<string, string>();
  if (!verificationsRes.error && verificationsRes.data) {
    for (const row of verificationsRes.data as Array<{
      item_id: string;
      private_verification_detail: string;
    }>) {
      cluesByItemId.set(row.item_id, row.private_verification_detail);
    }
  }

  return ((claimsRes.data ?? []) as ClaimRecord[]).map((claim) => ({
    ...claim,
    item: itemsById.get(claim.item_id) ?? null,
    private_verification_detail: cluesByItemId.get(claim.item_id) ?? null,
  }));
}

export async function reviewClaimDecision(
  claimId: string,
  decision: 'approved' | 'rejected'
): Promise<ClaimRecord> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.rpc('review_item_claim', {
    p_claim_id: claimId,
    p_decision: decision,
  });

  if (error) {
    throw mapClaimError(error, `Could not mark claim as ${decision}.`);
  }

  return data as ClaimRecord;
}

export async function markItemAsReturned(itemId: string): Promise<ItemRecord> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.rpc('mark_item_returned', {
    p_item_id: itemId,
  });

  if (error) {
    throw mapClaimError(error, 'Could not mark item as returned.');
  }

  return data as ItemRecord;
}

export async function withdrawPendingClaim(claimId: string): Promise<void> {
  const supabase = getSupabaseClient();
  const { error } = await supabase.from('claims').delete().eq('id', claimId);
  if (error) {
    throw mapClaimError(error, 'Could not withdraw pending claim.');
  }
}
