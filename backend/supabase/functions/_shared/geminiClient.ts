import { HttpError } from './supabaseAdmin.ts';

export const VALID_CATEGORIES = [
  'Electronics',
  'Wallets & IDs',
  'Keys',
  'Bags & Backpacks',
  'Clothing & Accessories',
  'Bottles & Gear',
  'Books & Stationery',
  'Jewelry',
  'Other',
] as const;

export type ValidCategory = (typeof VALID_CATEGORIES)[number];

export interface GeminiPart {
  text?: string;
  inline_data?: {
    mime_type: string;
    data: string;
  };
}

interface GeminiApiResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>;
    };
  }>;
  error?: {
    message?: string;
  };
}

const GEMINI_TIMEOUT_MS = 25000;

/**
 * Calls Google Gemini generateContent with structured JSON output using the
 * server-side GEMINI_API_KEY secret.
 */
export async function callGeminiJson<T>(
  parts: GeminiPart[],
  temperature = 0.2
): Promise<T> {
  const apiKey = Deno.env.get('GEMINI_API_KEY')?.trim();
  if (!apiKey) {
    throw new HttpError(
      'GEMINI_API_KEY is not configured in Supabase Edge Function secrets.',
      500
    );
  }

  const model = Deno.env.get('GEMINI_MODEL')?.trim() || 'gemini-2.5-flash';
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

  const controller = new AbortController();
  const timerId = setTimeout(() => controller.abort(), GEMINI_TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        contents: [{ role: 'user', parts }],
        generationConfig: {
          temperature,
          responseMimeType: 'application/json',
        },
      }),
      signal: controller.signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new HttpError('Gemini AI request timed out. Please try again.', 504);
    }
    throw new HttpError(
      `Failed to reach Gemini API: ${err instanceof Error ? err.message : 'Network error'}`,
      502
    );
  } finally {
    clearTimeout(timerId);
  }

  const rawBody = await response.text();
  let payload: GeminiApiResponse | null = null;
  try {
    payload = JSON.parse(rawBody) as GeminiApiResponse;
  } catch {
    if (!response.ok) {
      throw new HttpError(
        `Gemini API returned HTTP ${response.status}: ${rawBody.slice(0, 200)}`,
        502
      );
    }
    throw new HttpError('Gemini API returned a non-JSON response.', 502);
  }

  if (!response.ok) {
    const detail = payload?.error?.message ?? `Gemini API returned status ${response.status}`;
    throw new HttpError(`AI service error: ${detail}`, 502);
  }

  const rawText = payload?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) {
    throw new HttpError('AI service returned an empty response.', 502);
  }

  const cleanedJson = rawText
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '');

  try {
    return JSON.parse(cleanedJson) as T;
  } catch {
    throw new HttpError('AI service returned malformed JSON output.', 502);
  }
}
