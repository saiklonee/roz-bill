import { z } from 'zod';
import { newShopSchema } from './new-shop.ts';

export const shopSettingsSchema = newShopSchema
  .pick({ name: true, phone: true, upiId: true })
  .extend({ photoId: z.uuid().nullable() });
export type ShopSettings = z.infer<typeof shopSettingsSchema>;

export const profileSchema = z.object({
  name: z.string().trim().min(1).max(60),
  language: newShopSchema.shape.language,
  photoId: z.uuid().nullable(),
});
export type Profile = z.infer<typeof profileSchema>;
