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

import type { VanCounter, VanReconItem } from '@/api/vanInventory.api';

/** Колонка сверки: ключ позиции + ru-подпись. */
export interface ReconColumn {
  key: keyof VanReconItem & string;
  label: string;
}

/**
 * Колонки счётчика «остаток в машине». Порядок = формула:
 * загружено − продано − доставлено − сдано = ожидается.
 * ⚠ «Возвращено» здесь БОЛЬШЕ НЕТ — с Wave 14 возврат от клиента остаток не увеличивает.
 */
export const ON_HAND_COLUMNS: ReconColumn[] = [
  { key: 'loaded', label: 'Загружено' },
  { key: 'sold', label: 'Продано' },
  { key: 'delivered', label: 'Доставлено' },
  { key: 'handedOver', label: 'Сдано' },
  { key: 'expected', label: 'Ожидается' },
  { key: 'actual', label: 'Факт' },
  { key: 'mismatch', label: 'Расхождение' },
];

/**
 * Колонки счётчика «к возврату на склад». Формула:
 * возвращено − сдано возвратного = ожидается.
 */
export const TO_RETURN_COLUMNS: ReconColumn[] = [
  { key: 'returned', label: 'Возвращено' },
  { key: 'handedOverReturn', label: 'Сдано возвратного' },
  { key: 'expectedToReturn', label: 'Ожидается' },
  { key: 'toReturn', label: 'Факт' },
  { key: 'mismatchToReturn', label: 'Расхождение' },
];

/** Ключи расхождений — единственные, что подсвечиваются тревожно. */
export const MISMATCH_KEYS = ['mismatch', 'mismatchToReturn'] as const;

/** Подписи счётчиков для форм сдачи и корректировки. */
export const COUNTER_OPTIONS: { value: VanCounter; label: string; hint: string }[] = [
  { value: 'onHand', label: 'Остаток в машине', hint: 'обычный товар к продаже' },
  { value: 'toReturn', label: 'К возврату на склад', hint: 'брак, просрочка, пересорт' },
];

/** Ru-подпись счётчика (для сообщений об ошибках и подтверждений). */
export function counterLabel(counter: VanCounter): string {
  return counter === 'toReturn' ? 'к возврату на склад' : 'остаток в машине';
}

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
