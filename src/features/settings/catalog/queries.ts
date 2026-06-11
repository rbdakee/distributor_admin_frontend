import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { catalogApi } from '@/api/catalog.api';
import type {
  CatalogListParams,
  CreateCounterpartyDto,
  CreateProductDto,
  UpdateCounterpartyDto,
  UpdateProductDto,
} from '@/api/catalog.api';

/* ─────────────────────────── Query-ключи ─────────────────────────── */

/** Корни инвалидации списков (любые параметры) — единый префикс на сущность. */
export const catalogKeys = {
  products: ['catalog', 'products'] as const,
  productList: (params: CatalogListParams) => ['catalog', 'products', 'list', params] as const,
  counterparties: ['catalog', 'counterparties'] as const,
  counterpartyList: (params: CatalogListParams) =>
    ['catalog', 'counterparties', 'list', params] as const,
};

/* ─────────────────────────── Товары ─────────────────────────── */

/** Список товаров (пагинация + фильтр архива). Параметры в ключе для кэша. */
export function useProducts(params: CatalogListParams) {
  return useQuery({
    queryKey: catalogKeys.productList(params),
    queryFn: () => catalogApi.listProducts(params),
  });
}

/** Создание товара. Инвалидирует все списки товаров. */
export function useCreateProduct() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (dto: CreateProductDto) => catalogApi.createProduct(dto),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: catalogKeys.products });
    },
  });
}

/** Правка/архивация/восстановление товара. Инвалидирует все списки товаров. */
export function useUpdateProduct() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, dto }: { id: string; dto: UpdateProductDto }) =>
      catalogApi.updateProduct(id, dto),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: catalogKeys.products });
    },
  });
}

/* ─────────────────────────── Контрагенты ─────────────────────────── */

/** Список контрагентов (пагинация + фильтр архива). */
export function useCounterparties(params: CatalogListParams) {
  return useQuery({
    queryKey: catalogKeys.counterpartyList(params),
    queryFn: () => catalogApi.listCounterparties(params),
  });
}

/** Создание контрагента. Инвалидирует все списки контрагентов. */
export function useCreateCounterparty() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (dto: CreateCounterpartyDto) => catalogApi.createCounterparty(dto),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: catalogKeys.counterparties });
    },
  });
}

/** Правка/архивация/восстановление контрагента. Инвалидирует все списки. */
export function useUpdateCounterparty() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, dto }: { id: string; dto: UpdateCounterpartyDto }) =>
      catalogApi.updateCounterparty(id, dto),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: catalogKeys.counterparties });
    },
  });
}
