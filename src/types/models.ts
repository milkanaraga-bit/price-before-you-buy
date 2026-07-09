import type { Database } from './database';

export type Product = Database['public']['Tables']['products']['Row'];
export type Category = Database['public']['Tables']['categories']['Row'];
export type Barcode = Database['public']['Tables']['barcodes']['Row'];
export type Store = Database['public']['Tables']['stores']['Row'];
export type StoreBranch = Database['public']['Tables']['store_branches']['Row'];
export type Price = Database['public']['Tables']['prices']['Row'];
export type Profile = Database['public']['Tables']['profiles']['Row'];
export type ProductPriceSummary = Database['public']['Views']['product_price_summary']['Row'];

/** One row of the price comparison list: a branch's current price for a
 * product, joined with its store. This is the exact shape the "SM ₱18,
 * Puregold ₱16, DALI ₱15..." screen renders. */
export interface BranchPriceEntry {
  branchId: string;
  storeId: string;
  storeName: string;
  storeSlug: string;
  branchName: string;
  price: number;
  reportedAt: string;
  distanceMeters: number | null;
}

export interface ProductWithSummary extends Product {
  category: Category | null;
  barcodes: Barcode[];
  summary: ProductPriceSummary | null;
}
