import { formatMinorToTenge } from '@/lib/money';

/* Хелперы раздела «Контроль» (A24/A25): ru-метки действий/сущностей аудита и
 * компактное представление diff before/after. */

/**
 * ru-метки доменных действий тенантного аудита (`GET /admin/audit`, BP 16).
 * Коды сверены 1:1 с реальными `action`-строками, которые бэкенд пишет в `audit_log`
 * (контракт-аудит B7, 2026-06-20). НЕ включаем платформенные действия суперадмина
 * (`company.*`, `admin.*`, `training.*`) — они уходят в отдельный `platform_audit_log`
 * и в ленту `/admin/audit` не попадают. Неизвестное действие показываем как есть.
 */
const ACTION_LABELS: Record<string, string> = {
  // Точки (trade-points.service.ts).
  'point.block': 'Блокировка продаж',
  'point.unblock': 'Снятие блокировки',
  'point.auto_block': 'Авто-блокировка по лимиту',
  'point.auto_unblock': 'Авто-снятие блокировки',
  'point.limit.change': 'Изменение лимита',
  /**
   * Wave 26 (D85): снятие чек-листа с точки (`"checkup": null`). Пишется только когда
   * снятие РЕАЛЬНО состоялось — патч по точке без чек-листа журнал не засоряет.
   * `reason` у этого действия нет: у PATCH реквизитов поля основания не предусмотрено.
   */
  'point.checkup.unassign': 'Снятие чек-листа с точки',
  /**
   * Wave 27 (D91): отказ по заявке, заведённой с поля. Необратим, и в той же транзакции
   * каскадом отклоняет открытые заказы точки — они лягут отдельными `order.reject`
   * с системным основанием. ⚠ Взаимный порядок этих записей в ленте НЕ определён:
   * у всех записей одной транзакции `createdAt` одинаков.
   *
   * Это единственное формальное отличие отклонённой заявки от архивированной точки —
   * обычная архивация (`POST /points/:id/archive`) аудита не пишет вовсе.
   */
  'point.field_request_rejected': 'Отказ по заявке с поля',
  // Корректировки реестров (ledger: `<registry>.correct`).
  'receivable.correct': 'Корректировка долга',
  'warehouse.correct': 'Корректировка остатков склада',
  'van_inventory.correct': 'Корректировка товара ТП',
  'cash.correct': 'Корректировка наличных',
  // Денежные возвраты (cash-refund-requests.service.ts).
  'cash_refund.take': 'Денежный возврат взят в работу',
  'cash_refund.fulfill': 'Денежный возврат выполнен',
  'cash_refund.reject': 'Денежный возврат отклонён',
  // Заказы (orders.service.ts).
  'order.reject': 'Отклонение заказа',
  // Пользователи (admin-users.service.ts).
  'user.create': 'Создание пользователя',
  'user.activate': 'Активация пользователя',
  'user.deactivate': 'Деактивация пользователя',
  'user.reset_password': 'Сброс пароля пользователя',
  // Визиты (visit-admin.service.ts).
  'visit.flag_suspicious': 'Пометка визита подозрительным',
  'visit.unflag_suspicious': 'Снятие пометки визита',
  /**
   * Wave 23 (D77). ⚠ Единственное действие журнала, чей АКТОР — ТП, а не офисный
   * сотрудник, и чей `reason` — фиксированный системный текст (у ТП причину не спрашивают).
   * Ровно одна запись на визит, сколько бы документов он ни продавил.
   */
  'visit.checkup_bypassed': 'Приём документов визита без чек-листа',
  // Синхронизация (sync-error-close.service.ts).
  'sync_error.close': 'Закрытие ошибки синхронизации',
  /**
   * Wave 24 (D79): строку закрыл не человек, а успешная досылка того же объекта.
   * Актор — ТП, чья отправка её закрыла (системного пользователя в модели нет).
   */
  'sync_error.auto_close': 'Авто-закрытие ошибки синхронизации',
};

/** ru-метка действия аудита. */
export function auditActionLabel(action: string): string {
  return ACTION_LABELS[action] ?? action;
}

/* ─────────────────────── Подсказки монитора синхронизации ─────────────────────── */

/**
 * Точный текст сообщения, которым бэкенд отбивает действие, недоступное подроли
 * (Wave 26, D87: `422 ROLE_ACTION_FORBIDDEN` — преселлеру доступны 7 типов batch из 16).
 *
 * ⚠ Сверяем именно СООБЩЕНИЕ, а не код: `GET /admin/sync/errors` машиночитаемый `code`
 * НЕ отдаёт вовсе — в `SyncErrorDto` есть только `entityType`/`message`/`syncStatus`
 * (проверено по исходникам бэкенда). Письмо W26 §8 обещает код в мониторе, но контракт
 * его не несёт; у бэкенда запрошено поле `code` — до тех пор опора на текст.
 */
const ROLE_ACTION_FORBIDDEN_MESSAGE = 'Действие недоступно вашей роли';

/**
 * Подсказка «что делать с этой ошибкой» — там, где ответ не «пересдать с телефона».
 *
 * `ROLE_ACTION_FORBIDDEN` снимается ДЕЙСТВИЕМ АДМИНА (сменить подроль или переключить
 * режим компании), а не повторной отправкой: ключ идемпотентности при таком отказе не
 * сжигается, и после правки то же устройство дошлёт ту же пачку. Массовое появление
 * этого сообщения — почти наверняка неверно назначенная подроль, а не сбой синхронизации.
 */
export function syncErrorHint(message: string | null | undefined): string | null {
  if (message?.trim() === ROLE_ACTION_FORBIDDEN_MESSAGE) {
    return 'У сотрудника подроль «Преселлер» — это действие ему недоступно. Проверьте подроль в карточке сотрудника; после правки пачка дойдёт сама, пересылать с телефона не нужно.';
  }
  return null;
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
  sync_error: 'Ошибка синхронизации',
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
