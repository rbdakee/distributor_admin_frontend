/**
 * Арифметика количеств товара (план §10.3): количества хранятся СТРОКОЙ в минимальных
 * целых единицах (`qtyMinor`). Никакого float — вся арифметика на BigInt и строках.
 *
 * В отличие от денег (`money.ts`), количество — это целое число базовых единиц без
 * «копеек»; форматирование — только группировка разрядов. Дополнительно — хелперы
 * кратности (`multiple`): товар продаётся/выдаётся кратно упаковке.
 *
 * Функции чистые и экспортируемые.
 */

/** Неразрывный пробел — разделитель разрядов (ru-локаль). */
const NBSP = ' ';

/** Опции форматирования количества. */
export interface FormatQtyOptions {
  /** Единица измерения (суффикс), напр. `'шт'`. По умолчанию — без суффикса. */
  unit?: string;
  /** Группировать разряды по 3 неразрывным пробелом. По умолчанию `true`. */
  grouping?: boolean;
}

/**
 * Нормализует строку количества в BigInt-целое.
 * Пустое/невалидное значение → 0n. Допускается знак и пробелы-разделители.
 */
function normalizeQty(qtyMinor: string): bigint {
  const compact = (qtyMinor ?? '').trim().replace(/\s/g, '');
  if (!compact) return 0n;
  if (!/^-?\d+$/.test(compact)) return 0n;
  try {
    return BigInt(compact);
  } catch {
    return 0n;
  }
}

/** Группирует целое (строкой) по 3 разряда неразрывным пробелом. Знак сохраняется. */
function groupThousands(intDigits: string): string {
  const negative = intDigits.startsWith('-');
  const digits = negative ? intDigits.slice(1) : intDigits;
  const grouped = digits.replace(/\B(?=(\d{3})+(?!\d))/g, NBSP);
  return negative ? `-${grouped}` : grouped;
}

/**
 * Количество (`qtyMinor`, строка целого) → отображение с группировкой разрядов
 * и опциональной единицей измерения.
 *
 * @example formatQty('1240') === '1 240'
 * @example formatQty('24', { unit: 'шт' }) === '24 шт'
 */
export function formatQty(qtyMinor: string, opts: FormatQtyOptions = {}): string {
  const { unit, grouping = true } = opts;
  const value = normalizeQty(qtyMinor);
  const body = grouping ? groupThousands(value.toString()) : value.toString();
  return unit ? `${body}${NBSP}${unit}` : body;
}

/**
 * Ввод количества (целое число, возможны пробелы-разделители) → нормализованная
 * строка целого. Невалидный/пустой ввод → '0'. Дробные части отбрасываются как
 * недопустимые (количество — целое в минимальных единицах).
 *
 * @example parseQty('1 240') === '1240'
 * @example parseQty('abc') === '0'
 */
export function parseQty(input: string): string {
  const compact = (input ?? '').trim().replace(/\s/g, '');
  if (!compact) return '0';
  const negative = compact.startsWith('-');
  const unsigned = negative ? compact.slice(1) : compact;
  if (!/^\d+$/.test(unsigned)) return '0';
  const value = BigInt(unsigned);
  const result = negative && value !== 0n ? -value : value;
  return result.toString();
}

/**
 * Проверяет, что строка — корректный ввод количества (целое, возможны пробелы).
 * Для zod-валидации формы.
 */
export function isValidQtyInput(input: string): boolean {
  const compact = (input ?? '').trim().replace(/\s/g, '');
  if (!compact) return false;
  return /^-?\d+$/.test(compact);
}

/**
 * Проверяет, кратно ли количество заданной упаковке (`multiple`).
 * `multiple <= 0` → считаем «кратность не задана» и возвращаем `true`.
 *
 * @example isMultipleOf('24', '6') === true
 * @example isMultipleOf('25', '6') === false
 */
export function isMultipleOf(qtyMinor: string, multiple: string): boolean {
  const m = normalizeQty(multiple);
  if (m <= 0n) return true;
  const q = normalizeQty(qtyMinor);
  return q % m === 0n;
}

/**
 * Округляет количество ВНИЗ до ближайшего кратного `multiple` (строка целого).
 * `multiple <= 0` → возвращает исходное нормализованное значение без изменений.
 * Работает для неотрицательных количеств (типичный кейс остатков/выдачи).
 *
 * @example floorToMultiple('25', '6') === '24'
 * @example floorToMultiple('5', '6') === '0'
 */
export function floorToMultiple(qtyMinor: string, multiple: string): string {
  const m = normalizeQty(multiple);
  const q = normalizeQty(qtyMinor);
  if (m <= 0n) return q.toString();
  const remainder = q % m;
  return (q - remainder).toString();
}
