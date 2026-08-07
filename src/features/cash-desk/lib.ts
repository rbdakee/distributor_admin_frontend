import type { CashDeskMovement, CashDeskMovementType } from '@/api/cashDesk.api';

/**
 * Словари и хелперы раздела A30 «Касса компании».
 * Значения типов — snake_case enum бэкенда (см. `CashDeskMovementType`).
 */

/** Опции фильтра «тип движения» — ровно пять значений enum'а бэкенда. */
export const CASH_DESK_TYPE_OPTIONS: { value: CashDeskMovementType; label: string }[] = [
  { value: 'collection', label: 'Инкассация от ТП' },
  { value: 'income', label: 'Внесение' },
  { value: 'expense', label: 'Расход' },
  { value: 'refund_out', label: 'Возврат клиенту' },
  { value: 'correction', label: 'Корректировка' },
];

const TYPE_LABELS: Record<CashDeskMovementType, string> = {
  collection: 'Инкассация от ТП',
  income: 'Внесение',
  expense: 'Расход',
  refund_out: 'Возврат клиенту',
  correction: 'Корректировка',
};

/** Ru-подпись типа движения; неизвестное значение отдаём как есть (бэк мог добавить тип). */
export function cashDeskTypeLabel(type: string): string {
  return TYPE_LABELS[type as CashDeskMovementType] ?? type;
}

/** Движение системное (создаётся доменом, не человеком) — его нельзя завести руками. */
export function isSystemMovement(type: string): boolean {
  return type === 'collection' || type === 'refund_out';
}

/**
 * Подпись источника движения: у инкассации — сдатчик, у остальных — автор операции.
 * `null` fullName и отсутствующие ссылки сворачиваем в «—» (системные записи).
 */
export function movementSourceLabel(m: CashDeskMovement): string {
  if (m.type === 'collection') return m.salesRep?.fullName ?? '—';
  return m.actor?.fullName ?? '—';
}
