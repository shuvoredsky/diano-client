import { z } from 'zod';

const BD_PHONE_REGEX = /^(?:\+8801|01)[3-9]\d{8}$/;

export const profileSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  phone: z
    .string()
    .trim()
    .optional()
    .refine(
      (val) => !val || BD_PHONE_REGEX.test(val),
      'Enter a valid Bangladeshi phone number (01XXXXXXXXX)'
    ),
  gender: z.enum(['MALE', 'FEMALE', 'OTHER', '']).optional(),
});

export const addressSchema = z.object({
  type: z.enum(['SHIPPING', 'BILLING']),
  isDefault: z.boolean(),
  fullName: z.string().trim().min(2, 'Full name is required').max(100),
  phone: z
    .string()
    .trim()
    .regex(BD_PHONE_REGEX, 'Valid Bangladeshi phone number required (01XXXXXXXXX)'),
  addressLine: z.string().trim().min(5, 'Address must be at least 5 characters').max(255),
  district: z.string().trim().min(2, 'District is required').max(50),
  city: z.string().trim().min(2, 'City is required').max(50),
  area: z.string().trim().max(50).optional(),
  postalCode: z.string().trim().max(20).optional(),
  landmark: z.string().trim().max(100).optional(),
});

export const returnRequestSchema = z.object({
  reasonId: z.string().trim().min(1, 'Please select a return reason'),
  note: z.string().trim().max(500).optional(),
});

export type ProfileFormValues = z.infer<typeof profileSchema>;
export type AddressFormValues = z.infer<typeof addressSchema>;
export type ReturnRequestFormValues = z.infer<typeof returnRequestSchema>;

