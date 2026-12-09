import type { ItemCategory, ItemStatus, ItemType } from '../config/constants';

export interface ItemRecord {
  id: string;
  user_id: string;
  type: ItemType;
  title: string;
  description: string;
  category: ItemCategory;
  color: string | null;
  brand: string | null;
  distinctive_features: string | null;
  location_name: string;
  event_date: string;
  image_url: string | null;
  ai_tags: string[];
  status: ItemStatus;
  created_at: string;
  updated_at?: string;
}
