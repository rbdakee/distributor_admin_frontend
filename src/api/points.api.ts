import { http } from './http';
import {
  POINTS,
  pointById,
  pointActivate,
  pointSuspend,
  pointArchive,
  pointBlock,
  pointUnblock,
  pointLimit,
  pointReject,
} from './endpoints';
import type {
  BlockReason,
  ListParams,
  Paginated,
  PointOrigin,
  PointStatus,
} from './types';

/* ─────────────────────────── Доменные типы A7–A10 / A20 ───────────────────────────
 * Источник: openapi-admin.json (schemas TradePoint / CreateTradePointDto /
 * UpdateTradePointDto / BlockPointDto / UnblockPointDto / PatchLimitDto) +
 * endpoints_admin.md §4. Типизация ТОЛЕРАНТНАЯ — бэкенд может вернуть доп-поля
 * ([k:string]: unknown), а закрепления/контакт приходят в разных формах.
 *
 * ВАЖНО (контракт живого бэкенда vs. хендофф-промпт):
 * - Поле статуса жизненного цикла называется `pointStatus` (НЕ `status`).
 * - `salesRepId`/`presellerId`/`supervisorId` — ПЛОСКИЕ id-строки; рядом приходят вложенные
 *   `salesRep`/`preseller`/`supervisor` `{id,fullName}` (P2-конвенция, BACKEND_RESPONSE §6).
 * - Чекап плоский: `checklistId` (в create/update — вложенный `checkup{checklistId}`).
 * - `debtMinor` в TradePoint НЕ приходит (долг — раздел дебиторки A19); оставлен
 *   опциональным на случай его появления. Фильтр `hasDebt` живой.
 *
 * Wave 26 (D85/D86): частота чекапа УМЕРЛА — `checkupFrequencyDays` и `checkup.frequencyDays`
 * дропнуты из контракта И из БД; у точки появилась вторая ось закрепления `presellerId`.
 * Wave 27 (D90/D91): третья ось — происхождение `origin` + реквизиты заявки с поля.
 */

/** Ссылка на пользователя `{ id, fullName }` (вложена рядом с salesRepId/supervisorId). */
export interface UserRef {
  id: string;
  fullName: string;
}

/** Контакт точки (имя/телефон). Оба поля опциональны. */
export interface PointContact {
  name?: string;
  phone?: string;
  [k: string]: unknown;
}

/**
 * Точка (TradePoint). Единый тип для списка и карточки — карточка возвращает ту же
 * схему. Обязательны id/name/pointStatus/salesBlocked; всё остальное nullable.
 */
export interface Point {
  id: string;
  companyId?: string;
  name: string;
  address?: string | null;
  region?: string | null;
  lat?: number | null;
  lng?: number | null;
  contact?: PointContact | null;
  /**
   * Экспедитор точки (Wave 26, D86). Имя поля ИСТОРИЧЕСКОЕ и НЕ переименовывалось: в
   * режиме `unified` это единственный ТП точки, в `split` — тот, кто возит товар.
   */
  salesRepId?: string | null;
  /**
   * Преселлер точки (Wave 26, D86) — вторая, НЕЗАВИСИМАЯ ось закрепления: собирает заказы,
   * но не возит. У точки штатно бывают обе оси, одна или ни одной.
   */
  presellerId?: string | null;
  supervisorId?: string | null;
  /** Вложенное имя экспедитора `{ id, fullName }` (бэкенд встраивает, P2). */
  salesRep?: UserRef | null;
  /** Вложенное имя преселлера `{ id, fullName }` (Wave 26; конвенция null та же). */
  preseller?: UserRef | null;
  /** Вложенное имя супервайзера `{ id, fullName }` (бэкенд встраивает, P2). */
  supervisor?: UserRef | null;
  checklistId?: string | null;
  defaultPaymentTermDays?: number | null;
  /**
   * Происхождение точки (Wave 27, D90): `office` — завела админка (так у ВСЕХ точек,
   * существовавших до волны), `field` — завёл полевой сотрудник с места. НЕ меняется
   * никогда, в том числе после подтверждения заявки. Через API не задаётся: присланный
   * в теле ключ молча отбрасывается (`whitelist`).
   */
  origin?: PointOrigin;
  /** Комментарий полевого сотрудника при заведении (≤1000 симв.); `null` у точек офиса. */
  fieldNote?: string | null;
  /** Кто завёл точку с поля; `null` у точек офиса. */
  fieldAuthorId?: string | null;
  /**
   * Автор заявки `{ id, fullName }`. ⚠ Это НЕ то же самое, что текущий преселлер точки:
   * закрепления офис штатно меняет прямо на подтверждении, а автор неизменяем.
   */
  fieldAuthor?: UserRef | null;
  /** Жизненный цикл точки (common §7.5). */
  pointStatus: PointStatus;
  /** Флаг блокировки продаж (отдельная ось от статуса). */
  salesBlocked: boolean;
  blockReason?: BlockReason | null;
  /** Кредитный лимит — строка minor units. */
  creditLimitMinor?: string | null;
  /**
   * СВОЙ лимит просрочки точки — строка minor units (Wave 20, ADR D70).
   * `null` = своего лимита нет, действует лимит компании (`autoblockThresholds.debtMinor`).
   * Поле ТОЛЬКО ЧИТАЕТСЯ здесь: create/update точки его не принимают (см. CreatePointDto),
   * запись — единственным путём `PATCH /points/:id/limit`.
   */
  overdueLimitMinor?: string | null;
  /** Долг точки — строка minor units (если бэкенд отдаст в списке). */
  debtMinor?: string | null;
  createdAt?: string;
  updatedAt?: string;
  [k: string]: unknown;
}

/** Параметры списка точек: пагинация + фильтры (endpoints_admin.md §4). */
export interface PointsListParams extends ListParams {
  region?: string;
  supervisorId?: string;
  salesRepId?: string;
  status?: PointStatus;
  /** true → только точки с долгом > 0. */
  hasDebt?: boolean;
  /**
   * Происхождение (Wave 27): ось НЕЗАВИСИМА от `status` и комбинируется с остальными
   * фильтрами по И. `?origin=field&status=new` — очередь заявок, ждущих решения (A33).
   * ⚠ Фильтра по `presellerId` у бэкенда НЕТ — вторую ось закрепления сузить нечем.
   */
  origin?: PointOrigin;
}

/**
 * Вложенный чекап в create/update. Wave 26 (D85): объект сжат до ОДНОГО поля, и
 * `checklistId` теперь ОБЯЗАТЕЛЕН — `{}` отбивается `422` полевой валидации.
 *
 * Разница между «не трогать» и «снять» выражается НАЛИЧИЕМ ключа `checkup` в теле,
 * а не наполнением объекта (см. {@link UpdatePointDto}).
 */
export interface CheckupDto {
  checklistId: string;
}

/**
 * Тело POST /points. Бэкенд требует только `name` (создаётся как `new`);
 * остальные поля заполняются для последующей активации.
 */
export interface CreatePointDto {
  name: string;
  address?: string;
  region?: string;
  lat?: number;
  lng?: number;
  contact?: PointContact;
  /** Экспедитор: ключа нет = «не трогать», `null` = «снять», uuid = «назначить». */
  salesRepId?: string | null;
  /** Преселлер (Wave 26) — та же трёхзначная семантика, что у соседних закреплений. */
  presellerId?: string | null;
  supervisorId?: string | null;
  defaultPaymentTermDays?: number;
  /**
   * Чекап — ТРИ состояния, различаются наличием ключа (Wave 26, D85):
   * - ключа нет            → чек-лист не трогаем (настоящая частичность);
   * - `{ checklistId }`    → назначить (404 CHECKLIST_NOT_FOUND, если битый/архивный);
   * - **`null`**           → СНЯТЬ чек-лист с точки (единственный способ; пишется в аудит
   *                          как `point.checkup.unassign`);
   * - `{}`                 → `422`, слать нельзя.
   */
  checkup?: CheckupDto | null;
  [k: string]: unknown;
}

/**
 * Тело PATCH /points/:id — те же реквизиты, все опциональны.
 *
 * ⚠ `origin`/`fieldNote`/`fieldAuthorId` (Wave 27) сюда НЕ входят: они read-only и
 * молча отбрасываются, как `creditLimitMinor`.
 */
export type UpdatePointDto = Partial<CreatePointDto>;

/** Тело block/unblock — основание (unblock: обязателен, иначе 422 REASON_REQUIRED). */
export interface PointReasonDto {
  reason?: string;
}

/**
 * Тело PATCH /points/:id/limit — оба лимита точки (minor-строки) + основание.
 *
 * `creditLimitMinor` ОБЯЗАТЕЛЕН всегда (Wave 20 §0): ручка одна на два лимита, и без
 * кредитного лимита в теле придёт 422 VALIDATION. Слать нужно АКТУАЛЬНОЕ значение
 * карточки точки — иначе устаревшее число затрёт живой кредитный лимит.
 *
 * `overdueLimitMinor` (Wave 20, ADR D70) — три состояния, различаются НАЛИЧИЕМ ключа:
 * - ключа нет            → лимит просрочки точки не трогаем;
 * - `null`               → сброс на фолбэк (действует лимит компании);
 * - minor-строка         → свой лимит точки.
 * Это ЕДИНСТВЕННЫЙ путь записи лимита просрочки: ручки реквизитов точки поле молча
 * отбрасывают (`whitelist: true`), возвращая при этом успешный ответ.
 */
export interface PointLimitDto {
  creditLimitMinor: string;
  overdueLimitMinor?: string | null;
  reason?: string;
}

/**
 * API-слой раздела «Точки» (A7–A9, A20). Имена методов
 * (list/get/create/update/activate/suspend/archive/block/unblock/limit) стабильны.
 */
export const pointsApi = {
  list: (params?: PointsListParams) =>
    http.get<Paginated<Point>>(POINTS, { params }).then((r) => r.data),
  get: (id: string) => http.get<Point>(pointById(id)).then((r) => r.data),
  create: (dto: CreatePointDto) => http.post<Point>(POINTS, dto).then((r) => r.data),
  update: (id: string, dto: UpdatePointDto) =>
    http.patch<Point>(pointById(id), dto).then((r) => r.data),
  /** new→active И suspended→active; при незаполненных полях → 422 POINT_REQUIRED_FIELDS. */
  activate: (id: string) => http.post<Point>(pointActivate(id)).then((r) => r.data),
  suspend: (id: string, dto?: PointReasonDto) =>
    http.post<Point>(pointSuspend(id), dto).then((r) => r.data),
  archive: (id: string, dto?: PointReasonDto) =>
    http.post<Point>(pointArchive(id), dto).then((r) => r.data),
  /** Заблокировать продажи (reason → аудит). */
  block: (id: string, dto?: PointReasonDto) =>
    http.post<Point>(pointBlock(id), dto).then((r) => r.data),
  /** Снять блокировку — reason ОБЯЗАТЕЛЕН (без него 422 REASON_REQUIRED). */
  unblock: (id: string, dto?: PointReasonDto) =>
    http.post<Point>(pointUnblock(id), dto).then((r) => r.data),
  /** Изменить кредитный лимит — дока §4: PATCH (исправлено с post). */
  limit: (id: string, dto: PointLimitDto) =>
    http.patch<Point>(pointLimit(id), dto).then((r) => r.data),
  /**
   * Отказ по заявке с поля (Wave 27, D91) — ТОЛЬКО admin, `reason` ОБЯЗАТЕЛЕН.
   *
   * ⚠ ОПАСНАЯ и НЕИДЕМПОТЕНТНАЯ ручка. Одной транзакцией: точка → `archived`, запись
   * `point.field_request_rejected` в аудит и **все открытые заказы точки → «Отклонён»**
   * (каждый со своей записью `order.reject`). Отменить нечем — обратного перехода нет.
   *
   * Отказ НЕ двигает дебиторку: частично отгруженный заказ тоже числится «Новым», его
   * шапка станет «Отклонён», но долг за уже привезённый товар останется на точке.
   *
   * Коды: `404 POINT_NOT_FOUND`; `422 POINT_NOT_FIELD_REQUEST` — точка заведена офисом
   * ЛИБО решение по заявке уже принято (сюда же попадает проигрыш гонки — двойной клик
   * или встречный `activate`); `422 REASON_REQUIRED` (приходит ДО любых эффектов).
   */
  reject: (id: string, dto: PointReasonDto) =>
    http.post<Point>(pointReject(id), dto).then((r) => r.data),
};
