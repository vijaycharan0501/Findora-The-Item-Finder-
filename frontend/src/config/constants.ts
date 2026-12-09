export const ITEM_CATEGORIES = [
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

export type ItemCategory = (typeof ITEM_CATEGORIES)[number];

export const ITEM_TYPES = ['lost', 'found'] as const;
export type ItemType = (typeof ITEM_TYPES)[number];

export const ITEM_STATUSES = ['active', 'claimed', 'returned'] as const;
export type ItemStatus = (typeof ITEM_STATUSES)[number];
