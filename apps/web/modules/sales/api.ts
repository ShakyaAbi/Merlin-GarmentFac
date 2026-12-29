import { request } from '../../services/apiClient';
import { asList } from '../../lib/response';
import type {
  CustomerResponse,
  CreateCustomerInput,
  SalesOrderResponse,
  CreateSalesOrderInput,
  SalesInvoiceResponse,
  CreateSalesInvoiceInput,
} from '@merlin/shared';

type Paginated<T> = {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
};

function qp(params?: Record<string, string | number | boolean | undefined>) {
  const q = new URLSearchParams();
  for (const [key, value] of Object.entries(params ?? {})) {
    if (value === undefined || value === null || value === '') continue;
    q.set(key, String(value));
  }
  return q.toString();
}

export const salesApi = {
  listCustomers(params?: { search?: string; page?: number; pageSize?: number }) {
    return request<Paginated<CustomerResponse>>(
      `/sales-invoices/customers?${qp(params)}`,
    ).then((res) => asList<CustomerResponse>(res));
  },

  createCustomer: (data: CreateCustomerInput) =>
    request<CustomerResponse>('/sales-invoices/customers', {
      method: 'POST',
      body: data,
    }),

  deleteCustomer: (id: string) =>
    request<void>(`/sales-invoices/customers/${id}`, { method: 'DELETE' }),

  listProducts: (search?: string) => {
    const q = new URLSearchParams();
    if (search) q.set('search', search);
    return request<{ id: string; name: string; sku?: string | null }[]>(
      `/sales-invoices/products?${q.toString()}`,
    );
  },

  listSalesOrders(params?: {
    search?: string;
    status?: string;
    customerId?: string;
    page?: number;
    pageSize?: number;
  }) {
    return request<Paginated<SalesOrderResponse>>(
      `/sales-orders?${qp(params)}`,
    ).then((res) => asList<SalesOrderResponse>(res));
  },

  getSalesOrder: (id: string) =>
    request<SalesOrderResponse>(`/sales-orders/${id}`),

  createSalesOrder: (data: CreateSalesOrderInput) =>
    request<SalesOrderResponse>('/sales-orders', {
      method: 'POST',
      body: data,
    }),

  updateSalesOrder: (id: string, data: Partial<CreateSalesOrderInput>) =>
    request<SalesOrderResponse>(`/sales-orders/${id}`, {
      method: 'PATCH',
      body: data,
    }),

  confirmSalesOrder: (id: string) =>
    request<SalesOrderResponse>(`/sales-orders/${id}/confirm`, {
      method: 'POST',
    }),

  fulfillSalesOrder: (id: string) =>
    request<SalesOrderResponse>(`/sales-orders/${id}/fulfill`, {
      method: 'POST',
    }),

  cancelSalesOrder: (id: string, reason?: string) =>
    request<SalesOrderResponse>(`/sales-orders/${id}/cancel`, {
      method: 'POST',
      body: { reason },
    }),

  listSalesInvoices(params?: {
    search?: string;
    customerId?: string;
    status?: string;
    paymentStatus?: string;
    page?: number;
    pageSize?: number;
  }) {
    return request<Paginated<SalesInvoiceResponse>>(
      `/sales-invoices?${qp(params)}`,
    ).then((res) => asList<SalesInvoiceResponse>(res));
  },

  getSalesInvoice: (id: string) =>
    request<SalesInvoiceResponse>(`/sales-invoices/${id}`),

  createSalesInvoice: (data: CreateSalesInvoiceInput) =>
    request<SalesInvoiceResponse>('/sales-invoices', {
      method: 'POST',
      body: data,
    }),

  updateSalesInvoice: (id: string, data: Partial<CreateSalesInvoiceInput>) =>
    request<SalesInvoiceResponse>(`/sales-invoices/${id}`, {
      method: 'PATCH',
      body: data,
    }),

  issueSalesInvoice: (id: string) =>
    request<SalesInvoiceResponse>(`/sales-invoices/${id}/issue`, {
      method: 'POST',
    }),

  recordSalesInvoicePayment: (id: string, body: unknown) =>
    request(`/sales-invoices/${id}/payment`, {
      method: 'POST',
      body,
    }),

  cancelSalesInvoice: (id: string, body?: unknown) =>
    request<SalesInvoiceResponse>(`/sales-invoices/${id}/cancel`, {
      method: 'POST',
      body,
    }),
};
