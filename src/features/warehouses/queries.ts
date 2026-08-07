import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  warehousesApi,
  type CreateWarehouseDto,
  type UpdateWarehouseDto,
  type Warehouse,
  type WarehouseCorrectDto,
  type WarehouseCorrectTransferDto,
  type WarehouseIssueDto,
  type WarehouseMovementItem,
  type WarehouseMovementsParams,
  type WarehouseReceiptDto,
  type WarehouseStock,
  type WarehousesListParams,
} from '@/api/warehouses.api';
import { catalogApi, type Product } from '@/api/catalog.api';
import { usersApi, ROLE_IDS, type User } from '@/api/users.api';
import type { ListParams, Paginated } from '@/api/types';
// Кросс-фичевый импорт: сцепленная корректировка двигает и реестр ТП (A22).
import { vanInventoryKeys } from '@/features/inventory/queries';

/* ─────────────────────────── Ключи запросов ─────────────────────────── */

export const warehousesKeys = {
  all: ['warehouses'] as const,
  lists: () => [...warehousesKeys.all, 'list'] as const,
  list: (params: WarehousesListParams) => [...warehousesKeys.lists(), params] as const,
  details: () => [...warehousesKeys.all, 'detail'] as const,
  detail: (id: string) => [...warehousesKeys.details(), id] as const,
  stock: (id: string) => [...warehousesKeys.detail(id), 'stock'] as const,
  movements: (id: string, params: WarehouseMovementsParams) =>
    [...warehousesKeys.detail(id), 'movements', params] as const,
};

/* ─────────────────────────── Чтение ─────────────────────────── */

/** A21 — список складов (пагинация {data,hasNextPage}; фильтр archived в params). */
export function useWarehouses(params: WarehousesListParams) {
  return useQuery<Paginated<Warehouse>>({
    queryKey: warehousesKeys.list(params),
    queryFn: () => warehousesApi.list(params),
    placeholderData: (prev) => prev,
  });
}

/** A21 — карточка склада. */
export function useWarehouse(id: string | undefined) {
  return useQuery<Warehouse>({
    queryKey: warehousesKeys.detail(id ?? ''),
    queryFn: () => warehousesApi.get(id as string),
    enabled: Boolean(id),
  });
}

/** A21 — сверка остатков склада. */
export function useWarehouseStock(id: string | undefined, enabled = true) {
  return useQuery<WarehouseStock>({
    queryKey: warehousesKeys.stock(id ?? ''),
    queryFn: () => warehousesApi.stock(id as string),
    enabled: Boolean(id) && enabled,
  });
}

/** A21 — журнал движений склада (бесконечная пагинация). */
export function useWarehouseMovements(
  id: string | undefined,
  params: WarehouseMovementsParams,
  enabled = true,
) {
  return useQuery<Paginated<WarehouseMovementItem>>({
    queryKey: warehousesKeys.movements(id ?? '', params),
    queryFn: () => warehousesApi.movements(id as string, params),
    enabled: Boolean(id) && enabled,
    placeholderData: (prev) => prev,
  });
}

/* ─────────────────────── Справочники для селектов ─────────────────────── */

/** Лёгкий список товаров каталога — для строк выдачи/приёмки/корректировки. */
export function useProductsLookup(enabled = true) {
  return useQuery<Paginated<Product>>({
    queryKey: ['products', 'lookup', { limit: 100 }] as const,
    queryFn: () => catalogApi.listProducts({ limit: 100 }),
    enabled,
    staleTime: 60_000,
  });
}

/** Лёгкий список ТП (sales_rep) — для селекта salesRepId в выдаче. */
export function useSalesRepsLookup(enabled = true) {
  const params: ListParams = { roleId: ROLE_IDS.sales_rep, limit: 100 };
  return useQuery<Paginated<User>>({
    queryKey: ['users', 'list', params] as const,
    queryFn: () => usersApi.list(params),
    enabled,
    staleTime: 60_000,
  });
}

/* ─────────────────────────── Мутации ─────────────────────────── */

/** Инвалидация списков + (опц.) карточки/сверки/журнала конкретного склада. */
function useInvalidateWarehouse() {
  const qc = useQueryClient();
  return (id?: string) => {
    void qc.invalidateQueries({ queryKey: warehousesKeys.lists() });
    if (id) void qc.invalidateQueries({ queryKey: warehousesKeys.detail(id) });
  };
}

export function useCreateWarehouse() {
  const invalidate = useInvalidateWarehouse();
  return useMutation<Warehouse, unknown, CreateWarehouseDto>({
    mutationFn: (dto) => warehousesApi.create(dto),
    onSuccess: () => invalidate(),
  });
}

export function useUpdateWarehouse() {
  const invalidate = useInvalidateWarehouse();
  return useMutation<Warehouse, unknown, { id: string; dto: UpdateWarehouseDto }>({
    mutationFn: ({ id, dto }) => warehousesApi.update(id, dto),
    onSuccess: (_data, { id }) => invalidate(id),
  });
}

export function useIssueStock() {
  const invalidate = useInvalidateWarehouse();
  return useMutation<WarehouseStock, unknown, { id: string; dto: WarehouseIssueDto }>({
    mutationFn: ({ id, dto }) => warehousesApi.issue(id, dto),
    onSuccess: (_data, { id }) => invalidate(id),
  });
}

export function useReceiptStock() {
  const invalidate = useInvalidateWarehouse();
  return useMutation<WarehouseStock, unknown, { id: string; dto: WarehouseReceiptDto }>({
    mutationFn: ({ id, dto }) => warehousesApi.receipt(id, dto),
    onSuccess: (_data, { id }) => invalidate(id),
  });
}

export function useCorrectStock() {
  const invalidate = useInvalidateWarehouse();
  return useMutation<WarehouseStock, unknown, { id: string; dto: WarehouseCorrectDto }>({
    mutationFn: ({ id, dto }) => warehousesApi.correct(id, dto),
    onSuccess: (_data, { id }) => invalidate(id),
  });
}

/**
 * A21 (Wave 14) — сцепленная корректировка перемещения склад↔ТП.
 * Одна транзакция правит ДВА реестра, поэтому инвалидируем и склад, и «Товар у ТП»:
 * иначе карточка ТП покажет старый остаток.
 */
export function useCorrectTransfer() {
  const qc = useQueryClient();
  const invalidate = useInvalidateWarehouse();
  return useMutation<WarehouseStock, unknown, { id: string; dto: WarehouseCorrectTransferDto }>({
    mutationFn: ({ id, dto }) => warehousesApi.correctTransfer(id, dto),
    onSuccess: (_data, { id }) => {
      invalidate(id);
      void qc.invalidateQueries({ queryKey: vanInventoryKeys.all });
    },
  });
}
