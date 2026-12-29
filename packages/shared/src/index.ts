import { z } from 'zod';

/* ========================================================================
   Currency / Money
   ======================================================================== */

export const currencySchema = z.string().min(3).max(3).default('NPR');

export const moneySchema = z.object({
  amount: z.coerce.number().nonnegative(),
  currency: currencySchema,
});

export type Currency = z.infer<typeof currencySchema>;
export type Money = z.infer<typeof moneySchema>;

/* ========================================================================
   Pagination
   ======================================================================== */

export const paginationParamsSchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(500).default(50),
  sort: z.string().optional(),
  order: z.enum(['asc', 'desc']).default('asc'),
});

export const paginatedResponseSchema = <T extends z.ZodTypeAny>(itemSchema: T) =>
  z.object({
    data: z.array(itemSchema),
    total: z.number().int().nonnegative(),
    page: z.number().int().positive(),
    pageSize: z.number().int().positive(),
    totalPages: z.number().int().nonnegative(),
  });

export type PaginationParams = z.infer<typeof paginationParamsSchema>;

/* ========================================================================
   ID / Reference
   ======================================================================== */

export const idSchema = z.string().cuid();
export type EntityId = z.infer<typeof idSchema>;

/* ========================================================================
   Inventory Schemas
   ======================================================================== */

export const createRawMaterialSchema = z.object({
  name: z.string().trim().min(1, 'Material name is required'),
  sku: z.string().trim().min(1, 'SKU is required'),
  defaultUnit: z.string().trim().min(1, 'Unit is required'),
  categoryId: z.string().cuid().optional(),
  reorderLevel: z.coerce.number().nonnegative().optional(),
  costPrice: z.coerce.number().nonnegative().optional(),
  averageUnitCost: z.coerce.number().nonnegative().optional(),
  unitConversions: z.record(z.string(), z.number()).optional(),
  description: z.string().trim().optional(),
  notes: z.string().trim().optional(),
  active: z.coerce.boolean().default(true),
});

export const updateRawMaterialSchema = createRawMaterialSchema.partial();

export const rawMaterialResponseSchema = z.object({
  id: z.string(),
  name: z.string(),
  sku: z.string(),
  defaultUnit: z.string(),
  categoryId: z.string().nullable(),
  reorderLevel: z.number().nullable(),
  costPrice: z.number().nullable(),
  averageUnitCost: z.number().nullable(),
  unitConversions: z.record(z.string(), z.number()).nullable(),
  description: z.string().nullable(),
  notes: z.string().nullable(),
  active: z.boolean(),
  currentStock: z.number(),
  createdAt: z.string(),
  updatedAt: z.string(),
  deletedAt: z.string().nullable(),
});

export type CreateRawMaterialInput = z.infer<typeof createRawMaterialSchema>;
export type UpdateRawMaterialInput = z.infer<typeof updateRawMaterialSchema>;
export type RawMaterialResponse = z.infer<typeof rawMaterialResponseSchema>;

export const adjustStockSchema = z.object({
  change: z.coerce.number().refine((val) => val !== 0, { message: 'Change must not be zero' }),
  unit: z.string().trim().min(1),
  reason: z.string().trim().min(1),
  referenceId: z.string().trim().optional(),
  transactionType: z.enum(['PURCHASE_RECEIPT', 'PRODUCTION_ISSUE', 'PRODUCTION_RECEIPT', 'SALE_OUT', 'SALE_RETURN', 'ADJUSTMENT']).default('ADJUSTMENT'),
  unitCost: z.coerce.number().nonnegative().optional(),
});

export type AdjustStockInput = z.infer<typeof adjustStockSchema>;

export const createSupplierSchema = z.object({
  name: z.string().trim().min(1, 'Supplier name is required'),
  supplierNumber: z.string().trim().optional(),
  contactName: z.string().trim().optional(),
  phone: z.string().trim().optional(),
  email: z.string().email().optional(),
  address: z.string().trim().optional(),
  panVatNumber: z.string().trim().optional(),
  status: z.enum(['ACTIVE', 'INACTIVE']).default('ACTIVE'),
  notes: z.string().trim().optional(),
  externalRef: z.string().trim().optional(),
  openingBalance: z.coerce.number().default(0),
});

export type CreateSupplierInput = z.infer<typeof createSupplierSchema>;

export const createPurchaseSchema = z.object({
  supplierId: z.string().cuid(),
  invoiceNumber: z.string().trim().min(1),
  invoiceDate: z.string().datetime().optional(),
  dueDate: z.string().datetime().optional(),
  currency: z.string().min(3).max(3).default('NPR'),
  discountAmount: z.coerce.number().nonnegative().default(0),
  notes: z.string().trim().optional(),
  items: z.array(
    z.object({
      rawMaterialId: z.string().cuid(),
      quantity: z.coerce.number().positive(),
      unit: z.string().trim().min(1),
      unitPrice: z.coerce.string().transform((val) => Number(val)),
      lineTotal: z.coerce.string().transform((val) => Number(val)),
    })
  ).min(1, 'At least one purchase item is required'),
});

export type CreatePurchaseInput = z.infer<typeof createPurchaseSchema>;

export const createPurchasePaymentSchema = z.object({
  purchaseId: z.string().cuid(),
  amount: z.coerce.number().positive(),
  paymentMethod: z.string().trim().min(1),
  paymentDate: z.string().datetime().optional(),
  note: z.string().trim().optional(),
  bankAccountId: z.string().cuid().optional(),
});

export type CreatePurchasePaymentInput = z.infer<typeof createPurchasePaymentSchema>;

/* ========================================================================
   Manufacturing Schemas
   ======================================================================== */

export const createBomSchema = z.object({
  finishedGoodId: z.string().cuid(),
  version: z.string().trim().min(1).default('1.0'),
  yieldPercent: z.coerce.number().min(0).max(100).default(100),
  scrapPercent: z.coerce.number().min(0).max(100).default(0),
  notes: z.string().trim().optional(),
  lines: z.array(
    z.object({
      rawMaterialId: z.string().cuid(),
      consumption: z.coerce.number().positive(),
      unit: z.string().trim().min(1),
      scrapRate: z.coerce.number().min(0).max(100).default(0),
    })
  ).min(1, 'BOM must have at least one line'),
});

export type CreateBomInput = z.infer<typeof createBomSchema>;

export const createWorkOrderSchema = z.object({
  finishedGoodId: z.string().cuid(),
  quantityPlanned: z.coerce.number().positive(),
  notes: z.string().trim().optional(),
});

export type CreateWorkOrderInput = z.infer<typeof createWorkOrderSchema>;

export const workOrderStatusTransitionSchema = z.object({
  status: z.enum(['DRAFT', 'MATERIAL_ISSUED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED']),
});

export type WorkOrderStatusTransition = z.infer<typeof workOrderStatusTransitionSchema>;

export const issueMaterialSchema = z.object({
  workOrderId: z.string().cuid(),
  rawMaterialId: z.string().cuid(),
  quantity: z.coerce.number().positive(),
  unit: z.string().trim().min(1),
  notes: z.string().trim().optional(),
});

export type IssueMaterialInput = z.infer<typeof issueMaterialSchema>;

export const completeProductionSchema = z.object({
  workOrderId: z.string().cuid(),
  finishedGoodId: z.string().cuid(),
  quantity: z.coerce.number().positive(),
  unit: z.string().trim().min(1),
  notes: z.string().trim().optional(),
});

export type CompleteProductionInput = z.infer<typeof completeProductionSchema>;

/* ========================================================================
   Sales Schemas
   ======================================================================== */

export const createCustomerSchema = z.object({
  customerName: z.string().trim().min(1, 'Customer name is required'),
  customerNumber: z.string().trim().optional(),
  phone: z.string().trim().optional(),
  email: z.string().email().optional(),
  address: z.string().trim().optional(),
  panVatNumber: z.string().trim().optional(),
  customerType: z.string().trim().optional(),
  notes: z.string().trim().optional(),
  openingBalance: z.coerce.number().default(0),
});

export type CreateCustomerInput = z.infer<typeof createCustomerSchema>;

export const createSalesOrderSchema = z.object({
  customerId: z.string().cuid(),
  orderDate: z.string().datetime().optional(),
  requiredBy: z.string().datetime().optional(),
  notes: z.string().trim().optional(),
  items: z.array(
    z.object({
      productId: z.string().cuid(),
      quantity: z.coerce.number().positive(),
      unitPrice: z.coerce.string().transform((val) => Number(val)),
      discountAmount: z.coerce.number().nonnegative().default(0),
      taxAmount: z.coerce.number().nonnegative().default(0),
    })
  ).min(1, 'At least one sales order item is required'),
});

export type CreateSalesOrderInput = z.infer<typeof createSalesOrderSchema>;

export const createSalesInvoiceSchema = z.object({
  customerId: z.string().cuid(),
  salesOrderId: z.string().cuid().optional(),
  invoiceDate: z.string().datetime().optional(),
  dueDate: z.string().datetime().optional(),
  discountAmount: z.coerce.number().nonnegative().default(0),
  taxableAmount: z.coerce.number().nonnegative().default(0),
  nonTaxableAmount: z.coerce.number().nonnegative().default(0),
  taxAmount: z.coerce.number().nonnegative().default(0),
  notes: z.string().trim().optional(),
  items: z.array(
    z.object({
      productId: z.string().cuid(),
      quantity: z.coerce.number().positive(),
      unitPrice: z.coerce.string().transform((val) => Number(val)),
      discountAmount: z.coerce.number().nonnegative().default(0),
      taxableAmount: z.coerce.number().nonnegative().default(0),
      taxAmount: z.coerce.number().nonnegative().default(0),
    })
  ).min(1, 'At least one invoice item is required'),
});

export type CreateSalesInvoiceInput = z.infer<typeof createSalesInvoiceSchema>;

export const applyPaymentSchema = z.object({
  invoiceId: z.string().cuid(),
  amount: z.coerce.number().positive(),
  paymentMethod: z.string().trim().min(1),
  paymentDate: z.string().datetime().optional(),
  note: z.string().trim().optional(),
  bankAccountId: z.string().cuid().optional(),
});

export type ApplyPaymentInput = z.infer<typeof applyPaymentSchema>;

/* ========================================================================
   Org Schemas
   ======================================================================== */

export const createUserSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  role: z.enum(['ADMIN', 'MANAGER', 'DATA_ENTRY']),
  name: z.string().trim().optional(),
  jobTitle: z.string().trim().optional(),
  organizationId: z.coerce.number(),
});

export type CreateUserInput = z.infer<typeof createUserSchema>;

export const createOrganizationSchema = z.object({
  name: z.string().trim().min(1),
  taxpayerNumber: z.string().trim().optional(),
  registrationNumber: z.string().trim().optional(),
  address: z.string().trim().optional(),
  city: z.string().trim().optional(),
  country: z.string().trim().default('Nepal'),
  phone: z.string().trim().optional(),
  email: z.string().email().optional(),
});

export type CreateOrganizationInput = z.infer<typeof createOrganizationSchema>;

/* ========================================================================
   Common API Envelope
   ======================================================================== */

export const apiErrorSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.record(z.string(), z.unknown()).optional(),
  }),
});

export type ApiError = z.infer<typeof apiErrorSchema>;

/* ========================================================================
   Response schemas (server -> client shapes)
   ======================================================================== */

export const supplierResponseSchema = z.object({
  id: z.string(),
  name: z.string(),
  supplierNumber: z.string().nullable(),
  contactName: z.string().nullable(),
  phone: z.string().nullable(),
  email: z.string().nullable(),
  address: z.string().nullable(),
  panVatNumber: z.string().nullable(),
  status: z.enum(['ACTIVE', 'INACTIVE']),
  notes: z.string().nullable(),
  externalRef: z.string().nullable(),
  openingBalance: z.number(),
  currentBalance: z.number().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type SupplierResponse = z.infer<typeof supplierResponseSchema>;

export const purchaseLineResponseSchema = z.object({
  id: z.string(),
  rawMaterialId: z.string(),
  quantity: z.number(),
  unit: z.string(),
  unitPrice: z.number(),
  lineTotal: z.number(),
});
export type PurchaseLineResponse = z.infer<typeof purchaseLineResponseSchema>;

export const purchaseResponseSchema = z.object({
  id: z.string(),
  supplierId: z.string(),
  invoiceNumber: z.string(),
  invoiceDate: z.string().nullable(),
  dueDate: z.string().nullable(),
  currency: z.string(),
  discountAmount: z.number(),
  notes: z.string().nullable(),
  status: z.enum(['DRAFT', 'RECEIVED', 'PARTIAL', 'PAID', 'CANCELLED']),
  grandTotal: z.number(),
  items: z.array(purchaseLineResponseSchema),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type PurchaseResponse = z.infer<typeof purchaseResponseSchema>;

export const customerResponseSchema = z.object({
  id: z.string(),
  customerName: z.string(),
  customerNumber: z.string().nullable(),
  phone: z.string().nullable(),
  email: z.string().nullable(),
  address: z.string().nullable(),
  panVatNumber: z.string().nullable(),
  customerType: z.string().nullable(),
  notes: z.string().nullable(),
  openingBalance: z.number(),
  currentBalance: z.number().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type CustomerResponse = z.infer<typeof customerResponseSchema>;

export const salesOrderItemResponseSchema = z.object({
  id: z.string(),
  productId: z.string(),
  productName: z.string(),
  quantity: z.number(),
  unitPrice: z.number(),
  discountAmount: z.number(),
  taxAmount: z.number(),
  lineTotal: z.number(),
});
export type SalesOrderItemResponse = z.infer<typeof salesOrderItemResponseSchema>;

export const salesOrderResponseSchema = z.object({
  id: z.string(),
  orderNumber: z.string().nullable(),
  status: z.enum(['DRAFT', 'CONFIRMED', 'FULFILLED', 'CANCELLED']),
  orderDate: z.string().nullable(),
  requiredBy: z.string().nullable(),
  notes: z.string().nullable(),
  customerId: z.string(),
  subtotal: z.number().nullable(),
  discountAmount: z.number().nullable(),
  taxAmount: z.number().nullable(),
  grandTotal: z.number().nullable(),
  items: z.array(salesOrderItemResponseSchema).optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type SalesOrderResponse = z.infer<typeof salesOrderResponseSchema>;

export const salesInvoiceItemResponseSchema = z.object({
  id: z.string(),
  productId: z.string(),
  productName: z.string(),
  quantity: z.number(),
  unitPrice: z.number(),
  discountAmount: z.number(),
  taxAmount: z.number(),
  lineTotal: z.number(),
});
export type SalesInvoiceItemResponse = z.infer<typeof salesInvoiceItemResponseSchema>;

export const salesInvoiceResponseSchema = z.object({
  id: z.string(),
  invoiceNumber: z.string().nullable(),
  fiscalYear: z.string().nullable(),
  customerId: z.string(),
  salesOrderId: z.string().nullable(),
  invoiceDate: z.string().nullable(),
  dueDate: z.string().nullable(),
  subtotal: z.number().nullable(),
  discountAmount: z.number().nullable(),
  taxableAmount: z.number().nullable(),
  nonTaxableAmount: z.number().nullable(),
  taxAmount: z.number().nullable(),
  grandTotal: z.number().nullable(),
  paidAmount: z.number().nullable(),
  dueAmount: z.number().nullable(),
  paymentStatus: z.enum(['UNPAID', 'PARTIAL', 'PAID']).nullable(),
  invoiceStatus: z.enum(['DRAFT', 'PENDING_APPROVAL', 'ISSUED', 'CANCELLED']).nullable(),
  notes: z.string().nullable(),
  items: z.array(salesInvoiceItemResponseSchema).optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type SalesInvoiceResponse = z.infer<typeof salesInvoiceResponseSchema>;

export const workOrderResponseSchema = z.object({
  id: z.string(),
  finishedGoodId: z.string(),
  quantityPlanned: z.number(),
  quantityCompleted: z.number().nullable(),
  status: z.enum(['DRAFT', 'MATERIAL_ISSUED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED']),
  notes: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type WorkOrderResponse = z.infer<typeof workOrderResponseSchema>;

export const bomLineResponseSchema = z.object({
  id: z.string(),
  rawMaterialId: z.string(),
  consumption: z.number(),
  unit: z.string(),
  scrapRate: z.number(),
});
export type BomLineResponse = z.infer<typeof bomLineResponseSchema>;

export const bomResponseSchema = z.object({
  id: z.string(),
  finishedGoodId: z.string(),
  version: z.string(),
  yieldPercent: z.number(),
  scrapPercent: z.number(),
  notes: z.string().nullable(),
  lines: z.array(bomLineResponseSchema),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type BomResponse = z.infer<typeof bomResponseSchema>;

export const expenseResponseSchema = z.object({
  id: z.string(),
  expenseNumber: z.string().nullable(),
  expenseDate: z.string().nullable(),
  category: z.string(),
  vendor: z.string().nullable(),
  description: z.string(),
  amount: z.number(),
  currency: z.string().nullable(),
  status: z.enum(['APPROVED', 'PAID', 'VOID']),
  paymentDate: z.string().nullable(),
  notes: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type ExpenseResponse = z.infer<typeof expenseResponseSchema>;

export const paymentResponseSchema = z.object({
  id: z.string(),
  source: z.enum(['SALES', 'PURCHASE']),
  invoiceId: z.string(),
  amount: z.number(),
  paymentMethod: z.string(),
  paymentDate: z.string().nullable(),
  note: z.string().nullable(),
  createdAt: z.string(),
});
export type PaymentResponse = z.infer<typeof paymentResponseSchema>;

export const finishedGoodResponseSchema = z.object({
  id: z.string(),
  name: z.string(),
  sku: z.string(),
  categoryId: z.string().nullable(),
  unit: z.string(),
  sellingPrice: z.number().nullable(),
  costPrice: z.number().nullable(),
  currentStock: z.number(),
  reorderLevel: z.number().nullable(),
  active: z.boolean(),
  notes: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type FinishedGoodResponse = z.infer<typeof finishedGoodResponseSchema>;

/* ========================================================================
   Paginated list responses
   ======================================================================== */

export const listResponseSchema = <T extends z.ZodTypeAny>(itemSchema: T) =>
  paginatedResponseSchema(itemSchema);

export { z };
