// Hand-authored to mirror `supabase gen types typescript` output for the
// schema in supabase/migrations/. Once the project is linked to a real
// Supabase instance, regenerate with `npm run db:types` — this file should
// never drift from the DB by more than one un-synced migration.
//
// Each table's Row/Insert/Update are spelled out independently (not by
// indexing back into `Database[...]` from within its own definition) —
// self-referencing that way breaks TypeScript/supabase-js's generic
// inference for `.insert()`/`.update()` calls, silently collapsing the
// argument type to `never`.

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

type ProfilesRow = {
  id: string;
  username: string | null;
  full_name: string | null;
  avatar_url: string | null;
  city: string | null;
  role: 'user' | 'moderator' | 'admin';
  reward_points: number;
  is_banned: boolean;
  created_at: string;
  updated_at: string;
};

type CategoriesRow = {
  id: string;
  name: string;
  slug: string;
  icon: string | null;
  sort_order: number;
  created_at: string;
};

type ProductsRow = {
  id: string;
  name: string;
  brand: string | null;
  category_id: string | null;
  description: string | null;
  image_url: string | null;
  unit_size: string | null;
  unit_value: number | null;
  unit_measure: string | null;
  status: 'active' | 'pending' | 'rejected';
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

type BarcodesRow = {
  id: string;
  product_id: string;
  code: string;
  symbology: 'ean13' | 'ean8' | 'upc_a' | 'upc_e' | 'code128' | 'qr';
  created_at: string;
};

type StoresRow = {
  id: string;
  name: string;
  slug: string;
  store_type: 'supermarket' | 'hypermarket' | 'wholesale' | 'sari_sari' | 'other';
  logo_url: string | null;
  created_at: string;
};

type StoreBranchesRow = {
  id: string;
  store_id: string;
  branch_name: string;
  address: string | null;
  city: string | null;
  province: string | null;
  location: unknown | null;
  phone: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

type PricesRow = {
  id: string;
  product_id: string;
  branch_id: string;
  price: number;
  currency: string;
  source: 'official' | 'user_report' | 'receipt_ocr' | 'shelf_photo';
  status: 'pending' | 'approved' | 'flagged' | 'rejected';
  photo_url: string | null;
  receipt_id: string | null;
  reported_by: string | null;
  reported_at: string;
  verified_by: string | null;
  verified_at: string | null;
  notes: string | null;
  created_at: string;
};

type ReceiptsRow = {
  id: string;
  user_id: string;
  branch_id: string | null;
  image_url: string;
  ocr_status: 'pending' | 'processing' | 'completed' | 'failed';
  ocr_raw: Json | null;
  total_amount: number | null;
  purchased_at: string | null;
  created_at: string;
};

type ShoppingListsRow = {
  id: string;
  user_id: string;
  name: string;
  created_at: string;
  updated_at: string;
};

type ShoppingListItemsRow = {
  id: string;
  list_id: string;
  product_id: string;
  quantity: number;
  created_at: string;
};

type FavoritesRow = {
  id: string;
  user_id: string;
  product_id: string;
  created_at: string;
};

type PriceAlertsRow = {
  id: string;
  user_id: string;
  product_id: string;
  branch_id: string | null;
  target_price: number;
  is_active: boolean;
  triggered_at: string | null;
  created_at: string;
};

type NotificationsRow = {
  id: string;
  user_id: string;
  type: 'price_drop' | 'report_approved' | 'report_rejected' | 'badge_earned' | 'system';
  title: string;
  body: string;
  data: Json | null;
  is_read: boolean;
  created_at: string;
};

type ReportsRow = {
  id: string;
  reporter_id: string;
  target_type: 'price' | 'product' | 'store_branch';
  target_id: string;
  reason: 'incorrect_price' | 'fake' | 'duplicate' | 'inappropriate' | 'other';
  description: string | null;
  status: 'open' | 'reviewed' | 'dismissed' | 'action_taken';
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
};

type BadgesRow = {
  id: string;
  code: string;
  name: string;
  description: string | null;
  icon: string | null;
  points_required: number | null;
  created_at: string;
};

type UserBadgesRow = {
  id: string;
  user_id: string;
  badge_id: string;
  earned_at: string;
};

type DailyCheckinsRow = {
  id: string;
  user_id: string;
  checkin_date: string;
  created_at: string;
};

type RewardPointsLedgerRow = {
  id: string;
  user_id: string;
  points: number;
  reason:
    | 'price_submission'
    | 'receipt_upload'
    | 'price_verification'
    | 'daily_checkin'
    | 'badge_bonus'
    | 'admin_adjustment';
  reference_id: string | null;
  created_at: string;
};

type LatestBranchPricesRow = {
  price_id: string;
  product_id: string;
  branch_id: string;
  price: number;
  reported_at: string;
  source: string;
};

type ProductPriceSummaryRow = {
  product_id: string;
  sample_count: number;
  avg_price: number;
  min_price: number;
  max_price: number;
  lowest_price_branch_id: string | null;
  last_reported_at: string;
};

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: ProfilesRow;
        Insert: Partial<ProfilesRow> & { id: string };
        Update: Partial<ProfilesRow>;
        Relationships: [];
      };
      categories: {
        Row: CategoriesRow;
        Insert: Partial<CategoriesRow> & { name: string; slug: string };
        Update: Partial<CategoriesRow>;
        Relationships: [];
      };
      products: {
        Row: ProductsRow;
        Insert: Partial<ProductsRow> & { name: string };
        Update: Partial<ProductsRow>;
        Relationships: [
          {
            foreignKeyName: 'products_category_id_fkey';
            columns: ['category_id'];
            isOneToOne: false;
            referencedRelation: 'categories';
            referencedColumns: ['id'];
          },
        ];
      };
      barcodes: {
        Row: BarcodesRow;
        Insert: Partial<BarcodesRow> & { product_id: string; code: string };
        Update: Partial<BarcodesRow>;
        Relationships: [
          {
            foreignKeyName: 'barcodes_product_id_fkey';
            columns: ['product_id'];
            isOneToOne: false;
            referencedRelation: 'products';
            referencedColumns: ['id'];
          },
        ];
      };
      stores: {
        Row: StoresRow;
        Insert: Partial<StoresRow> & { name: string; slug: string };
        Update: Partial<StoresRow>;
        Relationships: [];
      };
      store_branches: {
        Row: StoreBranchesRow;
        Insert: Partial<StoreBranchesRow> & { store_id: string; branch_name: string };
        Update: Partial<StoreBranchesRow>;
        Relationships: [];
      };
      prices: {
        Row: PricesRow;
        Insert: Partial<PricesRow> & { product_id: string; branch_id: string; price: number };
        Update: Partial<PricesRow>;
        Relationships: [];
      };
      receipts: {
        Row: ReceiptsRow;
        Insert: Partial<ReceiptsRow> & { user_id: string; image_url: string };
        Update: Partial<ReceiptsRow>;
        Relationships: [];
      };
      shopping_lists: {
        Row: ShoppingListsRow;
        Insert: Partial<ShoppingListsRow> & { user_id: string };
        Update: Partial<ShoppingListsRow>;
        Relationships: [];
      };
      shopping_list_items: {
        Row: ShoppingListItemsRow;
        Insert: Partial<ShoppingListItemsRow> & { list_id: string; product_id: string };
        Update: Partial<ShoppingListItemsRow>;
        Relationships: [];
      };
      favorites: {
        Row: FavoritesRow;
        Insert: Partial<FavoritesRow> & { user_id: string; product_id: string };
        Update: Partial<FavoritesRow>;
        Relationships: [];
      };
      price_alerts: {
        Row: PriceAlertsRow;
        Insert: Partial<PriceAlertsRow> & { user_id: string; product_id: string; target_price: number };
        Update: Partial<PriceAlertsRow>;
        Relationships: [];
      };
      notifications: {
        Row: NotificationsRow;
        Insert: Partial<NotificationsRow> & {
          user_id: string;
          type: NotificationsRow['type'];
          title: string;
          body: string;
        };
        Update: Partial<NotificationsRow>;
        Relationships: [];
      };
      reports: {
        Row: ReportsRow;
        Insert: Partial<ReportsRow> & {
          reporter_id: string;
          target_type: ReportsRow['target_type'];
          target_id: string;
          reason: ReportsRow['reason'];
        };
        Update: Partial<ReportsRow>;
        Relationships: [];
      };
      badges: {
        Row: BadgesRow;
        Insert: Partial<BadgesRow> & { code: string; name: string };
        Update: Partial<BadgesRow>;
        Relationships: [];
      };
      user_badges: {
        Row: UserBadgesRow;
        Insert: Partial<UserBadgesRow> & { user_id: string; badge_id: string };
        Update: Partial<UserBadgesRow>;
        Relationships: [];
      };
      daily_checkins: {
        Row: DailyCheckinsRow;
        Insert: Partial<DailyCheckinsRow> & { user_id: string };
        Update: Partial<DailyCheckinsRow>;
        Relationships: [];
      };
      reward_points_ledger: {
        Row: RewardPointsLedgerRow;
        Insert: Partial<RewardPointsLedgerRow> & {
          user_id: string;
          points: number;
          reason: RewardPointsLedgerRow['reason'];
        };
        Update: Partial<RewardPointsLedgerRow>;
        Relationships: [];
      };
    };
    Views: {
      latest_branch_prices: {
        Row: LatestBranchPricesRow;
        Relationships: [];
      };
      product_price_summary: {
        Row: ProductPriceSummaryRow;
        Relationships: [];
      };
    };
    Functions: {
      nearby_branches: {
        Args: {
          p_lat: number;
          p_lng: number;
          p_radius_meters?: number;
          p_limit?: number;
        };
        Returns: {
          branch_id: string;
          store_id: string;
          store_name: string;
          store_slug: string;
          branch_name: string;
          address: string | null;
          distance_meters: number;
        }[];
      };
      nearby_product_prices: {
        Args: {
          p_product_id: string;
          p_lat: number;
          p_lng: number;
          p_radius_meters?: number;
          p_limit?: number;
        };
        Returns: {
          branch_id: string;
          store_id: string;
          store_name: string;
          store_slug: string;
          branch_name: string;
          price: number;
          reported_at: string;
          distance_meters: number;
        }[];
      };
      product_price_comparison: {
        Args: { p_product_id: string };
        Returns: {
          branch_id: string;
          store_id: string;
          store_name: string;
          store_slug: string;
          branch_name: string;
          price: number;
          reported_at: string;
        }[];
      };
      record_daily_checkin: {
        Args: Record<string, never>;
        Returns: number;
      };
    };
  };
}
