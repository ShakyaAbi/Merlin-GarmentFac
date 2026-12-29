import { describe, it, expect } from 'vitest';
import {
  createRawMaterialSchema,
  createSupplierSchema,
  createPurchaseSchema,
} from '@merlin/shared';

describe('@merlin/shared Zod schemas', () => {
  it('accepts a valid raw material input', () => {
    const input = createRawMaterialSchema.parse({
      name: 'Cotton fabric',
      sku: 'FAB-001',
      defaultUnit: 'meter',
      active: true,
    });
    expect(input.name).toBe('Cotton fabric');
    expect(input.sku).toBe('FAB-001');
    expect(input.defaultUnit).toBe('meter');
    expect(input.active).toBe(true);
  });

  it('applies defaults and coercion', () => {
    const input = createRawMaterialSchema.parse({
      name: 'Thread',
      sku: 'THD-001',
      defaultUnit: 'spool',
    });
    expect(input.active).toBe(true);
  });

  it('rejects invalid raw material input', () => {
    expect(() =>
      createRawMaterialSchema.parse({ sku: 'X', defaultUnit: 'u' }),
    ).toThrow();
    expect(() =>
      createRawMaterialSchema.parse({ name: 'N', sku: 'X', defaultUnit: 'u', reorderLevel: -1 }),
    ).toThrow();
  });

  it('validates supplier input', () => {
    const input = createSupplierSchema.parse({
      name: 'Yarn Supplier',
      phone: '9801234567',
      email: 'sup@example.com',
      status: 'ACTIVE',
      openingBalance: 1000,
    });
    expect(input.status).toBe('ACTIVE');
    expect(input.openingBalance).toBe(1000);
  });

  it('requires at least one purchase item', () => {
    expect(() =>
      createPurchaseSchema.parse({
        supplierId: 'supplier_1',
        invoiceNumber: 'INV-1',
        items: [],
      }),
    ).toThrow();
  });
});
