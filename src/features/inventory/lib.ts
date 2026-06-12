import type { Product } from '@/api/catalog.api';

/** Опция селекта товара: id + подпись (имя) + кратность для QtyInput. */
export interface ProductOption {
  id: string;
  label: string;
  /** Кратность упаковки строкой (для QtyInput multipleOf). */
  multipleOf: string;
  /** Единица измерения (для подсказок), напр. «шт». */
  unit?: string;
}

/** Преобразует список товаров каталога в опции селекта (с кратностью/ед. изм.). */
export function toProductOptions(products: Product[] | undefined): ProductOption[] {
  if (!products) return [];
  return products.map((p) => ({
    id: p.id,
    label: p.name,
    multipleOf: p.multiplicityUnits != null ? String(p.multiplicityUnits) : '1',
    unit: p.unit ?? undefined,
  }));
}

/** Колонки сверки van-остатка: ключ позиции + ru-подпись. Порядок = формула остатка. */
export const RECON_COLUMNS = [
  { key: 'loaded', label: 'Загружено' },
  { key: 'sold', label: 'Продано' },
  { key: 'delivered', label: 'Доставлено' },
  { key: 'returned', label: 'Возвращено' },
  { key: 'handedOver', label: 'Сдано' },
  { key: 'expected', label: 'Ожидается' },
  { key: 'actual', label: 'Факт' },
  { key: 'mismatch', label: 'Расхождение' },
  { key: 'toReturn', label: 'К возврату' },
] as const;

/** Строка количества «положительна» (строго больше нуля) — для подсветки. */
export function isPositiveQty(qtyMinor: string): boolean {
  const compact = (qtyMinor ?? '').trim().replace(/\s/g, '');
  if (!compact || !/^-?\d+$/.test(compact)) return false;
  try {
    return BigInt(compact) > 0n;
  } catch {
    return false;
  }
}

/** Строка количества «ненулевая» (≠ 0, любой знак) — для подсветки расхождений. */
export function isNonZeroQty(qtyMinor: string): boolean {
  const compact = (qtyMinor ?? '').trim().replace(/\s/g, '');
  if (!compact || !/^-?\d+$/.test(compact)) return false;
  try {
    return BigInt(compact) !== 0n;
  } catch {
    return false;
  }
}
