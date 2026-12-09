import type { ItemCategory, ItemStatus, ItemType } from '../config/constants';
import { getSupabaseClient } from '../lib/supabaseClient';
import type { ItemRecord } from '../types/item.types';

const ITEM_IMAGES_BUCKET = 'item-images';
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'] as const;

const PUBLIC_ITEM_COLUMNS =
  'id, user_id, type, title, description, category, color, brand, distinctive_features, location_name, event_date, image_url, ai_tags, status, created_at, updated_at';

export interface CreateItemInput {
  type: ItemType;
  title: string;
  description: string;
  category: ItemCategory;
  color?: string;
  brand?: string;
  distinctive_features?: string;
  location_name: string;
  event_date: string;
  imageFile?: File | null;
  ai_tags?: string[];
  privateVerificationDetail?: string;
}

export function validateImageFile(file: File): string | null {
  if (!ALLOWED_IMAGE_TYPES.includes(file.type as (typeof ALLOWED_IMAGE_TYPES)[number])) {
    return 'Please upload a JPEG, PNG, WebP, or GIF image.';
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return 'Image must be 5 MB or smaller.';
  }
  return null;
}

function getFileExtension(file: File): string {
  const fromName = file.name.split('.').pop()?.toLowerCase();
  if (fromName && /^[a-z0-9]+$/.test(fromName)) {
    return fromName;
  }
  const mimeMap: Record<string, string> = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/gif': 'gif',
  };
  return mimeMap[file.type] ?? 'jpg';
}

/**
 * Uploads an item image to the 'item-images' bucket under `<userId>/<filename>`
 * to satisfy storage RLS policies, then returns its public URL.
 */
export async function uploadItemImage(file: File, userId: string): Promise<string> {
  const validationError = validateImageFile(file);
  if (validationError) {
    throw new Error(validationError);
  }

  const supabase = getSupabaseClient();
  const ext = getFileExtension(file);
  const uniqueId =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : Math.random().toString(36).slice(2);
  const storagePath = `${userId}/${Date.now()}-${uniqueId}.${ext}`;

  const { error: uploadError } = await supabase.storage
    .from(ITEM_IMAGES_BUCKET)
    .upload(storagePath, file, {
      cacheControl: '3600',
      upsert: false,
      contentType: file.type,
    });

  if (uploadError) {
    throw new Error(`Image upload failed: ${uploadError.message}`);
  }

  const { data } = supabase.storage.from(ITEM_IMAGES_BUCKET).getPublicUrl(storagePath);
  if (!data?.publicUrl) {
    throw new Error('Image uploaded, but failed to generate a public URL.');
  }

  return data.publicUrl;
}

export async function createItemReport(
  input: CreateItemInput,
  userId: string
): Promise<ItemRecord> {
  const supabase = getSupabaseClient();

  let imageUrl: string | null = null;
  if (input.imageFile) {
    imageUrl = await uploadItemImage(input.imageFile, userId);
  }

  const payload = {
    user_id: userId,
    type: input.type,
    title: input.title.trim(),
    description: input.description.trim(),
    category: input.category,
    color: input.color?.trim() || null,
    brand: input.brand?.trim() || null,
    distinctive_features: input.distinctive_features?.trim() || null,
    location_name: input.location_name.trim(),
    event_date: input.event_date,
    image_url: imageUrl,
    ai_tags: input.ai_tags ?? [],
    status: 'active' as const,
  };

  const { data, error } = await supabase
    .from('items')
    .insert(payload)
    .select(PUBLIC_ITEM_COLUMNS)
    .single();

  if (error) {
    throw new Error(`Could not save report: ${error.message}`);
  }

  const createdItem = data as ItemRecord;

  const trimmedClue = input.privateVerificationDetail?.trim();
  if (trimmedClue && trimmedClue.length >= 2) {
    const { error: verificationError } = await supabase.from('item_verifications').insert({
      item_id: createdItem.id,
      owner_id: userId,
      private_verification_detail: trimmedClue,
    });

    if (verificationError) {
      throw new Error(
        `Item saved, but private verification note failed: ${verificationError.message}`
      );
    }
  }

  return createdItem;
}

export async function listActiveItems(): Promise<ItemRecord[]> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('items')
    .select(PUBLIC_ITEM_COLUMNS)
    .eq('status', 'active')
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(`Failed to load items: ${error.message}`);
  }

  return (data ?? []) as ItemRecord[];
}

export async function listUserItems(userId: string): Promise<ItemRecord[]> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('items')
    .select(PUBLIC_ITEM_COLUMNS)
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(`Failed to load your reports: ${error.message}`);
  }

  return (data ?? []) as ItemRecord[];
}

export async function getItemById(itemId: string): Promise<ItemRecord | null> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('items')
    .select(PUBLIC_ITEM_COLUMNS)
    .eq('id', itemId)
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to load item details: ${error.message}`);
  }

  return (data as ItemRecord | null) ?? null;
}

export async function getOwnerVerificationDetail(itemId: string): Promise<string | null> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('item_verifications')
    .select('private_verification_detail')
    .eq('item_id', itemId)
    .maybeSingle();

  if (error) {
    return null;
  }

  return data?.private_verification_detail ?? null;
}

export async function updateItemStatus(
  itemId: string,
  status: ItemStatus
): Promise<ItemRecord> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('items')
    .update({ status })
    .eq('id', itemId)
    .select(PUBLIC_ITEM_COLUMNS)
    .single();

  if (error) {
    throw new Error(`Could not update item status: ${error.message}`);
  }

  return data as ItemRecord;
}

export async function deleteItemReport(itemId: string): Promise<void> {
  const supabase = getSupabaseClient();
  const { error } = await supabase.from('items').delete().eq('id', itemId);

  if (error) {
    throw new Error(`Could not delete item: ${error.message}`);
  }
}
