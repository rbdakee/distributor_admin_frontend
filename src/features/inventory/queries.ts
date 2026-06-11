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
import { usersApi, ROLE_IDS, type User } from '@/api/users.api';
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

/* ─────────────────────── Справочники для резолва/селектов ─────────────────────── */

/** Лёгкий список ТП (sales_rep) — резолв имени по id (TODO(P2): backend-embedded). */
export function useSalesRepsLookup(enabled = true) {
  const params: ListParams = { roleId: ROLE_IDS.sales_rep, limit: 200 };
  return useQuery<Paginated<User>>({
    queryKey: ['users', 'list', params] as const,
    queryFn: () => usersApi.list(params),
    enabled,
    staleTime: 60_000,
  });
}

/** Лёгкий список товаров каталога — для селектов в диалогах загрузки/сдачи/корректировки. */
export function useProductsLookup(enabled = true) {
  return useQuery<Paginated<Product>>({
    queryKey: ['products', 'lookup', { limit: 200 }] as const,
    queryFn: () => catalogApi.listProducts({ limit: 200 }),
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

export function useVanLoad(repId: string) {
  const invalidate = useInvalidateVanInventory();
  return useMutation<VanReconciliation, unknown, VanLoadDto>({
    mutationFn: (dto) => vanInventoryApi.load(repId, dto),
    onSuccess: () => invalidate(repId),
  });
}

export function useVanHandover(repId: string) {
  const invalidate = useInvalidateVanInventory();
  return useMutation<VanReconciliation, unknown, VanHandoverDto>({
    mutationFn: (dto) => vanInventoryApi.handover(repId, dto),
    onSuccess: () => invalidate(repId),
  });
}

export function useVanCorrect(repId: string) {
  const invalidate = useInvalidateVanInventory();
  return useMutation<VanReconciliation, unknown, VanCorrectDto>({
    mutationFn: (dto) => vanInventoryApi.correct(repId, dto),
    onSuccess: () => invalidate(repId),
  });
}
