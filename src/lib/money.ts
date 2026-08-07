/**
 * Денежная арифметика (план §10.3): суммы хранятся СТРОКОЙ в minor-единицах (тиынах).
 * 1 ₸ = 100 тиын. Никакого float — вся арифметика на BigInt и строках.
 *
 * Функции чистые и экспортируемые.
 */

/** Неразрывный пробел — разделитель разрядов (ru-локаль). */
const NBSP = ' ';

/**
 * Нормализует строку minor-единиц в корректную строку BigInt-десятичного целого.
 * Обрабатывает пустую строку, пробелы, ведущие нули и знак. Невалидное → '0'.
 */
function normalizeMinor(minor: string): bigint {
  const trimmed = (minor ?? '').trim();
  if (!trimmed) return 0n;
  // Допускаем только знак + цифры (после удаления пробелов-разделителей).
  const compact = trimmed.replace(/\s/g, '');
  if (!/^-?\d+$/.test(compact)) return 0n;
  try {
    return BigInt(compact);
  } catch {
    return 0n;
  }
}

/** Группирует целую часть по 3 разряда неразрывным пробелом. Знак сохраняется. */
function groupThousands(intDigits: string): string {
  const negative = intDigits.startsWith('-');
  const digits = negative ? intDigits.slice(1) : intDigits;
  // Вставляем разделитель справа налево.
  const grouped = digits.replace(/\B(?=(\d{3})+(?!\d))/g, NBSP);
  return negative ? `-${grouped}` : grouped;
}

/**
 * Тиыны → отображение в ₸ (ru-локаль, разделитель разрядов — неразрывный пробел,
 * дробный разделитель — запятая, символ ₸). Копейки показываются только если ненулевые.
 *
 * @example formatMinorToTenge('50000000') === '500 000 ₸'
 * @example formatMinorToTenge('50000050') === '500 000,50 ₸'
 */
export function formatMinorToTenge(minor: string): string {
  const value = normalizeMinor(minor);
  const negative = value < 0n;
  const abs = negative ? -value : value;

  const tenge = abs / 100n; // целая часть (₸)
  const tiyn = abs % 100n; // дробная часть (тиыны)

  let body = groupThousands(tenge.toString());
  if (tiyn > 0n) {
    // Две цифры после запятой, с ведущим нулём при необходимости.
    const frac = tiyn.toString().padStart(2, '0');
    body = `${body},${frac}`;
  }

  const signed = negative ? `-${body}` : body;
  return `${signed}${NBSP}₸`;
}

/**
 * Ввод в ₸ (целое или 1–2 знака после запятой/точки, пробелы как разделители разрядов)
 * → minor-строка (тиыны). Реализация без float: умножение на 100 на целых через BigInt.
 *
 * Невалидный/пустой ввод → '0'. Финальная валидация значения — отдельно (zod).
 *
 * @example parseTengeToMinor('500000') === '50000000'
 * @example parseTengeToMinor('500 000,50') === '50000050'
 * @example parseTengeToMinor('500 000.5') === '50000050'
 */
export function parseTengeToMinor(tenge: string): string {
  const raw = (tenge ?? '').trim();
  if (!raw) return '0';

  // Убираем пробелы-разделители разрядов (обычные и неразрывные).
  const compact = raw.replace(/\s/g, '');

  const negative = compact.startsWith('-');
  const unsigned = negative ? compact.slice(1) : compact;

  // Разрешаем целое или дробное с одним разделителем (запятая или точка), 0–2 знака.
  const match = /^(\d+)(?:[.,](\d{1,2}))?$/.exec(unsigned);
  if (!match) return '0';

  const intPart = match[1];
  const fracPart = (match[2] ?? '').padEnd(2, '0'); // '' → '00', '5' → '50'

  // minor = intPart * 100 + frac, на BigInt (без float).
  const minor = BigInt(intPart) * 100n + BigInt(fracPart);
  const result = negative && minor !== 0n ? -minor : minor;
  return result.toString();
}

/**
 * Minor-строка → BigInt для сравнений (остаток vs сумма операции).
 * Пустая/битая строка даёт `0n` — прямой `BigInt(x)` на таком вводе бросает.
 */
export function parseMinor(minor: string): bigint {
  return normalizeMinor(minor);
}

/** Сумма строго больше нуля (для «требует внимания» и валидации модуля суммы). */
export function isPositiveMinor(minor: string): boolean {
  const compact = (minor ?? '').trim().replace(/\s/g, '');
  if (!/^-?\d+$/.test(compact)) return false;
  return normalizeMinor(compact) > 0n;
}

/** Сумма ≠ 0 (любой знак) — признак расхождения сверки. */
export function isNonZeroMinor(minor: string): boolean {
  const compact = (minor ?? '').trim().replace(/\s/g, '');
  if (!/^-?\d+$/.test(compact)) return false;
  return normalizeMinor(compact) !== 0n;
}

/**
 * Проверяет, что строка — корректный ввод суммы в ₸ (для zod-валидации формы).
 * Допускает целое или 1–2 знака после запятой/точки и пробелы-разделители разрядов.
 */
export function isValidTengeInput(tenge: string): boolean {
  const compact = (tenge ?? '').trim().replace(/\s/g, '');
  if (!compact) return false;
  return /^\d+(?:[.,]\d{1,2})?$/.test(compact);
}
