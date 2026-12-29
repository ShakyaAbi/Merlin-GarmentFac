import { ok, deepStrictEqual } from 'node:assert';
import {
  createRawMaterialSchema,
  updateRawMaterialSchema,
  rawMaterialResponseSchema,
  adjustStockSchema,
  createSupplierSchema,
  createPurchaseSchema,
  createPurchasePaymentSchema,
  createBomSchema,
  createWorkOrderSchema,
  workOrderStatusTransitionSchema,
  issueMaterialSchema,
  completeProductionSchema,
  createCustomerSchema,
  createSalesOrderSchema,
  createSalesInvoiceSchema,
  applyPaymentSchema,
  createUserSchema,
  createOrganizationSchema,
  paginationParamsSchema,
  moneySchema,
  currencySchema,
  idSchema,
} from '../src/index';

// Helper: expect valid input to pass
function valid<T>(schema: any, input: any, label: string) {
  const result = schema.safeParse(input);
  ok(result.success, `${label} should be valid but got: ${JSON.stringify(result.error?.format())}`);
}

// Helper: expect invalid input to fail
function invalid<T>(schema: any, input: any, label: string) {
  const result = schema.safeParse(input);
  ok(!result.success, `${label} should be invalid but passed`);
}

// --- Currency / Money ---
valid(currencySchema, 'NPR', 'currency NPR');
valid(currencySchema, 'USD', 'currency USD');
invalid(currencySchema, 'NPRR', 'currency too long');
invalid(currencySchema, 'ab', 'currency too short');
invalid(currencySchema, 123, 'currency not string');

valid(moneySchema, { amount: 100, currency: 'NPR' }, 'money valid');
valid(moneySchema, { amount: 0, currency: 'USD' }, 'money zero amount');
invalid(moneySchema, { amount: -1, currency: 'NPR' }, 'money negative amount');
invalid(moneySchema, { amount: 'abc', currency: 'NPR' }, 'money amount not number');

// --- Pagination ---
valid(paginationParamsSchema, {}, 'pagination defaults');
valid(paginationParamsSchema, { page: 3, pageSize: 25, sort: 'name', order: 'desc' }, 'pagination full');
invalid(paginationParamsSchema, { page: 0 }, 'pagination page zero');
invalid(paginationParamsSchema, { pageSize: 1001 }, 'pagination pageSize too large');
invalid(paginationParamsSchema, { order: 'invalid' }, 'pagination order invalid');

// --- ID ---
valid(idSchema, 'clu1234567890abcdef', 'id valid cuid');
invalid(idSchema, 'not-an-id', 'id invalid');

// --- Raw Material ---
const validMaterial = {
  name: 'Cotton Fabric',
  sku: 'FAB-001',
  defaultUnit: 'meter',
  categoryId: 'clu1111111111abcdef',
  reorderLevel: 100,
  costPrice: 150.5,
  averageUnitCost: 145.0,
  unitConversions: { meter: 1, centimeter: 100 },
  description: 'Plain cotton',
  notes: 'Store in dry place',
  active: true,
};
valid(createRawMaterialSchema, validMaterial, 'create raw material valid');
valid(createRawMaterialSchema, { ...validMaterial, active: false }, 'create raw material inactive');
valid(updateRawMaterialSchema, { name: 'Updated' }, 'update raw material partial');

invalid(createRawMaterialSchema, { ...validMaterial, name: '' }, 'create raw material empty name');
invalid(createRawMaterialSchema, { ...validMaterial, sku: '' }, 'create raw material empty sku');
invalid(createRawMaterialSchema, { ...validMaterial, defaultUnit: '' }, 'create raw material empty unit');
invalid(createRawMaterialSchema, { ...validMaterial, reorderLevel: -5 }, 'create raw material negative reorderLevel');
invalid(createRawMaterialSchema, { ...validMaterial, costPrice: -10 }, 'create raw material negative costPrice');

valid(rawMaterialResponseSchema, {
  id: 'clu1234567890abcdef',
  name: 'Cotton Fabric',
  sku: 'FAB-001',
  defaultUnit: 'meter',
  categoryId: null,
  reorderLevel: 100,
  costPrice: 150.5,
  averageUnitCost: 145.0,
  unitConversions: null,
  description: null,
  notes: null,
  active: true,
  currentStock: 500,
  createdAt: '2026-12-01T00:00:00Z',
  updatedAt: '2026-12-01T00:00:00Z',
  deletedAt: null,
}, 'raw material response valid');

// --- Adjust Stock ---
valid(adjustStockSchema, { change: 50, unit: 'meter', reason: 'Purchase receipt' }, 'adjust stock valid');
valid(adjustStockSchema, { change: -20, unit: 'meter', reason: 'Production issue', transactionType: 'PRODUCTION_ISSUE', unitCost: 150 }, 'adjust stock production issue');
invalid(adjustStockSchema, { change: 0, unit: 'meter', reason: 'x' }, 'adjust stock zero change not allowed (coerces but zero)');
invalid(adjustStockSchema, { change: 50, unit: '', reason: 'x' }, 'adjust stock empty unit');
invalid(adjustStockSchema, { change: 50, unit: 'meter', reason: '' }, 'adjust stock empty reason');
invalid(adjustStockSchema, { change: 50, unit: 'meter', reason: 'x', transactionType: 'INVALID_TYPE' }, 'adjust stock invalid transaction type');

// --- Supplier ---
const validSupplier = {
  name: 'Fabric Supplier Co',
  supplierNumber: 'SUP-001',
  contactName: 'John Doe',
  phone: '+977-1-4444444',
  email: 'contact@supplier.com',
  address: 'Kathmandu, Nepal',
  panVatNumber: 'PAN12345',
  status: 'ACTIVE',
  notes: 'Reliable supplier',
  externalRef: 'EXT-001',
  openingBalance: 50000,
};
valid(createSupplierSchema, validSupplier, 'create supplier valid');
valid(createSupplierSchema, { ...validSupplier, status: 'INACTIVE' }, 'create supplier inactive');
invalid(createSupplierSchema, { ...validSupplier, name: '' }, 'create supplier empty name');
invalid(createSupplierSchema, { ...validSupplier, email: 'not-email' }, 'create supplier invalid email');

// --- Purchase ---
const validPurchase = {
  supplierId: 'clu1111111111abcdef',
  invoiceNumber: 'INV-2026-001',
  invoiceDate: '2026-12-01T10:00:00Z',
  dueDate: '2026-12-15T10:00:00Z',
  currency: 'NPR',
  discountAmount: 0,
  notes: 'Quarterly purchase',
  items: [
    { rawMaterialId: 'clu2222222222abcdef', quantity: 100, unit: 'meter', unitPrice: '150.00', lineTotal: '15000.00' },
    { rawMaterialId: 'clu3333333333abcdef', quantity: 50, unit: 'kg', unitPrice: '200.00', lineTotal: '10000.00' },
  ],
};
valid(createPurchaseSchema, validPurchase, 'create purchase valid');
invalid(createPurchaseSchema, { ...validPurchase, items: [] }, 'create purchase empty items');
invalid(createPurchaseSchema, { ...validPurchase, supplierId: 'invalid' }, 'create purchase invalid supplierId');
invalid(createPurchaseSchema, { ...validPurchase, invoiceNumber: '' }, 'create purchase empty invoiceNumber');

valid(createPurchasePaymentSchema, {
  purchaseId: 'clu1111111111abcdef',
  amount: 5000,
  paymentMethod: 'bank_transfer',
  bankAccountId: 'clu4444444444abcdef',
}, 'create purchase payment valid');
invalid(createPurchasePaymentSchema, { purchaseId: 'clu1111111111abcdef', amount: 0, paymentMethod: 'cash' }, 'purchase payment zero amount');
invalid(createPurchasePaymentSchema, { purchaseId: 'clu1111111111abcdef', amount: 100, paymentMethod: '' }, 'purchase payment empty method');

// --- BOM ---
const validBom = {
  finishedGoodId: 'clu1111111111abcdef',
  version: '1.0',
  yieldPercent: 95,
  scrapPercent: 5,
  notes: 'Standard BOM',
  lines: [
    { rawMaterialId: 'clu2222222222abcdef', consumption: 2.5, unit: 'meter', scrapRate: 2 },
    { rawMaterialId: 'clu3333333333abcdef', consumption: 0.5, unit: 'kg', scrapRate: 1 },
  ],
};
valid(createBomSchema, validBom, 'create BOM valid');
invalid(createBomSchema, { ...validBom, lines: [] }, 'create BOM empty lines');
invalid(createBomSchema, { ...validBom, yieldPercent: 101 }, 'create BOM yield over 100');
invalid(createBomSchema, { ...validBom, lines: [{ ...validBom.lines[0], consumption: 0 }] }, 'create BOM zero consumption');

// --- Work Order ---
valid(createWorkOrderSchema, { finishedGoodId: 'clu1111111111abcdef', quantityPlanned: 100 }, 'create work order valid');
valid(createWorkOrderSchema, { finishedGoodId: 'clu1111111111abcdef', quantityPlanned: 100, notes: 'Urgent order' }, 'create work order with notes');
invalid(createWorkOrderSchema, { finishedGoodId: 'clu1111111111abcdef', quantityPlanned: 0 }, 'work order zero quantity');
invalid(createWorkOrderSchema, { finishedGoodId: 'invalid', quantityPlanned: 100 }, 'work order invalid finishedGoodId');

valid(workOrderStatusTransitionSchema, { status: 'DRAFT' }, 'work order status draft');
valid(workOrderStatusTransitionSchema, { status: 'COMPLETED' }, 'work order status completed');
invalid(workOrderStatusTransitionSchema, { status: 'INVALID' }, 'work order invalid status');

// --- Issue Material ---
valid(issueMaterialSchema, {
  workOrderId: 'clu1111111111abcdef',
  rawMaterialId: 'clu2222222222abcdef',
  quantity: 10,
  unit: 'meter',
  notes: 'Issued for cutting',
}, 'issue material valid');
invalid(issueMaterialSchema, { ...issueMaterialSchema.safeParse({}).success, workOrderId: 'clu1111111111abcdef', rawMaterialId: 'clu2222222222abcdef', quantity: 0, unit: 'meter' }, 'issue material zero quantity');
invalid(issueMaterialSchema, { workOrderId: 'clu1111111111abcdef', rawMaterialId: 'clu2222222222abcdef', quantity: 10, unit: '' }, 'issue material empty unit');

// --- Complete Production ---
valid(completeProductionSchema, {
  workOrderId: 'clu1111111111abcdef',
  finishedGoodId: 'clu1111111111abcdef',
  quantity: 50,
  unit: 'pcs',
  notes: 'Batch complete',
}, 'complete production valid');
invalid(completeProductionSchema, { ...completeProductionSchema.safeParse({}).success, workOrderId: 'clu1111111111abcdef', finishedGoodId: 'clu1111111111abcdef', quantity: -5, unit: 'pcs' }, 'complete production negative quantity');

// --- Customer ---
const validCustomer = {
  customerName: 'Garment Export Co',
  customerNumber: 'CUST-001',
  phone: '+977-1-5555555',
  email: 'orders@garment.com',
  address: 'Lalitpur, Nepal',
  panVatNumber: 'PAN67890',
  customerType: 'WHOLESALE',
  notes: 'Export customer',
  openingBalance: 0,
};
valid(createCustomerSchema, validCustomer, 'create customer valid');
invalid(createCustomerSchema, { ...validCustomer, customerName: '' }, 'create customer empty name');
invalid(createCustomerSchema, { ...validCustomer, email: 'bad-email' }, 'create customer invalid email');

// --- Sales Order ---
const validSalesOrder = {
  customerId: 'clu1111111111abcdef',
  orderDate: '2026-12-01T10:00:00Z',
  requiredBy: '2026-12-15T10:00:00Z',
  notes: 'Urgent export order',
  items: [
    { productId: 'clu2222222222abcdef', quantity: 500, unitPrice: '500.00', discountAmount: 0, taxAmount: 0 },
    { productId: 'clu3333333333abcdef', quantity: 300, unitPrice: '750.00', discountAmount: 50, taxAmount: 75 },
  ],
};
valid(createSalesOrderSchema, validSalesOrder, 'create sales order valid');
invalid(createSalesOrderSchema, { ...validSalesOrder, items: [] }, 'sales order empty items');
invalid(createSalesOrderSchema, { ...validSalesOrder, customerId: 'invalid' }, 'sales order invalid customerId');

// --- Sales Invoice ---
const validInvoice = {
  customerId: 'clu1111111111abcdef',
  salesOrderId: 'clu2222222222abcdef',
  invoiceDate: '2026-12-01T10:00:00Z',
  dueDate: '2026-12-15T10:00:00Z',
  discountAmount: 0,
  taxableAmount: 42500,
  nonTaxableAmount: 0,
  taxAmount: 6375,
  notes: 'Invoice for order',
  items: [
    { productId: 'clu2222222222abcdef', quantity: 500, unitPrice: '500.00', discountAmount: 0, taxableAmount: 250000, taxAmount: 37500 },
  ],
};
valid(createSalesInvoiceSchema, validInvoice, 'create sales invoice valid');
invalid(createSalesInvoiceSchema, { ...validInvoice, items: [] }, 'sales invoice empty items');
invalid(createSalesInvoiceSchema, { ...validInvoice, customerId: 'invalid' }, 'sales invoice invalid customerId');

valid(applyPaymentSchema, {
  invoiceId: 'clu1111111111abcdef',
  amount: 10000,
  paymentMethod: 'bank_transfer',
  bankAccountId: 'clu3333333333abcdef',
}, 'apply payment valid');
invalid(applyPaymentSchema, { invoiceId: 'clu1111111111abcdef', amount: -100, paymentMethod: 'cash' }, 'apply payment negative amount');
invalid(applyPaymentSchema, { invoiceId: 'clu1111111111abcdef', amount: 100, paymentMethod: '' }, 'apply payment empty method');

// --- User ---
valid(createUserSchema, {
  email: 'admin@merlin.local',
  password: 'SecurePass123',
  role: 'ADMIN',
  name: 'Admin User',
  jobTitle: 'System Administrator',
  organizationId: 1,
}, 'create user valid');
invalid(createUserSchema, { ...{ email: 'admin@merlin.local', password: 'SecurePass123', role: 'ADMIN', name: 'Admin', jobTitle: 'Admin', organizationId: 1 }, email: 'not-email' }, 'create user invalid email');
invalid(createUserSchema, { ...{ email: 'admin@merlin.local', password: 'short', role: 'ADMIN', name: 'Admin', jobTitle: 'Admin', organizationId: 1 }, password: 'short' }, 'create user short password');
invalid(createUserSchema, { ...{ email: 'admin@merlin.local', password: 'SecurePass123', role: 'ADMIN', name: 'Admin', jobTitle: 'Admin', organizationId: 1 }, role: 'SUPER_ADMIN' }, 'create user invalid role');

// --- Organization ---
valid(createOrganizationSchema, {
  name: 'Merlin Garments Pvt Ltd',
  taxpayerNumber: 'PAN123456',
  registrationNumber: 'REG789',
  address: 'Kathmandu, Nepal',
  city: 'Kathmandu',
  country: 'Nepal',
  phone: '+977-1-123456',
  email: 'info@merlin.local',
}, 'create organization valid');
invalid(createOrganizationSchema, { name: '' }, 'create organization empty name');
invalid(createOrganizationSchema, { ...{ name: 'Test Org', email: 'bad-email' }, email: 'bad-email' }, 'create organization invalid email');

console.log('All shared schema tests passed.');
