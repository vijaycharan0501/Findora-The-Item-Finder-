import { createClient, type SupabaseClient } from '@supabase/supabase-js';

function cleanEnvValue(value: string | undefined): string {
  if (!value) return '';
  return value.trim().replace(/^['"]+|['"]+$/g, '').trim();
}

const rawSupabaseUrl = cleanEnvValue(import.meta.env.VITE_SUPABASE_URL);
const rawPublishableKey = cleanEnvValue(import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY);

const isPlaceholderUrl = !rawSupabaseUrl || rawSupabaseUrl.includes('your-project-id');
const isPlaceholderKey =
  !rawPublishableKey || rawPublishableKey.includes('your_supabase_publishable_key');

function parseSupabaseOrigin(): { origin: string | null; error: string | null } {
  const missingVars: string[] = [];

  if (isPlaceholderUrl) {
    missingVars.push('VITE_SUPABASE_URL');
  }
  if (isPlaceholderKey) {
    missingVars.push('VITE_SUPABASE_PUBLISHABLE_KEY');
  }

  if (missingVars.length > 0) {
    return {
      origin: null,
      error: `Missing required Supabase environment variable(s): ${missingVars.join(', ')}. Add your public Supabase Project URL and Publishable Key to frontend/.env.local.`,
    };
  }

  try {
    const parsed = new URL(rawSupabaseUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return {
        origin: null,
        error: 'Invalid VITE_SUPABASE_URL: must start with https:// or http://.',
      };
    }

    if (parsed.pathname && parsed.pathname !== '/') {
      console.warn(
        `[FINDORA Supabase Config] VITE_SUPABASE_URL contained an extra path ("${parsed.pathname}"). Using base origin "${parsed.origin}" instead.`
      );
    }

    return { origin: parsed.origin, error: null };
  } catch {
    return {
      origin: null,
      error:
        'Invalid VITE_SUPABASE_URL format. Expected a base Project URL such as https://your-project-id.supabase.co.',
    };
  }
}

const { origin: supabaseOrigin, error: configError } = parseSupabaseOrigin();

export const supabaseConfigError: string | null = configError;
export const isSupabaseConfigured: boolean = supabaseConfigError === null && supabaseOrigin !== null;

if (supabaseConfigError) {
  console.error(`[FINDORA Supabase Config] ${supabaseConfigError}`);
}

/**
 * Initialized Supabase client using the clean base origin (no trailing paths)
 * so Auth, PostgREST, and Storage construct endpoints properly.
 */
export const supabase: SupabaseClient | null =
  isSupabaseConfigured && supabaseOrigin
    ? createClient(supabaseOrigin, rawPublishableKey)
    : null;

/**
 * Returns the initialized Supabase client or throws a clear error when
 * VITE_SUPABASE_URL or VITE_SUPABASE_PUBLISHABLE_KEY is missing/invalid.
 */
export function getSupabaseClient(): SupabaseClient {
  if (!supabase) {
    throw new Error(
      supabaseConfigError ??
        'Supabase client is not configured. Check VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in frontend/.env.local.'
    );
  }
  return supabase;
}
