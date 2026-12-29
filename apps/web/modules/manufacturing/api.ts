import { request } from '../../services/apiClient';
import { asList } from '../../lib/response';
import type {
  BomResponse,
  CreateBomInput,
  WorkOrderResponse,
  CreateWorkOrderInput,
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

export const manufacturingApi = {
  listBoms(params?: { search?: string; finishedGoodId?: string; page?: number; pageSize?: number }) {
    return request<Paginated<BomResponse>>(`/inventory/boms?${qp(params)}`).then(
      (res) => asList<BomResponse>(res),
    );
  },

  getBom: (id: string) => request<BomResponse>(`/inventory/boms/${id}`),

  createBom: (data: CreateBomInput) =>
    request<BomResponse>('/inventory/boms', {
      method: 'POST',
      body: data,
    }),

  listWorkOrders(params?: {
    search?: string;
    status?: string;
    page?: number;
    pageSize?: number;
  }) {
    return request<Paginated<WorkOrderResponse>>(
      `/inventory/work-orders?${qp(params)}`,
    ).then((res) => asList<WorkOrderResponse>(res));
  },

  listFinishedGoods: () =>
    request<{ id: string; name: string; sku?: string | null }[]>(
      '/inventory/finished-goods',
    ),

  deleteBom: (id: string) =>
    request<void>(`/inventory/boms/${id}`, { method: 'DELETE' }),

  getWorkOrder: (id: string) =>
    request<WorkOrderResponse>(`/inventory/work-orders/${id}`),

  createWorkOrder: (data: CreateWorkOrderInput) =>
    request<WorkOrderResponse>('/inventory/work-orders', {
      method: 'POST',
      body: data,
    }),

  transitionWorkOrder: (id: string, status: string) =>
    request<WorkOrderResponse>(`/inventory/work-orders/${id}/status`, {
      method: 'POST',
      body: { status },
    }),

  issueMaterialToWorkOrder: (id: string, data: unknown) =>
    request(`/inventory/work-orders/${id}/issue-material`, {
      method: 'POST',
      body: data,
    }),

  completeWorkOrder: (id: string, data: unknown) =>
    request<WorkOrderResponse>(`/inventory/work-orders/${id}/complete`, {
      method: 'POST',
      body: data,
    }),
};
