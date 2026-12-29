import {
  useQuery,
  useMutation,
  useQueryClient,
  type UseMutationOptions,
} from '@tanstack/react-query';
import { showErrorToast } from '../../services/toast';
import { inventoryApi } from './api';
import { asList } from '../../lib/response';
import type {
  CreateRawMaterialInput,
  UpdateRawMaterialInput,
  CreateSupplierInput,
  CreatePurchaseInput,
} from '@merlin/shared';

export function useMaterials(params: Record<string, unknown> = {}) {
  return useQuery({
    queryKey: ['inventory', 'materials', params],
    queryFn: () => inventoryApi.listMaterials(params as any),
    select: (res) => res.data,
  });
}

export function useMaterial(id: string | undefined) {
  return useQuery({
    queryKey: ['inventory', 'material', id],
    queryFn: () => inventoryApi.getMaterial(id!),
    enabled: !!id,
  });
}

export function useCreateMaterial() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateRawMaterialInput) =>
      inventoryApi.createMaterial(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['inventory', 'materials'] });
      queryClient.invalidateQueries({ queryKey: ['inventory', 'alerts'] });
    },
    onError: (error: unknown) =>
      showErrorToast(error, 'Failed to create material.'),
  } as UseMutationOptions<unknown, unknown, CreateRawMaterialInput>);
}

export function useUpdateMaterial(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: UpdateRawMaterialInput) =>
      inventoryApi.updateMaterial(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['inventory', 'materials'] });
      queryClient.invalidateQueries({ queryKey: ['inventory', 'material', id] });
    },
    onError: (error: unknown) => showErrorToast(error, 'Failed to update material.'),
  } as UseMutationOptions<unknown, unknown, UpdateRawMaterialInput>);
}

export function useToggleMaterial() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) =>
      inventoryApi.toggleMaterial(id, active),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['inventory', 'materials'] });
      queryClient.invalidateQueries({ queryKey: ['inventory', 'alerts'] });
    },
    onError: (error: unknown) => showErrorToast(error, 'Failed to update status.'),
  });
}

export function useDeleteMaterial() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => inventoryApi.deleteMaterial(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['inventory', 'materials'] });
      queryClient.invalidateQueries({ queryKey: ['inventory', 'alerts'] });
    },
    onError: (error: unknown) => showErrorToast(error, 'Failed to delete material.'),
  });
}

export function useAdjustStock() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: unknown }) =>
      inventoryApi.adjustStock(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['inventory', 'materials'] });
      queryClient.invalidateQueries({ queryKey: ['inventory', 'alerts'] });
    },
    onError: (error: unknown) => showErrorToast(error, 'Failed to adjust stock.'),
  });
}

export function useCategories() {
  return useQuery({
    queryKey: ['inventory', 'categories'],
    queryFn: () => inventoryApi.listCategories().then((res) => asList(res)),
    select: (res) => res.data,
  });
}

export function useCreateCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: { categoryName: string; description?: string }) =>
      inventoryApi.createCategory(data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['inventory', 'categories'] }),
    onError: (error: unknown) => showErrorToast(error, 'Failed to create category.'),
  });
}

export function useDeleteCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => inventoryApi.deleteCategory(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['inventory', 'categories'] }),
    onError: (error: unknown) => showErrorToast(error, 'Failed to delete category.'),
  });
}

export function useSuppliers(params: Record<string, unknown> = {}) {
  return useQuery({
    queryKey: ['inventory', 'suppliers', params],
    queryFn: () => inventoryApi.listSuppliers(params as any),
    select: (res) => res.data,
  });
}

export function useSupplier(id: string | undefined) {
  return useQuery({
    queryKey: ['inventory', 'supplier', id],
    queryFn: () => inventoryApi.getSupplier(id!),
    enabled: !!id,
  });
}

export function useCreateSupplier() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateSupplierInput) => inventoryApi.createSupplier(data),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['inventory', 'suppliers'] }),
    onError: (error: unknown) => showErrorToast(error, 'Failed to create supplier.'),
  } as UseMutationOptions<unknown, unknown, CreateSupplierInput>);
}

export function useUpdateSupplier(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: Partial<CreateSupplierInput>) =>
      inventoryApi.updateSupplier(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['inventory', 'suppliers'] });
      queryClient.invalidateQueries({ queryKey: ['inventory', 'supplier', id] });
    },
    onError: (error: unknown) => showErrorToast(error, 'Failed to update supplier.'),
  });
}

export function useToggleSupplier() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'ACTIVE' | 'INACTIVE' }) =>
      inventoryApi.toggleSupplier(id, status),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['inventory', 'suppliers'] }),
    onError: (error: unknown) => showErrorToast(error, 'Failed to update status.'),
  });
}

export function useDeleteSupplier() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => inventoryApi.deleteSupplier(id),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['inventory', 'suppliers'] }),
    onError: (error: unknown) =>
      showErrorToast(error, 'Failed to delete supplier.'),
  });
}

export function usePurchases(params: Record<string, unknown> = {}) {
  return useQuery({
    queryKey: ['inventory', 'purchases', params],
    queryFn: () => inventoryApi.listPurchases(params as any),
    select: (res) => res.data,
  });
}

export function usePurchase(id: string | undefined) {
  return useQuery({
    queryKey: ['inventory', 'purchase', id],
    queryFn: () => inventoryApi.getPurchase(id!),
    enabled: !!id,
  });
}

export function useCreatePurchase() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: CreatePurchaseInput) => inventoryApi.createPurchase(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['inventory', 'purchases'] });
      queryClient.invalidateQueries({ queryKey: ['inventory', 'materials'] });
    },
    onError: (error: unknown) => showErrorToast(error, 'Failed to record purchase.'),
  } as UseMutationOptions<unknown, unknown, CreatePurchaseInput>);
}

export function useDeletePurchase() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => inventoryApi.deletePurchase(id),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['inventory', 'purchases'] }),
    onError: (error: unknown) =>
      showErrorToast(error, 'Failed to delete purchase.'),
  });
}

export function useAlerts() {
  return useQuery({
    queryKey: ['inventory', 'alerts'],
    queryFn: () => inventoryApi.listAlerts(),
  });
}

export function useAcknowledgeAlert() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => inventoryApi.acknowledgeAlert(id),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['inventory', 'alerts'] }),
    onError: (error: unknown) =>
      showErrorToast(error, 'Failed to acknowledge alert.'),
  });
}
