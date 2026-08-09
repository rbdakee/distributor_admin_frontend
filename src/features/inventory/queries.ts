import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  vanInventoryApi,
  type VanInventoryRow,
  type VanReconciliation,
  type VanLoadDto,
  type VanHandoverDto,
  type VanCorrectDto,
} from '@/api/vanInventory.api';
import { catalogApi, type Product } from '@/api/catalog.api';
import { warehousesApi, type Warehouse } from '@/api/warehouses.api';
import type { ListParams, Paginated } from '@/api/types';

/* ─────────────────────────── Ключи запросов ─────────────────────────── */

export const vanInventoryKeys = {
  all: ['van-inventory'] as const,
  lists: () => [...vanInventoryKeys.all, 'list'] as const,
  list: (params: ListParams) => [...vanInventoryKeys.lists(), params] as const,
  details: () => [...vanInventoryKeys.all, 'detail'] as const,
  detail: (repId: string) => [...vanInventoryKeys.details(), repId] as const,
};

/* ─────────────────────────── Чтение ─────────────────────────── */

/** A22 — список остатков у ТП (пагинация {data,hasNextPage}). */
export function useVanInventory(params: ListParams) {
  return useQuery<Paginated<VanInventoryRow>>({
    queryKey: vanInventoryKeys.list(params),
    queryFn: () => vanInventoryApi.list(params),
    placeholderData: (prev) => prev,
  });
}

/** A22 — сверка van-остатка конкретного ТП. */
export function useVanReconciliation(repId: string | undefined) {
  return useQuery<VanReconciliation>({
    queryKey: vanInventoryKeys.detail(repId ?? ''),
    queryFn: () => vanInventoryApi.getByRep(repId as string),
    enabled: Boolean(repId),
  });
}

/* ─────────────────────── Справочники для селектов ─────────────────────── */

/** Лёгкий список товаров каталога — для селектов в диалогах загрузки/сдачи/корректировки. */
export function useProductsLookup(enabled = true) {
  return useQuery<Paginated<Product>>({
    queryKey: ['products', 'lookup', { limit: 100 }] as const,
    queryFn: () => catalogApi.listProducts({ limit: 100 }),
    enabled,
    staleTime: 60_000,
  });
}

/**
 * Лёгкий список складов — для селекта «откуда/куда» в выдаче и сдаче (Wave 16).
 *
 * Фильтровать архивные на клиенте НЕ нужно: `GET /warehouses` без `archived=true`
 * их не отдаёт, а проводка на архивный склад всё равно даёт `404 WAREHOUSE_NOT_FOUND`.
 * `limit: 100` — бэкенд капает лимит сотней, больше просить нельзя (422).
 */
export function useWarehousesLookup(enabled = true) {
  const params = { limit: 100 } as const;
  return useQuery<Paginated<Warehouse>>({
    queryKey: ['warehouses', 'lookup', params] as const,
    queryFn: () => warehousesApi.list(params),
    enabled,
    staleTime: 60_000,
  });
}

/* ─────────────────────────── Мутации ─────────────────────────── */

/** Инвалидация сверки ТП + списков (после load/handover/correct). */
function useInvalidateVanInventory() {
  const qc = useQueryClient();
  return (repId: string) => {
    void qc.invalidateQueries({ queryKey: vanInventoryKeys.detail(repId) });
    void qc.invalidateQueries({ queryKey: vanInventoryKeys.lists() });
  };
}

/**
 * Перечитать реестр «Товар у ТП» целиком — нужно там, где ошибка сообщает, что
 * состояние на экране устарело (например `404 USER_NOT_FOUND`: ТП удалили или
 * перевели, пока диалог был открыт).
 */
export function useRefreshVanInventory() {
  const qc = useQueryClient();
  return () => void qc.invalidateQueries({ queryKey: vanInventoryKeys.all });
}

/**
 * Инвалидация ВСЕГО складского домена — префикс совпадает с `warehousesKeys.all`
 * (литерал, а не импорт: `features/warehouses/queries` уже импортирует `vanInventoryKeys`
 * отсюда, обратный импорт замкнул бы цикл).
 *
 * Нужна с Wave 16: выдача и сдача — сцеплённые проводки, они двигают и складской реестр,
 * поэтому сверка склада и лента его движений после них устаревают.
 */
function useInvalidateWarehouses() {
  const qc = useQueryClient();
  return () => void qc.invalidateQueries({ queryKey: ['warehouses'] });
}

export function useVanLoad(repId: string) {
  const invalidate = useInvalidateVanInventory();
  const invalidateWarehouses = useInvalidateWarehouses();
  return useMutation<VanReconciliation, unknown, VanLoadDto>({
    mutationFn: (dto) => vanInventoryApi.load(repId, dto),
    onSuccess: () => {
      invalidate(repId);
      invalidateWarehouses();
    },
  });
}

export function useVanHandover(repId: string) {
  const invalidate = useInvalidateVanInventory();
  const invalidateWarehouses = useInvalidateWarehouses();
  return useMutation<VanReconciliation, unknown, VanHandoverDto>({
    mutationFn: (dto) => vanInventoryApi.handover(repId, dto),
    onSuccess: () => {
      invalidate(repId);
      invalidateWarehouses();
    },
  });
}

export function useVanCorrect(repId: string) {
  const invalidate = useInvalidateVanInventory();
  return useMutation<VanReconciliation, unknown, VanCorrectDto>({
    mutationFn: (dto) => vanInventoryApi.correct(repId, dto),
    onSuccess: () => invalidate(repId),
  });
}
