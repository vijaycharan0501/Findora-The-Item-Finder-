import type { ItemCategory } from '../config/constants';
import type { ItemRecord } from './item.types';

export interface MatchRecord {
  id: string;
  lost_item_id: string;
  found_item_id: string;
  confidence_score: number;
  ai_reason: string;
  created_at: string;
}

export interface MatchWithItem extends MatchRecord {
  matched_item: ItemRecord;
}

export interface MatchPair extends MatchRecord {
  lost_item: ItemRecord;
  found_item: ItemRecord;
}

export interface AiItemAnalysis {
  title: string;
  category: ItemCategory;
  color: string | null;
  brand: string | null;
  distinctive_features: string | null;
  description: string;
  ai_tags: string[];
}
