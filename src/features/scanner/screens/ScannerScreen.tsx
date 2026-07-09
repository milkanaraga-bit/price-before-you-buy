import { useCallback, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '@/navigation/types';
import { Button, LoadingSpinner, Screen } from '@/components/ui';
import { getProductByBarcode } from '@/api/products';

type Nav = NativeStackNavigationProp<RootStackParamList>;

export function ScannerScreen() {
  const navigation = useNavigation<Nav>();
  const [permission, requestPermission] = useCameraPermissions();
  const [lookingUp, setLookingUp] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  // A ref (not state) so it survives re-renders without retriggering the
  // callback identity, and so we can synchronously guard against the
  // camera firing several scan events for the same code within one frame
  // window before React has a chance to unmount/disable the scanner.
  const scannedCodeRef = useRef<string | null>(null);

  const handleBarcodeScanned = useCallback(
    async ({ data }: BarcodeScanningResult) => {
      if (scannedCodeRef.current === data) return;
      scannedCodeRef.current = data;
      setLookupError(null);
      setLookingUp(true);

      try {
        const product = await getProductByBarcode(data);
        if (product) {
          navigation.navigate('ProductDetail', { productId: product.id });
        } else {
          navigation.navigate('AddProduct', { barcode: data });
        }
      } catch (err) {
        setLookupError(err instanceof Error ? err.message : 'Lookup failed. Try again.');
      } finally {
        setLookingUp(false);
        // Allow re-scanning the same code once the lookup settles (e.g.
        // user backs out of AddProduct and wants to retry).
        scannedCodeRef.current = null;
      }
    },
    [navigation],
  );

  if (!permission) {
    return <LoadingSpinner fullScreen />;
  }

  if (!permission.granted) {
    return (
      <Screen>
        <View className="flex-1 items-center justify-center gap-3 px-6">
          <Text className="text-center text-lg font-semibold text-neutral-900 dark:text-neutral-50">
            Camera access needed
          </Text>
          <Text className="text-center text-neutral-500 dark:text-neutral-400">
            We use your camera only to scan product barcodes — nothing is recorded or stored.
          </Text>
          <Button onPress={requestPermission}>Grant camera access</Button>
        </View>
      </Screen>
    );
  }

  return (
    <View className="flex-1 bg-black">
      <CameraView
        className="flex-1"
        facing="back"
        barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e'] }}
        onBarcodeScanned={lookingUp ? undefined : handleBarcodeScanned}
      >
        <View className="flex-1 items-center justify-center">
          <View className="h-56 w-72 rounded-2xl border-4 border-primary-400" />
          <Text className="mt-6 px-8 text-center text-base font-medium text-white">
            Align the barcode within the frame
          </Text>
          {lookingUp && <LoadingSpinner />}
          {lookupError && (
            <Text className="mt-4 px-8 text-center text-danger-500">{lookupError}</Text>
          )}
        </View>
      </CameraView>
    </View>
  );
}
