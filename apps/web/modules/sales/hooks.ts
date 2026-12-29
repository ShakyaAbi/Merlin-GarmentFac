import {
  useQuery,
  useMutation,
  useQueryClient,
  type UseMutationOptions,
} from '@tanstack/react-query';
import { showErrorToast } from '../../services/toast';
import { salesApi } from './api';
import { asList } from '../../lib/response';
import type {
  CreateCustomerInput,
  CreateSalesOrderInput,
  CreateSalesInvoiceInput,
} from '@merlin/shared';

export function useCustomers(params: Record<string, unknown> = {}) {
  return useQuery({
    queryKey: ['sales', 'customers', params],
    queryFn: () => salesApi.listCustomers(params as any),
    select: (res) => res.data,
  });
}

export function useDeleteCustomer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => salesApi.deleteCustomer(id),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['sales', 'customers'] }),
    onError: (error: unknown) =>
      showErrorToast(error, 'Failed to delete customer.'),
  });
}

export function useProducts(search?: string) {
  return useQuery({
    queryKey: ['sales', 'products', search],
    queryFn: () => salesApi.listProducts(search),
    enabled: !!search,
  });
}

export function useSalesOrders(params: Record<string, unknown> = {}) {
  return useQuery({
    queryKey: ['sales', 'orders', params],
    queryFn: () => salesApi.listSalesOrders(params as any),
    select: (res) => res.data,
  });
}

export function useSalesOrder(id: string | undefined) {
  return useQuery({
    queryKey: ['sales', 'order', id],
    queryFn: () => salesApi.getSalesOrder(id!),
    enabled: !!id,
  });
}

export function useCreateSalesOrder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateSalesOrderInput) =>
      salesApi.createSalesOrder(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sales', 'orders'] });
      queryClient.invalidateQueries({ queryKey: ['sales', 'invoices'] });
    },
    onError: (error: unknown) =>
      showErrorToast(error, 'Failed to create sales order.'),
  } as UseMutationOptions<unknown, unknown, CreateSalesOrderInput>);
}

export function useUpdateSalesOrder(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: Partial<CreateSalesOrderInput>) =>
      salesApi.updateSalesOrder(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sales', 'orders'] });
      queryClient.invalidateQueries({ queryKey: ['sales', 'order', id] });
    },
    onError: (error: unknown) =>
      showErrorToast(error, 'Failed to update sales order.'),
  });
}

export function useConfirmSalesOrder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => salesApi.confirmSalesOrder(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sales', 'orders'] });
      queryClient.invalidateQueries({ queryKey: ['sales', 'invoices'] });
    },
    onError: (error: unknown) =>
      showErrorToast(error, 'Failed to confirm order.'),
  });
}

export function useFulfillSalesOrder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => salesApi.fulfillSalesOrder(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sales', 'orders'] });
      queryClient.invalidateQueries({ queryKey: ['sales', 'invoices'] });
    },
    onError: (error: unknown) =>
      showErrorToast(error, 'Failed to fulfill order.'),
  });
}

export function useCancelSalesOrder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason?: string }) =>
      salesApi.cancelSalesOrder(id, reason),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sales', 'orders'] });
      queryClient.invalidateQueries({ queryKey: ['sales', 'invoices'] });
    },
    onError: (error: unknown) => showErrorToast(error, 'Failed to cancel order.'),
  });
}

export function useSalesInvoices(params: Record<string, unknown> = {}) {
  return useQuery({
    queryKey: ['sales', 'invoices', params],
    queryFn: () => salesApi.listSalesInvoices(params as any),
    select: (res) => res.data,
  });
}

export function useSalesInvoice(id: string | undefined) {
  return useQuery({
    queryKey: ['sales', 'invoice', id],
    queryFn: () => salesApi.getSalesInvoice(id!),
    enabled: !!id,
  });
}

export function useCreateSalesInvoice() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateSalesInvoiceInput) =>
      salesApi.createSalesInvoice(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sales', 'invoices'] });
      queryClient.invalidateQueries({ queryKey: ['sales', 'orders'] });
    },
    onError: (error: unknown) =>
      showErrorToast(error, 'Failed to create invoice.'),
  } as UseMutationOptions<unknown, unknown, CreateSalesInvoiceInput>);
}

export function useUpdateSalesInvoice(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: Partial<CreateSalesInvoiceInput>) =>
      salesApi.updateSalesInvoice(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sales', 'invoices'] });
      queryClient.invalidateQueries({ queryKey: ['sales', 'invoice', id] });
    },
    onError: (error: unknown) =>
      showErrorToast(error, 'Failed to update invoice.'),
  });
}

export function useIssueSalesInvoice() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => salesApi.issueSalesInvoice(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sales', 'invoices'] });
      queryClient.invalidateQueries({ queryKey: ['sales', 'orders'] });
    },
    onError: (error: unknown) =>
      showErrorToast(error, 'Failed to issue invoice.'),
  });
}

export function useRecordSalesInvoicePayment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      body,
    }: {
      id: string;
      body: unknown;
    }) => salesApi.recordSalesInvoicePayment(id, body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sales', 'invoices'] });
    },
    onError: (error: unknown) =>
      showErrorToast(error, 'Failed to record payment.'),
  });
}

export function useCancelSalesInvoice() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body?: unknown }) =>
      salesApi.cancelSalesInvoice(id, body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sales', 'invoices'] });
    },
    onError: (error: unknown) =>
      showErrorToast(error, 'Failed to cancel invoice.'),
  });
}

export function useCreateCustomer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateCustomerInput) => salesApi.createCustomer(data),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['sales', 'customers'] }),
    onError: (error: unknown) =>
      showErrorToast(error, 'Failed to create customer.'),
  } as UseMutationOptions<unknown, unknown, CreateCustomerInput>);
}
