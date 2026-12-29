import {
  useQuery,
  useMutation,
  useQueryClient,
  type UseMutationOptions,
} from '@tanstack/react-query';
import { showErrorToast } from '../../services/toast';
import { manufacturingApi } from './api';
import { asList } from '../../lib/response';
import type { CreateBomInput, CreateWorkOrderInput } from '@merlin/shared';

export function useBoms(params: Record<string, unknown> = {}) {
  return useQuery({
    queryKey: ['manufacturing', 'boms', params],
    queryFn: () => manufacturingApi.listBoms(params as any),
    select: (res) => res.data,
  });
}

export function useBom(id: string | undefined) {
  return useQuery({
    queryKey: ['manufacturing', 'bom', id],
    queryFn: () => manufacturingApi.getBom(id!),
    enabled: !!id,
  });
}

export function useCreateBom() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateBomInput) => manufacturingApi.createBom(data),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['manufacturing', 'boms'] }),
    onError: (error: unknown) =>
      showErrorToast(error, 'Failed to create bill of materials.'),
  } as UseMutationOptions<unknown, unknown, CreateBomInput>);
}

export function useWorkOrders(params: Record<string, unknown> = {}) {
  return useQuery({
    queryKey: ['manufacturing', 'work-orders', params],
    queryFn: () => manufacturingApi.listWorkOrders(params as any),
    select: (res) => res.data,
  });
}

export function useFinishedGoods() {
  return useQuery({
    queryKey: ['manufacturing', 'finished-goods'],
    queryFn: () => manufacturingApi.listFinishedGoods(),
  });
}

export function useDeleteBom() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => manufacturingApi.deleteBom(id),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['manufacturing', 'boms'] }),
    onError: (error: unknown) =>
      showErrorToast(error, 'Failed to delete bill of materials.'),
  });
}

export function useWorkOrder(id: string | undefined) {
  return useQuery({
    queryKey: ['manufacturing', 'work-order', id],
    queryFn: () => manufacturingApi.getWorkOrder(id!),
    enabled: !!id,
  });
}

export function useCreateWorkOrder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateWorkOrderInput) =>
      manufacturingApi.createWorkOrder(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['manufacturing', 'work-orders'] });
      queryClient.invalidateQueries({ queryKey: ['inventory', 'materials'] });
    },
    onError: (error: unknown) =>
      showErrorToast(error, 'Failed to create work order.'),
  } as UseMutationOptions<unknown, unknown, CreateWorkOrderInput>);
}

export function useTransitionWorkOrder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      status,
    }: {
      id: string;
      status: string;
    }) => manufacturingApi.transitionWorkOrder(id, status),
    onSuccess: ({ id }) => {
      queryClient.invalidateQueries({ queryKey: ['manufacturing', 'work-orders'] });
      queryClient.invalidateQueries({ queryKey: ['manufacturing', 'work-order', id] });
    },
    onError: (error: unknown) => showErrorToast(error, 'Failed to update work order.'),
  });
}

export function useIssueMaterial() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id: string;
      data: unknown;
    }) => manufacturingApi.issueMaterialToWorkOrder(id, data),
    onSuccess: ({ id }) => {
      queryClient.invalidateQueries({ queryKey: ['manufacturing', 'work-orders'] });
      queryClient.invalidateQueries({ queryKey: ['manufacturing', 'work-order', id] });
      queryClient.invalidateQueries({ queryKey: ['inventory', 'materials'] });
    },
    onError: (error: unknown) =>
      showErrorToast(error, 'Failed to issue material.'),
  });
}

export function useCompleteWorkOrder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id: string;
      data: unknown;
    }) => manufacturingApi.completeWorkOrder(id, data),
    onSuccess: ({ id }) => {
      queryClient.invalidateQueries({ queryKey: ['manufacturing', 'work-orders'] });
      queryClient.invalidateQueries({ queryKey: ['manufacturing', 'work-order', id] });
    },
    onError: (error: unknown) =>
      showErrorToast(error, 'Failed to complete production.'),
  });
}
