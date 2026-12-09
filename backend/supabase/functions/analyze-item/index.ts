import { corsHeaders, errorResponse, jsonResponse } from '../_shared/cors.ts';
import {
  callGeminiJson,
  VALID_CATEGORIES,
  type GeminiPart,
  type ValidCategory,
} from '../_shared/geminiClient.ts';
import { HttpError, requireAuthenticatedUser } from '../_shared/supabaseAdmin.ts';

interface AnalyzeRequestBody {
  imageBase64?: string;
  mimeType?: string;
  title?: string;
  description?: string;
  itemType?: 'lost' | 'found';
}

interface RawGeminiAnalysis {
  title?: string;
  category?: string;
  color?: string | null;
  brand?: string | null;
  distinctive_features?: string | null;
  description?: string;
  ai_tags?: string[];
}

function normalizeCategory(raw: string | undefined): ValidCategory {
  if (!raw) return 'Other';
  const match = VALID_CATEGORIES.find(
    (cat) => cat.toLowerCase() === raw.trim().toLowerCase()
  );
  return match ?? 'Other';
}

function normalizeTags(rawTags: string[] | undefined): string[] {
  if (!Array.isArray(rawTags)) return [];
  const unique = new Set<string>();
  for (const tag of rawTags) {
    if (typeof tag === 'string') {
      const cleaned = tag.trim().toLowerCase().replace(/^#/, '');
      if (cleaned.length >= 2 && cleaned.length <= 32) {
        unique.add(cleaned);
      }
    }
    if (unique.size >= 8) break;
  }
  return Array.from(unique);
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return errorResponse('Method not allowed. Use POST.', 405);
  }

  try {
    await requireAuthenticatedUser(req);

    const body = (await req.json()) as AnalyzeRequestBody;
    const hasImage = Boolean(body.imageBase64 && body.imageBase64.trim().length > 0);
    const hasText = Boolean(
      (body.title && body.title.trim().length > 0) ||
        (body.description && body.description.trim().length > 0)
    );

    if (!hasImage && !hasText) {
      throw new HttpError(
        'Please attach a photo or enter a short title/description before running AI analysis.',
        400
      );
    }

    const prompt = [
      'You are FINDORA, an AI Lost & Found Detective.',
      `Analyze the provided ${body.itemType === 'found' ? 'found' : 'lost'} item photo and/or text notes.`,
      `User-provided title (optional): ${body.title?.trim() || 'None'}`,
      `User-provided description (optional): ${body.description?.trim() || 'None'}`,
      '',
      'Extract clean, accurate attributes strictly as JSON with these exact keys:',
      '{',
      '  "title": "Short clear item title (2-7 words)",',
      `  "category": "Exactly one of: ${VALID_CATEGORIES.join(' | ')}",`,
      '  "color": "Primary color(s) or null if unknown",',
      '  "brand": "Brand or model name or null if unknown",',
      '  "distinctive_features": "Visible scratches, stickers, cases, patterns, engravings, or null",',
      '  "description": "Concise 1-2 sentence objective description of the item",',
      '  "ai_tags": ["4 to 8 short lowercase search keywords without #"]',
      '}',
    ].join('\n');

    const parts: GeminiPart[] = [{ text: prompt }];

    if (hasImage && body.imageBase64) {
      parts.push({
        inline_data: {
          mime_type: body.mimeType || 'image/jpeg',
          data: body.imageBase64,
        },
      });
    }

    const raw = await callGeminiJson<RawGeminiAnalysis>(parts, 0.2);

    const analysis = {
      title: raw.title?.trim() || body.title?.trim() || 'Unidentified Item',
      category: normalizeCategory(raw.category),
      color: raw.color?.trim() || null,
      brand: raw.brand?.trim() || null,
      distinctive_features: raw.distinctive_features?.trim() || null,
      description: raw.description?.trim() || body.description?.trim() || '',
      ai_tags: normalizeTags(raw.ai_tags),
    };

    return jsonResponse({ analysis });
  } catch (err) {
    if (err instanceof HttpError) {
      return errorResponse(err.message, err.status);
    }
    console.error('[analyze-item] Unexpected error:', err);
    return errorResponse('Unexpected error while analyzing item.', 500);
  }
});
