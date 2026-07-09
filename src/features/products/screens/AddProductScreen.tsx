import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '@/navigation/types';
import { Button, Input, Screen } from '@/components/ui';
import { addProductSchema, type AddProductFormValues } from '../schemas';
import { createProduct, getCategories } from '@/api/products';

type Props = NativeStackScreenProps<RootStackParamList, 'AddProduct'>;

export function AddProductScreen({ route, navigation }: Props) {
  const { barcode } = route.params;
  const [serverError, setServerError] = useState<string | null>(null);
  const { data: categories } = useQuery({ queryKey: ['categories'], queryFn: getCategories });

  const {
    control,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<AddProductFormValues>({
    resolver: zodResolver(addProductSchema),
    defaultValues: { name: '', brand: '', categoryId: undefined, unitSize: '' },
  });

  const selectedCategoryId = useWatch({ control, name: 'categoryId' });

  const onSubmit = async (values: AddProductFormValues) => {
    setServerError(null);
    try {
      const product = await createProduct({ barcode, ...values });
      navigation.replace('ProductDetail', { productId: product.id });
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Could not add product. Please try again.');
    }
  };

  return (
    <Screen scroll>
      <View>
        <Text className="text-xl font-extrabold text-neutral-900 dark:text-neutral-50">
          We don&apos;t have this product yet
        </Text>
        <Text className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
          Barcode {barcode} — add it and it&apos;ll go live once a moderator reviews it.
        </Text>
      </View>

      <Controller
        control={control}
        name="name"
        render={({ field }) => (
          <Input
            label="Product name"
            placeholder="e.g. Pancit Canton Original"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={errors.name?.message}
          />
        )}
      />

      <Controller
        control={control}
        name="brand"
        render={({ field }) => (
          <Input
            label="Brand (optional)"
            placeholder="e.g. Lucky Me!"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
          />
        )}
      />

      <Controller
        control={control}
        name="unitSize"
        render={({ field }) => (
          <Input
            label="Pack size (optional)"
            placeholder="e.g. 60g"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
          />
        )}
      />

      {categories && categories.length > 0 && (
        <View className="gap-2">
          <Text className="text-sm font-medium text-neutral-700 dark:text-neutral-300">
            Category (optional)
          </Text>
          <View className="flex-row flex-wrap gap-2">
            {categories.map((cat) => {
              const selected = cat.id === selectedCategoryId;
              return (
                <Pressable
                  key={cat.id}
                  onPress={() => setValue('categoryId', selected ? undefined : cat.id)}
                  className={[
                    'rounded-full border px-3 py-1.5',
                    selected
                      ? 'border-primary-600 bg-primary-600'
                      : 'border-neutral-200 bg-white dark:border-neutral-700 dark:bg-neutral-800',
                  ].join(' ')}
                >
                  <Text
                    className={selected ? 'text-sm font-semibold text-white' : 'text-sm text-neutral-700 dark:text-neutral-300'}
                  >
                    {cat.name}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      )}

      {serverError && <Text className="text-sm text-danger-500">{serverError}</Text>}

      <Button loading={isSubmitting} onPress={handleSubmit(onSubmit)} fullWidth>
        Submit for review
      </Button>
    </Screen>
  );
}
