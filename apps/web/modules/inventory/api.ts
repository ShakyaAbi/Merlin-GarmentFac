import { request } from '../../services/apiClient';
import { asList } from '../../lib/response';
import type {
  CreateRawMaterialInput,
  RawMaterialResponse,
  UpdateRawMaterialInput,
  CreateSupplierInput,
  SupplierResponse,
  CreatePurchaseInput,
  PurchaseResponse,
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

export const inventoryApi = {
  listMaterials(params?: {
    search?: string;
    categoryId?: string;
    active?: string;
    page?: number;
    pageSize?: number;
  }) {
    return request<Paginated<RawMaterialResponse>>(
      `/inventory/materials?${qp(params)}`,
    ).then((res) => asList<RawMaterialResponse>(res));
  },

  getMaterial: (id: string) =>
    request<RawMaterialResponse>(`/inventory/materials/${id}`),

  createMaterial: (data: CreateRawMaterialInput) =>
    request<RawMaterialResponse>('/inventory/materials', {
      method: 'POST',
      body: data,
    }),

  updateMaterial: (id: string, data: UpdateRawMaterialInput) =>
    request<RawMaterialResponse>(`/inventory/materials/${id}`, {
      method: 'PUT',
      body: data,
    }),

  toggleMaterial: (id: string, active: boolean) =>
    request<RawMaterialResponse>(`/inventory/materials/${id}/status`, {
      method: 'PATCH',
      body: { active },
    }),

  deleteMaterial: (id: string) =>
    request<void>(`/inventory/materials/${id}`, { method: 'DELETE' }),

  adjustStock: (id: string, data: unknown) =>
    request(
      `/inventory/materials/${id}/adjust-stock`,
      { method: 'PATCH', body: data },
    ),

  listCategories: () =>
    request<{ id: string; name: string; description?: string }[]>(
      '/inventory/material-categories',
    ),

  createCategory: (data: { categoryName: string; description?: string }) =>
    request('/inventory/material-categories', {
      method: 'POST',
      body: data,
    }),

  deleteCategory: (id: string) =>
    request<void>(`/inventory/material-categories/${id}`, { method: 'DELETE' }),

  listSuppliers(params?: {
    search?: string;
    status?: string;
    page?: number;
    pageSize?: number;
  }) {
    return request<Paginated<SupplierResponse>>(
      `/inventory/suppliers?${qp(params)}`,
    ).then((res) => asList<SupplierResponse>(res));
  },

  getSupplier: (id: string) =>
    request<SupplierResponse>(`/inventory/suppliers/${id}`),

  createSupplier: (data: CreateSupplierInput) =>
    request<SupplierResponse>('/inventory/suppliers', {
      method: 'POST',
      body: data,
    }),

  updateSupplier: (id: string, data: Partial<CreateSupplierInput>) =>
    request<SupplierResponse>(`/inventory/suppliers/${id}`, {
      method: 'PUT',
      body: data,
    }),

  toggleSupplier: (id: string, status: 'ACTIVE' | 'INACTIVE') =>
    request<SupplierResponse>(`/inventory/suppliers/${id}/status`, {
      method: 'PATCH',
      body: { status },
    }),

  deleteSupplier: (id: string) =>
    request<void>(`/inventory/suppliers/${id}`, { method: 'DELETE' }),

  listPurchases(params?: {
    search?: string;
    supplierId?: string;
    status?: string;
    page?: number;
    pageSize?: number;
  }) {
    return request<Paginated<PurchaseResponse>>(
      `/inventory/purchases?${qp(params)}`,
    ).then((res) => asList<PurchaseResponse>(res));
  },

  getPurchase: (id: string) =>
    request<PurchaseResponse>(`/inventory/purchases/${id}`),

  createPurchase: (data: CreatePurchaseInput) =>
    request<PurchaseResponse>('/inventory/purchases', {
      method: 'POST',
      body: data,
    }),

  deletePurchase: (id: string) =>
    request<void>(`/inventory/purchases/${id}`, { method: 'DELETE' }),

  listAlerts: () =>
    request<
      {
        id: string;
        rawMaterialId: string;
        acknowledged?: boolean;
        createdAt?: string;
        rawMaterial?: { id: string; name: string; sku?: string | null } | null;
      }[]
    >('/inventory/alerts'),

  acknowledgeAlert: (id: string) =>
    request(`/inventory/alerts/${id}/ack`, { method: 'POST' }),
};
