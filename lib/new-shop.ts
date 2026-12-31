import { z } from 'zod';

export const shopKinds = [
  'kirana',
  'dairy',
  'stationery',
  'medical',
  'vegetables',
  'other',
] as const;

/** What a phone sends to make a shop. The browser and the server both check with this. */
export const newShopSchema = z.object({
  /** Both ids are made on the phone, so sending it twice makes one shop. */
  id: z.uuid(),
  deviceId: z.uuid(),
  name: z.string().trim().min(1).max(60),
  kind: z.enum(shopKinds),
  phone: z.string().regex(/^[6-9]\d{9}$/),
  /** Name, "@", bank. May be empty. */
  upiId: z
    .string()
    .trim()
    .regex(/^([a-zA-Z0-9._-]{2,64}@[a-zA-Z][a-zA-Z0-9]{1,30})?$/),
  language: z.enum(['en', 'hi']),
});

export type NewShop = z.infer<typeof newShopSchema>;

/** People also type +91, a 0 in front, or spaces. */
export const cleanPhone = (typed: string) => {
  const digits = typed.replace(/\D/g, '');
  return digits.length > 10 ? digits.replace(/^(0|91)/, '') : digits;
};
