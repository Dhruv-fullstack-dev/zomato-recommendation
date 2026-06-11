import { z } from 'zod';

export const MetadataQuerySchema = z.object({
  page: z.coerce.number().int().min(1, 'page must be at least 1').default(1),
  pageSize: z.coerce.number().int().min(1).max(100, 'pageSize must be at most 100').default(20),
  search: z.string().trim().min(1).optional(),
});

export type MetadataQuery = z.infer<typeof MetadataQuerySchema>;
