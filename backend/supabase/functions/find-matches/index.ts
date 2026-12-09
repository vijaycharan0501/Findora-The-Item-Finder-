import { corsHeaders, errorResponse, jsonResponse } from '../_shared/cors.ts';
import { callGeminiJson } from '../_shared/geminiClient.ts';
import { HttpError, requireAuthenticatedUser } from '../_shared/supabaseAdmin.ts';

interface PublicItemRow {
  id: string;
  user_id: string;
  type: 'lost' | 'found';
  title: string;
  description: string;
  category: string;
  color: string | null;
  brand: string | null;
  distinctive_features: string | null;
  location_name: string;
  event_date: string;
  image_url: string | null;
  ai_tags: string[];
  status: 'active' | 'claimed' | 'returned';
  created_at: string;
}

interface FindMatchesRequest {
  itemId?: string;
}

interface GeminiMatchSuggestion {
  candidate_id?: string;
  confidence_score?: number;
  ai_reason?: string;
}

interface GeminiMatchResponse {
  matches?: GeminiMatchSuggestion[];
}

const PUBLIC_ITEM_SELECT =
  'id, user_id, type, title, description, category, color, brand, distinctive_features, location_name, event_date, image_url, ai_tags, status, created_at';

function toCandidateSummary(item: PublicItemRow) {
  return {
    id: item.id,
    type: item.type,
    title: item.title,
    category: item.category,
    brand: item.brand,
    color: item.color,
    distinctive_features: item.distinctive_features,
    description: item.description,
    location_name: item.location_name,
    event_date: item.event_date,
    ai_tags: item.ai_tags,
  };
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return errorResponse('Method not allowed. Use POST.', 405);
  }

  try {
    const { adminClient } = await requireAuthenticatedUser(req);

    const body = (await req.json()) as FindMatchesRequest;
    const itemId = body.itemId?.trim();
    if (!itemId) {
      throw new HttpError('itemId is required.', 400);
    }

    const { data: targetData, error: targetError } = await adminClient
      .from('items')
      .select(PUBLIC_ITEM_SELECT)
      .eq('id', itemId)
      .maybeSingle();

    if (targetError) {
      throw new HttpError(`Failed to load target item: ${targetError.message}`, 500);
    }

    const targetItem = targetData as PublicItemRow | null;
    if (!targetItem) {
      throw new HttpError('Item not found.', 404);
    }

    if (targetItem.status !== 'active') {
      return jsonResponse({
        matches: [],
        analyzedCount: 0,
        message: 'AI Detective only scans active Lost & Found cases.',
      });
    }

    const oppositeType = targetItem.type === 'lost' ? 'found' : 'lost';

    const { data: candidatesData, error: candidatesError } = await adminClient
      .from('items')
      .select(PUBLIC_ITEM_SELECT)
      .eq('type', oppositeType)
      .eq('status', 'active')
      .neq('id', targetItem.id)
      .order('created_at', { ascending: false })
      .limit(25);

    if (candidatesError) {
      throw new HttpError(`Failed to query candidate items: ${candidatesError.message}`, 500);
    }

    const candidates = (candidatesData ?? []) as PublicItemRow[];
    if (candidates.length === 0) {
      return jsonResponse({
        matches: [],
        analyzedCount: 0,
        message: `No active "${oppositeType}" reports are available to compare right now.`,
      });
    }

    const prompt = [
      'You are FINDORA, an expert AI Lost & Found Detective.',
      'Compare the TARGET item against the CANDIDATE items from the opposite Lost/Found pool.',
      'Evaluate semantic similarity of item type, category, brand/model, color, distinctive features, location proximity, and event date plausibility.',
      'Only return plausible matches with confidence_score >= 30 (0 to 100 scale). Return at most 5 matches sorted highest confidence first.',
      'Write each ai_reason in 1-2 simple, clear sentences explaining WHY they may match (or key differences if partial match).',
      '',
      `TARGET ITEM:\n${JSON.stringify(toCandidateSummary(targetItem), null, 2)}`,
      '',
      `CANDIDATE ITEMS (${oppositeType.toUpperCase()}):\n${JSON.stringify(
        candidates.map(toCandidateSummary),
        null,
        2
      )}`,
      '',
      'Return strictly JSON in this format:',
      '{',
      '  "matches": [',
      '    {',
      '      "candidate_id": "exact UUID from candidate list",',
      '      "confidence_score": 88,',
      '      "ai_reason": "Plain-English explanation"',
      '    }',
      '  ]',
      '}',
    ].join('\n');

    const geminiResult = await callGeminiJson<GeminiMatchResponse>([{ text: prompt }], 0.15);

    const candidateMap = new Map(candidates.map((c) => [c.id, c]));
    const dedupedByPair = new Map<
      string,
      {
        lost_item_id: string;
        found_item_id: string;
        confidence_score: number;
        ai_reason: string;
      }
    >();

    for (const suggestion of geminiResult.matches ?? []) {
      const candidateId = suggestion.candidate_id?.trim();
      if (!candidateId || !candidateMap.has(candidateId)) continue;

      const rawScore = Number(suggestion.confidence_score);
      if (!Number.isFinite(rawScore)) continue;
      const confidenceScore = Math.max(0, Math.min(100, Math.round(rawScore)));
      if (confidenceScore < 30) continue;

      const aiReason =
        suggestion.ai_reason?.trim() ||
        'AI Detective detected matching item characteristics across reports.';

      const lostItemId = targetItem.type === 'lost' ? targetItem.id : candidateId;
      const foundItemId = targetItem.type === 'found' ? targetItem.id : candidateId;
      const pairKey = `${lostItemId}:${foundItemId}`;

      const existing = dedupedByPair.get(pairKey);
      if (!existing || confidenceScore > existing.confidence_score) {
        dedupedByPair.set(pairKey, {
          lost_item_id: lostItemId,
          found_item_id: foundItemId,
          confidence_score: confidenceScore,
          ai_reason: aiReason,
        });
      }
    }

    const rowsToUpsert = Array.from(dedupedByPair.values());

    if (rowsToUpsert.length > 0) {
      const { error: upsertError } = await adminClient
        .from('matches')
        .upsert(rowsToUpsert, { onConflict: 'lost_item_id,found_item_id' });

      if (upsertError) {
        throw new HttpError(`Failed to save matches: ${upsertError.message}`, 500);
      }
    }

    // Fetch saved matches with opposite item details (preventing duplicates via DB unique constraint)
    const targetColumn = targetItem.type === 'lost' ? 'lost_item_id' : 'found_item_id';
    const oppositeColumn = targetItem.type === 'lost' ? 'found_item_id' : 'lost_item_id';

    const { data: savedMatches, error: fetchError } = await adminClient
      .from('matches')
      .select('id, lost_item_id, found_item_id, confidence_score, ai_reason, created_at')
      .eq(targetColumn, targetItem.id)
      .order('confidence_score', { ascending: false });

    if (fetchError) {
      throw new HttpError(`Matches saved, but failed to reload results: ${fetchError.message}`, 500);
    }

    const matchRows = (savedMatches ?? []) as Array<{
      id: string;
      lost_item_id: string;
      found_item_id: string;
      confidence_score: number;
      ai_reason: string;
      created_at: string;
    }>;

    const oppositeIds = Array.from(
      new Set(
        matchRows.map((row) =>
          oppositeColumn === 'found_item_id' ? row.found_item_id : row.lost_item_id
        )
      )
    );

    const oppositeItemsById = new Map<string, PublicItemRow>();
    if (oppositeIds.length > 0) {
      const { data: oppositeItems, error: oppError } = await adminClient
        .from('items')
        .select(PUBLIC_ITEM_SELECT)
        .in('id', oppositeIds)
        .eq('status', 'active');

      if (oppError) {
        throw new HttpError(`Failed to load matched item details: ${oppError.message}`, 500);
      }

      for (const item of (oppositeItems ?? []) as PublicItemRow[]) {
        oppositeItemsById.set(item.id, item);
      }
    }

    const formatted = matchRows
      .map((row) => {
        const oppId =
          oppositeColumn === 'found_item_id' ? row.found_item_id : row.lost_item_id;
        const matchedItem = oppositeItemsById.get(oppId);
        if (!matchedItem) return null;
        return {
          ...row,
          matched_item: matchedItem,
        };
      })
      .filter((entry): entry is NonNullable<typeof entry> => entry !== null);

    return jsonResponse({
      matches: formatted,
      analyzedCount: candidates.length,
    });
  } catch (err) {
    if (err instanceof HttpError) {
      return errorResponse(err.message, err.status);
    }
    console.error('[find-matches] Unexpected error:', err);
    return errorResponse('Unexpected error while scanning for matches.', 500);
  }
});
