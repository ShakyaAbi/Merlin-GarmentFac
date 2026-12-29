import {
  useQuery,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query';
import { showErrorToast } from '../../services/toast';
import { financeApi } from './api';
import { asList } from '../../lib/response';

export function usePayments(params: Record<string, unknown> = {}) {
  return useQuery({
    queryKey: ['finance', 'payments', params],
    queryFn: () => financeApi.listPayments(params as any),
  });
}

export function useCreatePayment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: unknown) => financeApi.createPayment(body),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['finance', 'payments'] }),
    onError: (error: unknown) =>
      showErrorToast(error, 'Failed to record payment.'),
  });
}

export function useUpdatePayment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      body,
    }: {
      id: string;
      body: unknown;
    }) => financeApi.updatePayment(id, body),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['finance', 'payments'] }),
    onError: (error: unknown) =>
      showErrorToast(error, 'Failed to update payment.'),
  });
}

export function useDeletePayment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => financeApi.deletePayment(id),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['finance', 'payments'] }),
    onError: (error: unknown) =>
      showErrorToast(error, 'Failed to delete payment.'),
  });
}

export function useExpenses(params: Record<string, unknown> = {}) {
  return useQuery({
    queryKey: ['finance', 'expenses', params],
    queryFn: () => financeApi.listExpenses(params as any),
    select: (res) => res.data,
  });
}

export function useExpense(id: string | undefined) {
  return useQuery({
    queryKey: ['finance', 'expense', id],
    queryFn: () => financeApi.getExpense(id!),
    enabled: !!id,
  });
}

export function useCreateExpense() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: unknown) => financeApi.createExpense(body),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['finance', 'expenses'] }),
    onError: (error: unknown) => showErrorToast(error, 'Failed to create expense.'),
  });
}

export function useUpdateExpense(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: unknown) => financeApi.updateExpense(id, body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['finance', 'expenses'] });
      queryClient.invalidateQueries({ queryKey: ['finance', 'expense', id] });
    },
    onError: (error: unknown) => showErrorToast(error, 'Failed to update expense.'),
  });
}

export function useRemoveExpense() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => financeApi.removeExpense(id),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['finance', 'expenses'] }),
    onError: (error: unknown) =>
      showErrorToast(error, 'Failed to delete expense.'),
  });
}
