import { supabase } from '@/lib/supabase';
import type { BranchPriceEntry, Category, ProductWithSummary } from '@/types/models';

/** Scanner entry point: barcode -> product. Returns null (not throws) on
 * "not found" — that's an expected, common outcome (the product isn't in
 * the catalog yet), not an error condition. */
export async function getProductByBarcode(code: string): Promise<ProductWithSummary | null> {
  const { data: barcode, error: barcodeError } = await supabase
    .from('barcodes')
    .select('product_id')
    .eq('code', code)
    .maybeSingle();

  if (barcodeError) throw barcodeError;
  if (!barcode) return null;

  return getProductById(barcode.product_id);
}

export async function getProductById(productId: string): Promise<ProductWithSummary | null> {
  const [{ data: product, error: productError }, { data: summary, error: summaryError }] =
    await Promise.all([
      supabase
        .from('products')
        .select('*, category:categories(*), barcodes(*)')
        .eq('id', productId)
        .maybeSingle(),
      supabase.from('product_price_summary').select('*').eq('product_id', productId).maybeSingle(),
    ]);

  if (productError) throw productError;
  if (summaryError) throw summaryError;
  if (!product) return null;

  return { ...product, summary: summary ?? null };
}

/** The price-comparison list for a product: current price per branch,
 * cheapest first, across ALL branches (no location filter). Use
 * getNearbyProductPrices when the user has granted location access — this
 * is the fallback/"see all stores" path. */
export async function getProductPriceComparison(productId: string): Promise<BranchPriceEntry[]> {
  const { data, error } = await supabase.rpc('product_price_comparison', {
    p_product_id: productId,
  });

  if (error) throw error;

  return (data ?? []).map((row) => ({
    branchId: row.branch_id,
    storeId: row.store_id,
    storeName: row.store_name,
    storeSlug: row.store_slug,
    branchName: row.branch_name,
    price: row.price,
    reportedAt: row.reported_at,
    distanceMeters: null,
  }));
}

export async function getNearbyProductPrices(
  productId: string,
  coords: { latitude: number; longitude: number },
  radiusMeters: number,
): Promise<BranchPriceEntry[]> {
  const { data, error } = await supabase.rpc('nearby_product_prices', {
    p_product_id: productId,
    p_lat: coords.latitude,
    p_lng: coords.longitude,
    p_radius_meters: radiusMeters,
  });

  if (error) throw error;

  return (data ?? []).map((row) => ({
    branchId: row.branch_id,
    storeId: row.store_id,
    storeName: row.store_name,
    storeSlug: row.store_slug,
    branchName: row.branch_name,
    price: row.price,
    reportedAt: row.reported_at,
    distanceMeters: row.distance_meters,
  }));
}

export interface PriceHistoryPoint {
  price: number;
  reportedAt: string;
}

/** Approved price observations for a product over the trailing N days,
 * across all branches — used for the price-history graph ("is now a good
 * time to buy"). Deliberately not branch-scoped: with sparse per-branch
 * data early on, an all-branches trend line is more useful than an empty
 * chart for any single branch. */
export async function getProductPriceHistory(
  productId: string,
  days = 30,
): Promise<PriceHistoryPoint[]> {
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();

  const { data, error } = await supabase
    .from('prices')
    .select('price, reported_at')
    .eq('product_id', productId)
    .eq('status', 'approved')
    .gte('reported_at', since)
    .order('reported_at', { ascending: true });

  if (error) throw error;
  return (data ?? []).map((row) => ({ price: row.price, reportedAt: row.reported_at }));
}

export async function getCategories(): Promise<Category[]> {
  const { data, error } = await supabase.from('categories').select('*').order('sort_order');
  if (error) throw error;
  return data ?? [];
}

/** Community "add a product" path — the entry point when a scanned
 * barcode isn't in the catalog yet. Inserts land as products.status =
 * 'pending' (the column default), so the new product is only visible to
 * its creator + admins until a moderator approves it (see RLS policy
 * products_select_active in supabase/migrations). */
export async function createProduct(input: {
  barcode: string;
  name: string;
  brand?: string;
  categoryId?: string;
  unitSize?: string;
}): Promise<ProductWithSummary> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('You must be signed in to add a product.');

  const { data: product, error: productError } = await supabase
    .from('products')
    .insert({
      name: input.name,
      brand: input.brand || null,
      category_id: input.categoryId || null,
      unit_size: input.unitSize || null,
      created_by: user.id,
    })
    .select('*, category:categories(*), barcodes(*)')
    .single();

  if (productError) throw productError;

  const { error: barcodeError } = await supabase
    .from('barcodes')
    .insert({ product_id: product.id, code: input.barcode });

  if (barcodeError) throw barcodeError;

  return { ...product, summary: null };
}

/** Full-text + trigram fallback search over active products, matching
 * name/brand. Ranked by ts_rank so a query like "milo" surfaces the exact
 * product before loosely-related matches. */
export async function searchProducts(query: string, limit = 20) {
  const trimmed = query.trim();
  if (trimmed.length === 0) return [];

  const { data, error } = await supabase
    .from('products')
    .select('*, category:categories(*)')
    .eq('status', 'active')
    .textSearch('search_vector', trimmed, { type: 'websearch', config: 'simple' })
    .limit(limit);

  if (error) throw error;
  return data ?? [];
}
