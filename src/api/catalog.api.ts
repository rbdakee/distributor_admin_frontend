import { http } from './http';
import {
  PRODUCTS,
  productById,
  COUNTERPARTIES,
  counterpartyById,
} from './endpoints';
import type { ListParams, Paginated } from './types';

/**
 * API-слой раздела «Справочники» (A26): товары + контрагенты.
 *
 * Контракт — openapi-admin.json (схемы Product/Counterparty + Create/Update DTO) и
 * endpoints_admin.md §9. Доменные типы держим ТОЛЕРАНТНЫМИ (`[k: string]: unknown`),
 * чтобы дополнительные серверные поля не ломали типизацию.
 */

/* ─────────────────────────── Доменные типы ─────────────────────────── */

/**
 * Товар каталога. Цена — строка minor-единиц (тиыны) ЗА ЕДИНИЦУ ПРОДАЖИ (`unit`).
 * `unit`/`sku` опциональны (nullable у бэкенда).
 *
 * ⚠ Кратности (`multiplicityUnits`) больше НЕТ (Wave 14, ADR D56): колонка удалена
 * миграцией, учёт всегда работал в целых единицах продажи 1:1. Товар «блок колы» —
 * это отдельная позиция со своей ценой; дробных количеств не бывает.
 * Присланное по старой памяти поле бэкенд молча отбрасывает (whitelist).
 */
export interface Product {
  id: string;
  companyId?: string;
  name: string;
  /** Цена в тиынах (minor units), строкой. */
  priceMinor: string;
  /** Единица измерения (напр. «шт»). */
  unit?: string | null;
  /** Артикул. */
  sku?: string | null;
  /** Архивирован (soft-delete). */
  archived: boolean;
  createdAt?: string;
  updatedAt?: string;
  [k: string]: unknown;
}

/** Тело создания товара (`POST /products`). Обязательны name + priceMinor. */
export interface CreateProductDto {
  name: string;
  /** Цена в тиынах (minor units), строкой. */
  priceMinor: string;
  unit?: string;
  sku?: string;
  [k: string]: unknown;
}

/**
 * Тело правки/архивации товара (`PATCH /products/:id`).
 * `archived: true` → архивировать (soft-delete); `false` → восстановить.
 */
export interface UpdateProductDto {
  name?: string;
  priceMinor?: string;
  unit?: string;
  sku?: string;
  archived?: boolean;
  [k: string]: unknown;
}

/** Контрагент. Все поля кроме имени опциональны (nullable у бэкенда). */
export interface Counterparty {
  id: string;
  companyId?: string;
  name: string;
  /** БИН/ИИН. */
  bin?: string | null;
  phone?: string | null;
  address?: string | null;
  note?: string | null;
  archived: boolean;
  createdAt?: string;
  updatedAt?: string;
  [k: string]: unknown;
}

/** Тело создания контрагента (`POST /counterparties`). Обязательно name. */
export interface CreateCounterpartyDto {
  name: string;
  bin?: string;
  phone?: string;
  address?: string;
  note?: string;
  [k: string]: unknown;
}

/**
 * Тело правки/архивации контрагента (`PATCH /counterparties/:id`).
 * `archived: true` → архивировать (soft-delete); `false` → восстановить.
 */
export interface UpdateCounterpartyDto {
  name?: string;
  bin?: string;
  phone?: string;
  address?: string;
  note?: string;
  archived?: boolean;
  [k: string]: unknown;
}

/** Параметры списков каталога: пагинация + фильтр архива. */
export interface CatalogListParams extends ListParams {
  /** true → показать архивные записи (дефолт сервера — активные). */
  archived?: boolean;
}

/* ─────────────────────────── Методы API ─────────────────────────── */

export const catalogApi = {
  /* ─── Товары ─── */
  listProducts: (params?: CatalogListParams) =>
    http.get<Paginated<Product>>(PRODUCTS, { params }).then((r) => r.data),
  getProduct: (id: string) => http.get<Product>(productById(id)).then((r) => r.data),
  createProduct: (dto: CreateProductDto) =>
    http.post<Product>(PRODUCTS, dto).then((r) => r.data),
  updateProduct: (id: string, dto: UpdateProductDto) =>
    http.patch<Product>(productById(id), dto).then((r) => r.data),

  /* ─── Контрагенты ─── */
  listCounterparties: (params?: CatalogListParams) =>
    http.get<Paginated<Counterparty>>(COUNTERPARTIES, { params }).then((r) => r.data),
  getCounterparty: (id: string) =>
    http.get<Counterparty>(counterpartyById(id)).then((r) => r.data),
  createCounterparty: (dto: CreateCounterpartyDto) =>
    http.post<Counterparty>(COUNTERPARTIES, dto).then((r) => r.data),
  updateCounterparty: (id: string, dto: UpdateCounterpartyDto) =>
    http.patch<Counterparty>(counterpartyById(id), dto).then((r) => r.data),
};
