/**
 * Предикаты minor-сумм раздела «Наличные у ТП» (A23).
 *
 * Каноническое место — `lib/money.ts` (там же вся minor-арифметика на BigInt);
 * здесь оставлен ре-экспорт, чтобы импорты раздела не переписывать.
 */
export { isPositiveMinor, isNonZeroMinor } from '@/lib/money';
