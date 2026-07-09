import { useQuery } from '@tanstack/react-query';
import * as Location from 'expo-location';
import { useEffect, useState } from 'react';
import {
  getNearbyProductPrices,
  getProductById,
  getProductPriceComparison,
  getProductPriceHistory,
} from '@/api/products';
import { queryKeys } from '@/lib/queryClient';
import { DEFAULT_NEARBY_RADIUS_METERS } from '@/constants/config';

export function useProductDetail(productId: string) {
  return useQuery({
    queryKey: queryKeys.product(productId),
    queryFn: () => getProductById(productId),
  });
}

export function usePriceComparison(productId: string) {
  return useQuery({
    queryKey: queryKeys.productPriceComparison(productId),
    queryFn: () => getProductPriceComparison(productId),
  });
}

export function usePriceHistory(productId: string, days = 30) {
  return useQuery({
    queryKey: ['product', productId, 'price-history', days],
    queryFn: () => getProductPriceHistory(productId, days),
  });
}

/** Foreground-only location: asks once per screen visit, degrades to
 * "distance unavailable" rather than blocking the price comparison list
 * (which works fine without it) if the user declines. */
export function useNearbyPrices(productId: string) {
  const [coords, setCoords] = useState<{ latitude: number; longitude: number } | null>(null);
  const [permissionDenied, setPermissionDenied] = useState(false);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        if (!cancelled) setPermissionDenied(true);
        return;
      }
      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      if (!cancelled) {
        setCoords({ latitude: position.coords.latitude, longitude: position.coords.longitude });
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const query = useQuery({
    queryKey: coords
      ? queryKeys.productNearbyPrices(productId, coords.latitude, coords.longitude, DEFAULT_NEARBY_RADIUS_METERS)
      : ['product', productId, 'nearby-prices', 'no-location'],
    queryFn: () =>
      getNearbyProductPrices(productId, coords as { latitude: number; longitude: number }, DEFAULT_NEARBY_RADIUS_METERS),
    enabled: coords !== null,
  });

  return { ...query, permissionDenied, hasLocation: coords !== null };
}
