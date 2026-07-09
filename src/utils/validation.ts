import { z } from 'zod';

// Shared primitives reused across feature-level schemas (src/features/*/schemas.ts)
// so a rule like "what counts as a valid password" is defined once.
export const emailSchema = z.string().trim().toLowerCase().email('Enter a valid email address');

export const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .regex(/[a-z]/, 'Password must include a lowercase letter')
  .regex(/[A-Z]/, 'Password must include an uppercase letter')
  .regex(/[0-9]/, 'Password must include a number');

export const pesoAmountSchema = z
  .number({ message: 'Enter a valid amount' })
  .positive('Amount must be greater than ₱0')
  .lt(1_000_000, 'Amount is too large')
  .multipleOf(0.01, 'Amount can only have up to 2 decimal places');
