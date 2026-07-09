import { useState } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '@/navigation/types';
import { EmptyState, Input, LoadingSpinner, Screen } from '@/components/ui';
import { searchProducts } from '@/api/products';
import { useDebounce } from '@/hooks/useDebounce';
import { queryKeys } from '@/lib/queryClient';

type Nav = NativeStackNavigationProp<RootStackParamList>;

export function SearchScreen() {
  const navigation = useNavigation<Nav>();
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebounce(query, 300);

  const { data: results, isFetching } = useQuery({
    queryKey: queryKeys.search(debouncedQuery),
    queryFn: () => searchProducts(debouncedQuery),
    enabled: debouncedQuery.trim().length > 0,
  });

  return (
    <Screen>
      <Input
        placeholder="Search Milo, Nescafe, Bear Brand..."
        value={query}
        onChangeText={setQuery}
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="search"
      />

      {isFetching && <LoadingSpinner />}

      {!isFetching && debouncedQuery.trim().length > 0 && results?.length === 0 && (
        <EmptyState title="No products found" description={`Nothing matched "${debouncedQuery}" yet.`} />
      )}

      <FlatList
        data={results ?? []}
        keyExtractor={(item) => item.id}
        contentContainerClassName="gap-1"
        renderItem={({ item }) => (
          <Pressable
            onPress={() => navigation.navigate('ProductDetail', { productId: item.id })}
            className="flex-row items-center justify-between rounded-xl px-3 py-3 active:bg-neutral-100 dark:active:bg-neutral-800"
          >
            <View>
              <Text className="font-medium text-neutral-900 dark:text-neutral-50">{item.name}</Text>
              {item.brand && (
                <Text className="text-sm text-neutral-500 dark:text-neutral-400">{item.brand}</Text>
              )}
            </View>
          </Pressable>
        )}
      />
    </Screen>
  );
}
