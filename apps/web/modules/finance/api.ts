import { request } from '../../services/apiClient';
import { asList } from '../../lib/response';
import type { ExpenseResponse } from '@merlin/shared';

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

export type PaymentRow = {
  id: string;
  source: 'SALES' | 'PURCHASE';
  invoiceId: string;
  invoiceNumber?: string | null;
  invoiceStatus?: string | null;
  customerName?: string | null;
  amount: number;
  paymentMethod?: string | null;
  paymentDate?: string | null;
  note?: string | null;
};

function asPayments(data: unknown): PaymentRow[] {
  if (Array.isArray(data)) return data as PaymentRow[];
  const paged = data as { data?: unknown[] } | null | undefined;
  return (paged?.data ?? []) as PaymentRow[];
}

export const financeApi = {
  listPayments(params?: {
    search?: string;
    source?: string;
    status?: string;
    page?: number;
    pageSize?: number;
  }) {
    return request<PaymentRow[]>(`/finance/payments?${qp(params)}`).then(asPayments);
  },

  getPayment: (id: string) =>
    request<{ id: string; source: string; invoiceId: string; amount: number; paymentMethod: string; paymentDate?: string | null; note?: string | null }>(
      `/finance/payments/${id}`,
    ),

  createPayment: (body: unknown) =>
    request('/finance/payments', { method: 'POST', body }),

  updatePayment: (id: string, body: unknown) =>
    request(`/finance/payments/${id}`, { method: 'PATCH', body }),

  deletePayment: (id: string) =>
    request<void>(`/finance/payments/${id}`, { method: 'DELETE' }),

  listExpenses(params?: { search?: string; status?: string; category?: string }) {
    return request<Paginated<ExpenseResponse>>(`/expenses?${qp(params)}`).then(
      (res) => asList<ExpenseResponse>(res),
    );
  },

  getExpense: (id: string) => request<ExpenseResponse>(`/expenses/${id}`),

  createExpense: (body: unknown) =>
    request('/expenses', { method: 'POST', body }),

  updateExpense: (id: string, body: unknown) =>
    request(`/expenses/${id}`, { method: 'PATCH', body }),

  removeExpense: (id: string) => request<void>(`/expenses/${id}`, { method: 'DELETE' }),
};
