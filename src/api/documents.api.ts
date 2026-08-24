import { http } from './http';
import {
  DOCUMENTS,
  documentById,
  documentCorrect,
  documentResend,
} from './endpoints';
import type {
  DocType,
  ListParams,
  OrderStatus,
  Paginated,
  PaymentMethod,
  SyncStatus,
} from './types';

/* ─────────────────────────── Документы и заказы (A13–A14) ───────────────────────────
 * Источник форм — endpoints_admin.md §6. Контракт полностью задаёт только карточку
 * продажи (sale); формы списка и карточки-заказа выведены по аналогии (см. CONTRACT GAPS
 * в хендоффе фич-сессии). Все *Minor — СТРОКИ minor-единиц (план §10.3). Ссылки на
 * ТП/точку приходят уже резолвленными во вложенные {id,fullName}/{id,name} (P2-конвенция).
 * Типизация толерантная ([k:string]: unknown) — бэкенд может вернуть доп-поля.
 */

/** Ссылка на ТП {id, fullName} (вложена рядом со ссылкой). */
export interface SalesRepRef {
  id: string;
  fullName: string | null;
}

/** Ссылка на точку {id, name} (вложена рядом со ссылкой). */
export interface PointRef {
  id: string;
  name: string | null;
}

/**
 * Позиция документа (строка товара). `qty`/`priceMinor`/`sumMinor` — minor-строки.
 * Для заказа дополнительно приходят отгруженное/оставшееся количество (частичная отгрузка).
 */
export interface DocItem {
  productId: string;
  name: string;
  qty: string;
  priceMinor: string;
  sumMinor: string;
  /** Уже отгружено (только для заказа; иначе отсутствует). */
  shippedQty?: string;
  /** Осталось отгрузить (только для заказа; иначе отсутствует). */
  remainingQty?: string;
  [k: string]: unknown;
}

/** Запись истории статусов документа (хронология синхронизации/доставки). */
export interface StatusHistoryEntry {
  status: string;
  at: string;
  [k: string]: unknown;
}

/** Подпись на документе: присутствует/«без подписи» + опц. ссылка на изображение. */
export interface Signature {
  present: boolean;
  url?: string | null;
}

/** Фото, приложенное к документу. */
export interface DocPhoto {
  url: string;
  takenAt?: string;
  [k: string]: unknown;
}

/** Элемент ленты документов (GET /documents). */
export interface DocumentListItem {
  id: string;
  docType: DocType;
  syncStatus: SyncStatus;
  /** Бизнес-статус доставки — только для заказов (docType=order). */
  orderStatus?: OrderStatus;
  point: PointRef;
  salesRep: SalesRepRef;
  totalMinor: string;
  createdAt: string;
  /** Срок оплаты (для продаж/заказов в рассрочку). */
  dueDate?: string | null;
  paymentMethod?: PaymentMethod | null;
  /**
   * Wave 23 (D77): документ принят без чек-листа (ТП продавил аварийным флагом).
   * Ставит сервер, корректировкой не снимается; у `cash_refund_request` всегда `false`
   * (создаётся вне визита). Фильтра по этому полю в ленте НЕТ — бэк вырежет его молча.
   */
  acceptedWithoutCheckup: boolean;
  [k: string]: unknown;
}

/**
 * Карточка документа (GET /documents/:id) — покрывает продажу и заказ.
 * Для заказа дополнительно приходит `orderStatus`, а позиции несут
 * `shippedQty`/`remainingQty` — прогресс выгрузки товара ТП из машины (BP 6).
 *
 * ⚠ `salesRep` — это АВТОР документа (кто оформил заказ на точке), а НЕ исполнитель:
 * после D61 заказ везёт ТП, закреплённый за точкой (`trade_point.salesRepId`), и при
 * переназначении точки значения разойдутся. Поля `assignedRep` больше нет — офисного
 * назначения исполнителя не существует (W15).
 */
export interface DocumentDetail {
  id: string;
  docType: DocType;
  syncStatus: SyncStatus;
  orderStatus?: OrderStatus;
  point: PointRef;
  salesRep: SalesRepRef;
  createdAt: string;
  dueDate?: string | null;
  items: DocItem[];
  totalMinor: string;
  paymentMethod?: PaymentMethod | null;
  signature?: Signature | null;
  photos: DocPhoto[];
  statusHistory: StatusHistoryEntry[];
  /**
   * Wave 23 (D77): документ принят без чек-листа (ТП продавил аварийным флагом).
   * Ставит сервер, корректировкой не снимается; у `cash_refund_request` всегда `false`
   * (создаётся вне визита). Фильтра по этому полю в ленте НЕТ — бэк вырежет его молча.
   */
  acceptedWithoutCheckup: boolean;
  [k: string]: unknown;
}

/** Фильтры ленты документов (поверх пагинации). */
export interface DocumentsListParams extends ListParams {
  docType?: DocType;
  salesRepId?: string;
  pointId?: string;
  dateFrom?: string;
  dateTo?: string;
  status?: string;
}

/**
 * Тело POST /documents/:id/correct — реестр + знаковая дельта + основание (иначе 422).
 *
 * ⚠ На документе `payment` допустимый реестр ЗАВИСИТ от способа оплаты (Wave 19):
 * `cash` → `receivable`|`cash`, `kaspi` → `receivable`|`company_cash`.
 * Несовместимая пара (напр. kaspi + `cash`) отвергается `422 VALIDATION` — раньше
 * проходила и ошибочно правила счёт ТП, которого kaspi-платёж не касался.
 */
export interface CorrectDto {
  /** Реестр, в который пишется корректировка. */
  registry: 'receivable' | 'van' | 'cash' | 'company_cash';
  /** Товар (обязателен при registry='van'; иначе null). */
  productId?: string | null;
  /** Знаковая дельта в minor-единицах (целое строкой, может быть отрицательной). */
  deltaMinor: string;
  /** Основание (обязательно — попадает в аудит). */
  reason: string;
}

/** Раздел «Документы» (A13/A14): лента, карточка, корректировка, повтор отправки. */
export const documentsApi = {
  list: (params?: DocumentsListParams) =>
    http.get<Paginated<DocumentListItem>>(DOCUMENTS, { params }).then((r) => r.data),
  get: (id: string) => http.get<DocumentDetail>(documentById(id)).then((r) => r.data),
  /** Корректировка документа (admin): reason обязателен → коррекция + аудит. */
  correct: (id: string, dto: CorrectDto) =>
    http.post<DocumentDetail>(documentCorrect(id), dto).then((r) => r.data),
  /** Идемпотентный повтор отправки проблемного объекта (admin/warehouse). Тело ответа пустое. */
  resend: (id: string) => http.post<void>(documentResend(id)).then(() => undefined),
};
