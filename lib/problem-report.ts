import { z } from 'zod';

/** An address without ids: they would say which shop, item or customer it was. */
export const pageWithoutIds = (path: string) =>
  path
    .replace(/[?#].*$/, '')
    .replace(/[0-9a-f]{8}-[0-9a-f-]{27}/gi, 'id')
    .slice(0, 100);

export const problemSchema = z.object({
  page: z.string().max(500).transform(pageWithoutIds),
  version: z.string().max(20),
  message: z.string().trim().min(1).max(500),
});
export type ProblemReport = z.infer<typeof problemSchema>;
