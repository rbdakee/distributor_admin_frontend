import { formatMinorToTenge } from '@/lib/money';

/* Хелперы раздела «Контроль» (A24/A25): ru-метки действий/сущностей аудита и
 * компактное представление diff before/after. */

/** ru-метки доменных действий аудита (BP 16). Неизвестное действие показываем как есть. */
const ACTION_LABELS: Record<string, string> = {
  'receivable.correct': 'Корректировка долга',
  'point.block': 'Блокировка продаж',
  'point.unblock': 'Снятие блокировки',
  'point.auto_block': 'Авто-блокировка по лимиту',
  'point.limit': 'Изменение лимита',
  'warehouse.correct': 'Корректировка остатков склада',
  'van_inventory.correct': 'Корректировка товара ТП',
  'cash.correct': 'Корректировка наличных',
  'cash.deposit': 'Инкассация',
  'cash_refund.fulfill': 'Денежный возврат выполнен',
  'cash_refund.reject': 'Денежный возврат отклонён',
  'order.ship': 'Отгрузка заказа',
  'order.reject': 'Отклонение заказа',
  'document.correct': 'Корректировка документа',
  'visit.flag': 'Пометка визита подозрительным',
  'visit.unflag': 'Снятие пометки визита',
  'user.role_change': 'Смена роли пользователя',
  'sync.error': 'Ошибка синхронизации',
};

/** ru-метка действия аудита. */
export function auditActionLabel(action: string): string {
  return ACTION_LABELS[action] ?? action;
}

/** ru-метки типов сущностей аудита. */
const ENTITY_LABELS: Record<string, string> = {
  point: 'Точка',
  warehouse: 'Склад',
  document: 'Документ',
  order: 'Заказ',
  receivable: 'Дебиторка',
  van_inventory: 'Товар у ТП',
  cash: 'Наличные',
  cash_refund_request: 'Денежный возврат',
  visit: 'Визит',
  shift: 'Смена',
  user: 'Пользователь',
};

/** ru-метка типа сущности. */
export function entityTypeLabel(type: string): string {
  return ENTITY_LABELS[type] ?? type;
}

/** Действия для фильтра журнала аудита (значение → ru-метка). */
export const AUDIT_ACTION_OPTIONS: ReadonlyArray<{ value: string; label: string }> = Object.entries(
  ACTION_LABELS,
).map(([value, label]) => ({ value, label }));

/** Типы сущностей для фильтра журнала аудита. */
export const ENTITY_TYPE_OPTIONS: ReadonlyArray<{ value: string; label: string }> = Object.entries(
  ENTITY_LABELS,
).map(([value, label]) => ({ value, label }));

/** Одна строка diff before/after. */
export interface DiffRow {
  key: string;
  before?: unknown;
  after?: unknown;
}

/** Сводит before/after в список ключей с парой значений (для компактного diff). */
export function diffEntries(
  before?: Record<string, unknown> | null,
  after?: Record<string, unknown> | null,
): DiffRow[] {
  const keys = new Set<string>([...Object.keys(before ?? {}), ...Object.keys(after ?? {})]);
  return [...keys].map((key) => ({ key, before: before?.[key], after: after?.[key] }));
}

/** Человекочитаемое значение поля before/after: *Minor → ₸, bool → да/нет, иначе строка. */
export function formatAuditValue(key: string, value: unknown): string {
  if (value == null) return '—';
  if (key.endsWith('Minor') && (typeof value === 'string' || typeof value === 'number')) {
    return formatMinorToTenge(String(value));
  }
  if (typeof value === 'boolean') return value ? 'да' : 'нет';
  return String(value);
}
