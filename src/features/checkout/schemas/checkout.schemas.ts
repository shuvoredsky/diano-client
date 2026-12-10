import { z } from 'zod';

/** Mirrors ../diano-server/src/modules/checkout/checkout.validation.ts:3 */
export const BD_PHONE_REGEX = /^(?:\+8801|8801|01)[3-9]\d{8}$/;

export const checkoutCustomerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Name must be at least 2 characters')
    .max(100, 'Name must be at most 100 characters'),
  phone: z
    .string()
    .trim()
    .regex(BD_PHONE_REGEX, 'Enter a valid Bangladeshi phone number (e.g. 017XXXXXXXX)'),
  email: z.string().trim().email('Enter a valid email address').optional().or(z.literal('')),
  consentForRecovery: z.boolean().optional(),
});

export const checkoutShippingSchema = z.object({
  address: z
    .string()
    .trim()
    .min(5, 'Street address must be at least 5 characters')
    .max(255, 'Street address is too long'),
  district: z
    .string()
    .trim()
    .min(2, 'District is required')
    .max(100, 'District is too long'),
  area: z
    .string()
    .trim()
    .min(2, 'Area / Thana is required')
    .max(100, 'Area / Thana is too long'),
});

export const checkoutCouponSchema = z.object({
  code: z.string().trim().min(2, 'Enter a coupon code').max(40, 'Coupon code is too long'),
});

export const checkoutNotesSchema = z.object({
  customerNotes: z.string().trim().max(500, 'Notes cannot exceed 500 characters').optional(),
});

export type CheckoutCustomerValues = z.infer<typeof checkoutCustomerSchema>;
export type CheckoutShippingValues = z.infer<typeof checkoutShippingSchema>;
export type CheckoutCouponValues = z.infer<typeof checkoutCouponSchema>;

