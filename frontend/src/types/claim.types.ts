import type { ItemRecord } from './item.types';

export type ClaimStatus = 'pending' | 'approved' | 'rejected';

export interface ClaimRecord {
  id: string;
  item_id: string;
  claimant_id: string;
  message: string;
  verification_answer: string;
  status: ClaimStatus;
  created_at: string;
  updated_at?: string;
}

export interface ItemVerificationRecord {
  id: string;
  item_id: string;
  owner_id: string;
  private_verification_detail: string;
  created_at: string;
  updated_at?: string;
}

export interface ClaimWithItem extends ClaimRecord {
  item: ItemRecord | null;
}

export interface ReceivedClaim extends ClaimWithItem {
  private_verification_detail: string | null;
}
