import { http } from './http';
import {
  CASH_DESK,
  CASH_DESK_CORRECT,
  CASH_DESK_EXPENSE,
  CASH_DESK_INCOME,
  CASH_DESK_MOVEMENTS,
} from './endpoints';
import type {
  CashDeskKind,
  CashDeskMovementType,
  DocType,
  ListParams,
  Paginated,
} from './types';

/** Ре-экспорт enum'ов раздела: потребители импортируют всё из этого модуля. */
export type { CashDeskKind, CashDeskMovementType } from './types';

/* ─────────────────────────── Доменные типы A30 «Касса компании» ───────────────────────────
 * Источник: BACKEND_RESPONSE_w14-cash-desk-and-van-counters §1 (Wave 14 S2, ADR D55)
 * + W19-letter-admin-front (Wave 19, ADR D68 — ось `kind`). Канон — endpoints_admin.md §8.
 *
 * ⚠ Пятый учётный реестр, ОДНА касса на тенант — в путях нет `:repId`. Инкассация от ТП
 * приходит сюда (`collection`), наличный возврат клиенту её уменьшает (`refund_out`).
 * Не путать с A23 «Наличные у ТП» (`cash.api.ts`) — там деньги конкретного ТП.
 *
 * ⚠ Wave 19: у кассы ДВА кармана (`kind`) — `cash` и `noncash`. Это не два реестра:
 * сверка и запрет минуса считаются по каждому карману отдельно, занять у соседнего нельзя.
 *
 * Роль — только `admin`; остальные получают 403 на всех пяти ручках.
 * Деньги — СТРОКОЙ в minor-единицах (план §10.3). Типы толерантные ([k:string]: unknown).
 */

/** Автор операции. `fullName` держим nullable — конвенция ссылок на пользователя. */
export interface CashDeskActorRef {
  id: string;
  fullName: string | null;
}

/** ТП-сдатчик инкассации (заполнен только у движений `collection`). */
export interface CashDeskSalesRepRef {
  id: string;
  fullName: string;
}

/**
 * Разрез сумм по типам движения — суммы ВЕЛИЧИН (`amountMinor`), не знаковых дельт.
 * `correction` в разрез не выносится: её вклад виден через `expected`.
 *
 * ⚠ Ключи объекта — camelCase (`refundOut`), тогда как значение enum движения —
 * snake_case (`refund_out`). Асимметрия намеренная, см. {@link CashDeskMovementType}.
 */
export interface CashDeskByType {
  collection: string;
  income: string;
  expense: string;
  refundOut: string;
  /**
   * Приход безналичной оплаты клиента (Wave 19). В кармане `cash` структурно всегда `'0'`.
   * Поле может отсутствовать, пока бэкенд Wave 19 не промоутнут — читать через `?? '0'`.
   */
  paymentIn?: string;
  [k: string]: unknown;
}

/**
 * Сверка ОДНОГО кармана: `expected` — сумма знаковых дельт движений, `actual` — баланс,
 * `mismatch = expected − actual`; в норме `'0'`, ненулевой — акцент экрана.
 */
export interface CashDeskKindReconciliation {
  /** Текущий баланс кармана (minor-строка). */
  balanceMinor: string;
  byType: CashDeskByType;
  expected: string;
  actual: string;
  /** Расхождение expected − actual; ≠'0' → показывать тревожно. */
  mismatch: string;
  [k: string]: unknown;
}

/**
 * Сверка кассы — ответ `GET /cash-desk` И всех трёх мутаций (income/expense/correct).
 * Пустая касса отдаёт все поля `'0'` и HTTP 200 (не 404).
 *
 * ⚠ Верхний уровень — это НАЛИЧНЫЙ карман и ничто иное: он тождественно равен
 * `byKind.cash` (те же числа, не сумма карманов). Wave 19 смысла ему не менял.
 */
export interface CashDeskReconciliation extends CashDeskKindReconciliation {
  /**
   * Разрез по карманам (Wave 19). Оба ключа приходят всегда, форма — как у верхнего
   * уровня. Опционален у нас, пока Wave 19 не раскатан: до промоута читаем наличные
   * с верхнего уровня, безнал показываем нулями (см. `kindRecon` в `../features/cash-desk/lib`).
   */
  byKind?: Record<CashDeskKind, CashDeskKindReconciliation>;
  [k: string]: unknown;
}

/** Элемент ленты `GET /cash-desk/movements`. Новые — сверху. */
export interface CashDeskMovement {
  id: string;
  type: CashDeskMovementType;
  /**
   * Карман денег этого движения (Wave 19). Без фильтра лента идёт ПОПЕРЁК обоих
   * карманов вперемешку, поэтому вид денег показываем в каждой строке.
   */
  kind?: CashDeskKind;
  /** Время движения (ISO). Round-trip'ится обратно в `dateTo` (D59). */
  at: string;
  /** Величина операции, всегда неотрицательная (minor-строка). */
  amountMinor: string;
  /** Знаковый вклад в баланс (minor-строка) — каноничное поле для отображения. */
  deltaMinor: string;
  reason: string | null;
  actor?: CashDeskActorRef | null;
  /** Сдатчик — только у `collection`, у остальных типов `null`. */
  salesRep?: CashDeskSalesRepRef | null;
  /**
   * У `refund_out` — всегда `'cash_refund_request'` + `docId` (ссылка на возврат),
   * у `payment_in` — `'payment'` + `docId` документа оплаты (Wave 19).
   */
  docType?: DocType | null;
  docId?: string | null;
  [k: string]: unknown;
}

/**
 * Query ленты кассы. Фильтров РОВНО ЧЕТЫРЕ — `kind`/`type`/`dateFrom`/`dateTo`
 * (+ пагинация); комбинируются по И.
 *
 * ⚠ `salesRepId` бэкенд НЕ поддерживает: неизвестный query-ключ срезается молча
 * (`whitelist: true` без `forbidNonWhitelisted`) — лента вернётся неотфильтрованной.
 * Разрез «кто сдал» доступен только клиентски: `type=collection` + группировка по
 * `salesRep.id` в пределах страницы.
 */
export interface CashDeskMovementsParams extends ListParams {
  /** Карман денег (Wave 19). Без него лента идёт по обоим карманам сразу. */
  kind?: CashDeskKind;
  type?: CashDeskMovementType;
  /** Нижняя граница включительно, `YYYY-MM-DD` (+ опц. время). */
  dateFrom?: string;
  /** Верхняя граница — включает ВСЮ указанную единицу точности (D59): дата = весь день. */
  dateTo?: string;
}

/**
 * Тело ручного внесения/расхода (`/income`, `/expense`).
 * `amountMinor` — строго > 0; `reason` обязателен (операции опасные, пишутся в аудит).
 *
 * ⚠ `kind` ОБЯЗАТЕЛЕН с Wave 19 и дефолта не имеет намеренно: без него `422 VALIDATION`.
 * Форма обязана требовать явный выбор кармана — «внести 100 000» не должно молча
 * попадать не в тот карман.
 */
export interface CashDeskAmountDto {
  kind: CashDeskKind;
  amountMinor: string;
  reason: string;
}

/**
 * Тело корректировки. `deltaMinor` — ЗНАКОВАЯ строка, НЕ ноль (D58); `reason` обязателен.
 * `kind` обязателен — см. {@link CashDeskAmountDto}.
 */
export interface CashDeskCorrectDto {
  kind: CashDeskKind;
  deltaMinor: string;
  reason: string;
}

/* ─────────────────────────── Методы API ─────────────────────────── */

/**
 * API-слой «Касса компании» (A30). Все три мутации возвращают ОБНОВЛЁННУЮ сверку —
 * отдельный перезапрос `GET /cash-desk` после них не нужен.
 *
 * Коды ошибок мутаций: `422 INSUFFICIENT_CASH_DESK` (ВЫБРАННЫЙ карман ушёл бы в минус —
 * приоритетный; остаток соседнего не помогает), `422 REASON_REQUIRED`,
 * `422 VALIDATION` (нет/кривой `kind`, amount ≤ 0, нулевая дельта, кривая дата, limit > 100).
 */
export const cashDeskApi = {
  /** Сверка кассы компании. */
  get: () => http.get<CashDeskReconciliation>(CASH_DESK).then((r) => r.data),
  /** Лента движений (пагинация {data,hasNextPage}, без total — как в A20). */
  movements: (params?: CashDeskMovementsParams) =>
    http.get<Paginated<CashDeskMovement>>(CASH_DESK_MOVEMENTS, { params }).then((r) => r.data),
  /** Ручное внесение в кассу → обновлённая сверка. */
  income: (dto: CashDeskAmountDto) =>
    http.post<CashDeskReconciliation>(CASH_DESK_INCOME, dto).then((r) => r.data),
  /** Ручной расход из кассы → обновлённая сверка. 422 INSUFFICIENT_CASH_DESK. */
  expense: (dto: CashDeskAmountDto) =>
    http.post<CashDeskReconciliation>(CASH_DESK_EXPENSE, dto).then((r) => r.data),
  /** Корректировка кассы (знаковая дельта) → обновлённая сверка. */
  correct: (dto: CashDeskCorrectDto) =>
    http.post<CashDeskReconciliation>(CASH_DESK_CORRECT, dto).then((r) => r.data),
};
