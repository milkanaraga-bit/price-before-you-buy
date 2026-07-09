import { ActivityIndicator, View } from 'react-native';

export function LoadingSpinner({ fullScreen = false }: { fullScreen?: boolean }) {
  return (
    <View className={fullScreen ? 'flex-1 items-center justify-center' : 'items-center justify-center p-6'}>
      <ActivityIndicator size="large" color="#16A34A" />
    </View>
  );
}
