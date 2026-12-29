import { z } from 'zod';

export const createPlanSchema = z.object({
  name: z.string().min(2).max(80),
  price: z.coerce.number().nonnegative().default(0),
  billingInterval: z.enum(['month', 'year']).default('month'),
  maxUsers: z.number().int().positive().nullable().optional(),
  maxMedicines: z.number().int().positive().nullable().optional(),
  features: z.record(z.string(), z.unknown()).optional(),
  isActive: z.boolean().optional(),
});

// Do not apply create-time defaults when updating only selected fields.
export const updatePlanSchema = createPlanSchema
  .extend({
    price: createPlanSchema.shape.price.removeDefault(),
    billingInterval: createPlanSchema.shape.billingInterval.removeDefault(),
  })
  .partial()
  .refine((o) => Object.keys(o).length > 0, { message: 'Provide at least one field to update' });

export const subscribeSchema = z.object({
  planId: z.string().uuid(),
});

export type CreatePlanInput = z.infer<typeof createPlanSchema>;
export type UpdatePlanInput = z.infer<typeof updatePlanSchema>;
export type SubscribeInput = z.infer<typeof subscribeSchema>;
