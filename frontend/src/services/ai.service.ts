import {
  FunctionsFetchError,
  FunctionsHttpError,
  FunctionsRelayError,
} from '@supabase/supabase-js';
import type { ItemType } from '../config/constants';
import { getSupabaseClient } from '../lib/supabaseClient';
import type { ItemRecord } from '../types/item.types';
import type { AiItemAnalysis, MatchRecord, MatchWithItem } from '../types/match.types';

const PUBLIC_ITEM_COLUMNS =
  'id, user_id, type, title, description, category, color, brand, distinctive_features, location_name, event_date, image_url, ai_tags, status, created_at, updated_at';

const EDGE_FUNCTION_TIMEOUT_MS = 30000;

interface AnalyzeParams {
  imageFile?: File | null;
  title?: string;
  description?: string;
  itemType: ItemType;
}

interface FindMatchesResponse {
  matches: MatchWithItem[];
  analyzedCount: number;
  message?: string;
}

async function fileToResizedBase64(
  file: File
): Promise<{ base64: string; mimeType: string }> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });

  // Resize photos to <= 800px JPEG so Edge Function payloads stay small and fast
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Invalid image file.'));
    el.src = dataUrl;
  });

  const maxDim = 800;
  const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
  const width = Math.max(1, Math.round(img.width * scale));
  const height = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    const base64Part = dataUrl.split(',')[1] ?? '';
    return { base64: base64Part, mimeType: file.type || 'image/jpeg' };
  }

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);
  const jpegDataUrl = canvas.toDataURL('image/jpeg', 0.78);
  return {
    base64: jpegDataUrl.split(',')[1] ?? '',
    mimeType: 'image/jpeg',
  };
}

async function extractEdgeFunctionError(
  error: unknown,
  functionName: string
): Promise<string> {
  if (error instanceof FunctionsHttpError || error instanceof FunctionsRelayError) {
    const response = error.context;
    if (response instanceof Response) {
      let rawBody = '';
      try {
        rawBody = await response.text();
      } catch {
        rawBody = '';
      }

      if (rawBody) {
        try {
          const parsed = JSON.parse(rawBody) as {
            error?: string;
            message?: string;
            msg?: string;
          };
          const detail = parsed.error || parsed.message || parsed.msg;
          if (detail) {
            console.error(
              `[FINDORA AI] Edge Function "${functionName}" returned HTTP ${response.status}: ${detail}`
            );
            return detail;
          }
        } catch {
          // Response body was plain text or HTML rather than JSON
        }
      }

      const fallback = `Edge Function "${functionName}" failed with HTTP ${response.status}${
        rawBody ? `: ${rawBody.slice(0, 160)}` : ''
      }.`;
      console.error(`[FINDORA AI] ${fallback}`);
      return fallback;
    }
  }

  if (error instanceof FunctionsFetchError) {
    const cause =
      error.context instanceof Error
        ? error.context.message
        : typeof error.context === 'string'
          ? error.context
          : '';

    console.error(`[FINDORA AI] Network/CORS fetch failure invoking "${functionName}":`, {
      message: error.message,
      cause,
    });

    if (cause.toLowerCase().includes('abort')) {
      return `Request to "${functionName}" timed out after ${
        EDGE_FUNCTION_TIMEOUT_MS / 1000
      }s. Please try again.`;
    }

    return `Network or CORS error reaching "${functionName}"${
      cause ? ` (${cause})` : ''
    }. Check your browser Network tab / console or try again in a moment.`;
  }

  if (error instanceof Error) {
    console.error(`[FINDORA AI] Unexpected error invoking "${functionName}":`, error.message);
    return error.message;
  }

  return `Unexpected error invoking "${functionName}".`;
}

async function invokeEdgeFunction<TResponse>(
  functionName: string,
  body: Record<string, unknown>
): Promise<TResponse> {
  const supabase = getSupabaseClient();

  const {
    data: { session },
    error: sessionError,
  } = await supabase.auth.getSession();

  if (sessionError) {
    throw new Error(`Unable to verify your login session: ${sessionError.message}`);
  }

  if (!session?.access_token) {
    throw new Error('Please sign in again before running AI Detective.');
  }

  const invokeOnce = () =>
    supabase.functions.invoke<TResponse>(functionName, {
      body,
      headers: {
        Authorization: `Bearer ${session.access_token}`,
      },
      timeout: EDGE_FUNCTION_TIMEOUT_MS,
    });

  let result = await invokeOnce();

  // Retry once on transient network/cold-start fetch errors
  if (result.error instanceof FunctionsFetchError) {
    await new Promise((resolve) => setTimeout(resolve, 600));
    result = await invokeOnce();
  }

  if (result.error) {
    throw new Error(await extractEdgeFunctionError(result.error, functionName));
  }

  if (!result.data) {
    throw new Error(`Edge Function "${functionName}" returned an empty response.`);
  }

  return result.data;
}

export async function analyzeItemWithAi(params: AnalyzeParams): Promise<AiItemAnalysis> {
  let imageBase64: string | undefined;
  let mimeType: string | undefined;

  if (params.imageFile) {
    const encoded = await fileToResizedBase64(params.imageFile);
    imageBase64 = encoded.base64;
    mimeType = encoded.mimeType;
  }

  const data = await invokeEdgeFunction<{ analysis: AiItemAnalysis }>('analyze-item', {
    imageBase64,
    mimeType,
    title: params.title,
    description: params.description,
    itemType: params.itemType,
  });

  if (!data?.analysis) {
    throw new Error('AI analysis returned no structured data.');
  }

  return data.analysis;
}

export async function findMatchesForItem(itemId: string): Promise<FindMatchesResponse> {
  const data = await invokeEdgeFunction<FindMatchesResponse>('find-matches', { itemId });

  return {
    matches: data?.matches ?? [],
    analyzedCount: data?.analyzedCount ?? 0,
    message: data?.message,
  };
}

export async function getMatchesForItem(
  itemId: string,
  itemType: ItemType
): Promise<MatchWithItem[]> {
  const supabase = getSupabaseClient();
  const targetColumn = itemType === 'lost' ? 'lost_item_id' : 'found_item_id';
  const oppositeColumn = itemType === 'lost' ? 'found_item_id' : 'lost_item_id';

  const { data: matchRows, error } = await supabase
    .from('matches')
    .select('id, lost_item_id, found_item_id, confidence_score, ai_reason, created_at')
    .eq(targetColumn, itemId)
    .order('confidence_score', { ascending: false });

  if (error) {
    throw new Error(`Failed to load saved AI matches: ${error.message}`);
  }

  const matches = (matchRows ?? []) as MatchRecord[];
  if (matches.length === 0) return [];

  const oppositeIds = Array.from(
    new Set(
      matches.map((m) => (oppositeColumn === 'found_item_id' ? m.found_item_id : m.lost_item_id))
    )
  );

  const { data: itemsData, error: itemsError } = await supabase
    .from('items')
    .select(PUBLIC_ITEM_COLUMNS)
    .in('id', oppositeIds);

  if (itemsError) {
    throw new Error(`Failed to load matched items: ${itemsError.message}`);
  }

  const itemsById = new Map<string, ItemRecord>();
  for (const row of (itemsData ?? []) as ItemRecord[]) {
    itemsById.set(row.id, row);
  }

  return matches
    .map((match) => {
      const oppId =
        oppositeColumn === 'found_item_id' ? match.found_item_id : match.lost_item_id;
      const matchedItem = itemsById.get(oppId);
      if (!matchedItem) return null;
      return {
        ...match,
        matched_item: matchedItem,
      };
    })
    .filter((entry): entry is MatchWithItem => entry !== null);
}

export async function getTopMatchScoresByItem(): Promise<Record<string, number>> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('matches')
    .select('lost_item_id, found_item_id, confidence_score');

  if (error || !data) {
    return {};
  }

  const bestByItem: Record<string, number> = {};
  for (const row of data as Array<{
    lost_item_id: string;
    found_item_id: string;
    confidence_score: number;
  }>) {
    bestByItem[row.lost_item_id] = Math.max(
      bestByItem[row.lost_item_id] ?? 0,
      row.confidence_score
    );
    bestByItem[row.found_item_id] = Math.max(
      bestByItem[row.found_item_id] ?? 0,
      row.confidence_score
    );
  }

  return bestByItem;
}

export async function listActiveMatches(): Promise<MatchRecord[]> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('matches')
    .select('id, lost_item_id, found_item_id, confidence_score, ai_reason, created_at')
    .order('confidence_score', { ascending: false });

  if (error) {
    throw new Error(`Failed to load AI Detective matches: ${error.message}`);
  }

  return (data ?? []) as MatchRecord[];
}
