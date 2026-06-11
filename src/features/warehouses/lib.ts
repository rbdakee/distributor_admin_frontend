import type { WarehouseMovement } from '@/api/types';
import type { Warehouse } from '@/api/warehouses.api';
import type { Product } from '@/api/catalog.api';

/** Ru-подписи типов движения склада (common §7.13). Локально — это не статус-enum для бейджа. */
export const WAREHOUSE_MOVEMENT_LABELS: Record<WarehouseMovement, string> = {
  issue_to_rep: 'Выдача ТП',
  shipment: 'Отгрузка',
  receipt: 'Приёмка',
  correction: 'Корректировка',
};

/** Читаемая подпись типа движения (фолбэк — сам код). */
export function movementLabel(type: string): string {
  return WAREHOUSE_MOVEMENT_LABELS[type as WarehouseMovement] ?? type;
}

/** Есть ли у склада валидные координаты. */
export function hasCoords(w: Pick<Warehouse, 'lat' | 'lng'>): boolean {
  return Number.isFinite(w.lat as number) && Number.isFinite(w.lng as number);
}

/** Опция селекта товара (id + ярлык + кратность + единица). */
export interface ProductOption {
  id: string;
  label: string;
  /** Кратность упаковки строкой (для QtyInput multipleOf). */
  multipleOf: string;
  unit?: string;
}

/** Преобразует товары в опции селекта строки выдачи/приёмки/корректировки. */
export function toProductOptions(products: Product[] | undefined): ProductOption[] {
  if (!products) return [];
  return products.map((p) => ({
    id: p.id,
    label: p.sku ? `${p.name} · ${p.sku}` : p.name,
    multipleOf: String(p.multiplicityUnits ?? 1),
    unit: p.unit ?? undefined,
  }));
}

/** Карта `productId → единица измерения` (для форматирования количеств в журнале/сверке). */
export function buildUnitMap(products: Product[] | undefined): Record<string, string> {
  const map: Record<string, string> = {};
  if (!products) return map;
  for (const p of products) if (p.unit) map[p.id] = p.unit;
  return map;
}

/** Карта `productId → имя` (TODO(P2): replace with backend-embedded name when P2 lands). */
export function buildProductNameMap(products: Product[] | undefined): Record<string, string> {
  const map: Record<string, string> = {};
  if (!products) return map;
  for (const p of products) map[p.id] = p.name;
  return map;
}
