import { z } from 'zod';

export const RecommendationRequestSchema = z
  .object({
    location: z
      .string({ error: 'location is required' })
      .trim()
      .min(1, 'location must not be empty'),
    minRating: z
      .number({ error: 'minRating is required' })
      .min(0, 'minRating must be at least 0')
      .max(5, 'minRating must be at most 5'),
    cuisine: z.string().trim().min(1, 'cuisine must not be empty').optional(),
    priceMin: z
      .number()
      .int('priceMin must be an integer')
      .positive('priceMin must be a positive integer')
      .optional(),
    priceMax: z
      .number()
      .int('priceMax must be an integer')
      .positive('priceMax must be a positive integer')
      .optional(),
    limit: z
      .number()
      .int('limit must be an integer')
      .min(1, 'limit must be at least 1')
      .max(20, 'limit must be at most 20')
      .optional(),
  })
  .refine(
    (d) => d.priceMin == null || d.priceMax == null || d.priceMin <= d.priceMax,
    { message: 'priceMin must not exceed priceMax', path: ['priceMin'] },
  );

export type RecommendationRequestInput = z.infer<typeof RecommendationRequestSchema>;
