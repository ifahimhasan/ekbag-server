import { z } from 'zod';

// Stripe refuses payments below about half a US dollar.
export const intentBody = z.object({
  amount: z
    .number('Write an amount')
    .int('Use whole taka')
    .min(100, 'The smallest amount is ৳100')
    .max(500_000, 'The largest amount is ৳500,000'),
});

export const confirmBody = z.object({ paymentIntentId: z.string().startsWith('pi_') });
