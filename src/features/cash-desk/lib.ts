import type {
  CashDeskKind,
  CashDeskKindReconciliation,
  CashDeskMovement,
  CashDeskMovementType,
  CashDeskReconciliation,
} from '@/api/cashDesk.api';

/**
 * Словари и хелперы раздела A30 «Касса компании».
 * Значения типов — snake_case enum бэкенда (см. `CashDeskMovementType`).
 */

/** Опции фильтра «тип движения» — ровно шесть значений enum'а бэкенда. */
export const CASH_DESK_TYPE_OPTIONS: { value: CashDeskMovementType; label: string }[] = [
  { value: 'collection', label: 'Инкассация от ТП' },
  { value: 'payment_in', label: 'Безналичная оплата' },
  { value: 'income', label: 'Внесение' },
  { value: 'expense', label: 'Расход' },
  { value: 'refund_out', label: 'Возврат клиенту' },
  { value: 'correction', label: 'Корректировка' },
];

const TYPE_LABELS: Record<CashDeskMovementType, string> = {
  collection: 'Инкассация от ТП',
  payment_in: 'Безналичная оплата',
  income: 'Внесение',
  expense: 'Расход',
  refund_out: 'Возврат клиенту',
  correction: 'Корректировка',
};

/** Ru-подпись типа движения; неизвестное значение отдаём как есть (бэк мог добавить тип). */
export function cashDeskTypeLabel(type: string): string {
  return TYPE_LABELS[type as CashDeskMovementType] ?? type;
}

/* ─────────────────────────── Вид денег (карман, Wave 19) ─────────────────────────── */

/** Опции выбора кармана — и в фильтре ленты, и в формах операций. */
export const CASH_KIND_OPTIONS: { value: CashDeskKind; label: string }[] = [
  { value: 'cash', label: 'Наличные' },
  { value: 'noncash', label: 'Безнал' },
];

const KIND_LABELS: Record<CashDeskKind, string> = {
  cash: 'Наличные',
  noncash: 'Безнал',
};

/** Ru-подпись кармана; неизвестное значение отдаём как есть. */
export function cashKindLabel(kind: string): string {
  return KIND_LABELS[kind as CashDeskKind] ?? kind;
}

/** Пустая сверка кармана — фолбэк, пока Wave 19 не раскатан (`byKind` ещё не приходит). */
const EMPTY_KIND_RECON: CashDeskKindReconciliation = {
  balanceMinor: '0',
  byType: { collection: '0', income: '0', expense: '0', refundOut: '0', paymentIn: '0' },
  expected: '0',
  actual: '0',
  mismatch: '0',
};

/**
 * Сверка одного кармана из ответа.
 *
 * До промоута Wave 19 `byKind` в ответе нет: наличные берём с верхнего уровня
 * (он тождественно равен `byKind.cash`), безнал показываем нулями — экран не ломается
 * и не врёт, просто безналичного карман ещё не существует.
 */
export function kindRecon(
  recon: CashDeskReconciliation | undefined,
  kind: CashDeskKind,
): CashDeskKindReconciliation {
  if (!recon) return EMPTY_KIND_RECON;
  const fromKind = recon.byKind?.[kind];
  if (fromKind) return fromKind;
  return kind === 'cash' ? recon : EMPTY_KIND_RECON;
}

/** Баланс кармана строкой — то, что показываем в формах и в шапке блока. */
export function kindBalanceMinor(
  recon: CashDeskReconciliation | undefined,
  kind: CashDeskKind,
): string {
  return kindRecon(recon, kind).balanceMinor ?? '0';
}

/** Движение системное (создаётся доменом, не человеком) — его нельзя завести руками. */
export function isSystemMovement(type: string): boolean {
  return type === 'collection' || type === 'refund_out' || type === 'payment_in';
}

/**
 * Подпись источника движения: у инкассации — сдатчик, у остальных — автор операции.
 * `null` fullName и отсутствующие ссылки сворачиваем в «—» (системные записи).
 */
export function movementSourceLabel(m: CashDeskMovement): string {
  if (m.type === 'collection') return m.salesRep?.fullName ?? '—';
  return m.actor?.fullName ?? '—';
}
