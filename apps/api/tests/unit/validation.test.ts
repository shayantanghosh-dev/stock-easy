import { describe, expect, it } from 'vitest';
import { createMedicineSchema, updateMedicineSchema } from '../../src/modules/medicines/validators';
import { createPlanSchema, updatePlanSchema } from '../../src/modules/subscriptions/validators';
import { createSaleSchema } from '../../src/modules/billing/validators';
import { paginationQuerySchema } from '../../src/utils/schemas';

describe('request validation after upgrading Zod', () => {
  it('applies medicine defaults only on creation, not partial updates', () => {
    expect(createMedicineSchema.parse({ name: 'Test medicine' })).toEqual({
      name: 'Test medicine', unit: 'unit', reorderLevel: 0,
    });
    expect(updateMedicineSchema.parse({ name: 'Updated' })).toEqual({ name: 'Updated' });
    expect(updateMedicineSchema.parse({ reorderLevel: 0 })).toEqual({ reorderLevel: 0 });
    expect(updateMedicineSchema.safeParse({}).success).toBe(false);
    expect(updateMedicineSchema.safeParse({ reorderLevel: -1 }).success).toBe(false);
  });

  it('preserves omitted plan fields while accepting feature records', () => {
    expect(createPlanSchema.parse({ name: 'Basic' })).toEqual({
      name: 'Basic', price: 0, billingInterval: 'month',
    });
    expect(updatePlanSchema.parse({ isActive: false, features: { analytics: true } })).toEqual({
      isActive: false, features: { analytics: true },
    });
    expect(updatePlanSchema.parse({ price: '12.50' })).toEqual({ price: 12.5 });
    expect(updatePlanSchema.safeParse({}).success).toBe(false);
    expect(updatePlanSchema.safeParse({ features: [] }).success).toBe(false);
  });

  it('coerces pagination and enforces the upper bound', () => {
    expect(paginationQuerySchema.parse({ page: '2', limit: '20' })).toEqual({ page: 2, limit: 20 });
    expect(paginationQuerySchema.safeParse({ limit: '101' }).success).toBe(false);
  });

  it('enforces the maximum sale item count and retains create defaults', () => {
    const item = { medicineId: '51f7b6f3-c7d3-4fb9-912e-7ec9a462b0bb', quantity: 1 };
    expect(createSaleSchema.parse({ items: [item] })).toEqual({
      items: [item], discount: 0, gstRate: 0, paymentMethod: 'cash',
    });
    expect(createSaleSchema.safeParse({ items: Array.from({ length: 101 }, () => item) }).success).toBe(false);
  });
});
