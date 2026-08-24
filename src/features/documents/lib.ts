import type { DocType } from '@/api/types';
import type { CashRefundMethod } from '@/api/cashRefunds.api';

/* Хелперы раздела «Документы» (A13–A16): вкладки по типу документа и метки. */

/**
 * Подсказка к маркеру «Без чек-листа» (Wave 23, D77): документ принят, когда чекап визита
 * был обязателен и не пройден. Ставит сервер; корректировкой документа не снимается.
 */
export const DOC_BYPASS_HINT = 'Документ принят без чек-листа — визит на контроле супервайзера';

/**
 * Вкладки ленты документов (значение `docType` → ru-метка).
 *
 * `cash_refund_request` вкладки здесь НЕТ намеренно: запрос возврата не создаёт строку
 * `field_document` (sync пишет его в отдельную таблицу `cash_refund_request`, а `FieldDocumentType`
 * такого типа не знает), поэтому лента по этому типу всегда пуста. Возвраты живут в собственном
 * разделе «Денежные возвраты» (A16, `/cash-refund-requests`) — там же и действия по ним.
 */
export const DOC_TYPE_TABS: ReadonlyArray<{ value: DocType; label: string }> = [
  { value: 'sale', label: 'Продажи' },
  { value: 'order', label: 'Заказы' },
  { value: 'delivery', label: 'Поставки' },
  { value: 'return', label: 'Возвраты' },
  { value: 'payment', label: 'Оплаты' },
  { value: 'cash_handout', label: 'Выдачи наличных' },
];

/** ru-метка вкладки по типу документа. */
export function docTypeTabLabel(type: DocType): string {
  return DOC_TYPE_TABS.find((t) => t.value === type)?.label ?? type;
}

/** Способ выполнения денежного возврата → ru. */
export function cashRefundMethodLabel(method: CashRefundMethod | null | undefined): string {
  if (method === 'cash') return 'Наличными';
  if (method === 'remote') return 'Переводом';
  return '—';
}

/** Способы выполнения возврата для select. */
export const CASH_REFUND_METHODS: ReadonlyArray<{ value: CashRefundMethod; label: string }> = [
  { value: 'cash', label: 'Наличными' },
  { value: 'remote', label: 'Переводом (Kaspi/банк)' },
];
