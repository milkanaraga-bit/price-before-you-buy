import { z } from 'zod';

export const addProductSchema = z.object({
  name: z.string().trim().min(2, 'Enter a product name'),
  brand: z.string().trim().optional(),
  categoryId: z.string().optional(),
  unitSize: z.string().trim().optional(),
});
export type AddProductFormValues = z.infer<typeof addProductSchema>;
