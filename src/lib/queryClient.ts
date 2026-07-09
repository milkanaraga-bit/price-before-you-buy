import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Price data is read-heavy and changes at most every few minutes in
      // practice (see product_price_summary refresh cadence in
      // docs/DATABASE.md) — a short staleTime avoids refetching on every
      // screen focus while still feeling live.
      staleTime: 60_000,
      retry: 2,
    },
  },
});

// Centralized query key builders so a typo in a string key can't silently
// desync a query from its invalidation call somewhere else in the app.
export const queryKeys = {
  product: (id: string) => ['product', id] as const,
  productByBarcode: (code: string) => ['product', 'barcode', code] as const,
  productPriceComparison: (id: string) => ['product', id, 'price-comparison'] as const,
  productNearbyPrices: (id: string, lat: number, lng: number, radius: number) =>
    ['product', id, 'nearby-prices', lat, lng, radius] as const,
  search: (query: string) => ['search', query] as const,
  profile: (id: string) => ['profile', id] as const,
};
