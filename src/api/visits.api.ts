import { http } from './http';
import {
  VISITS,
  visitById,
  visitFlag,
  visitUnflag,
  PHOTOS,
  MAP_POINTS,
  SHIFTS,
  shiftById,
  shiftTrack,
} from './endpoints';
import type {
  ChecklistFieldType,
  ListParams,
  Paginated,
  PointStatus,
  SyncStatus,
  VisitType,
} from './types';

/* ─────────────────────────── Полевой домен «Поле» (A3–A6) ───────────────────────────
 * Источник форм — endpoints_admin.md §3 + MSW-моки Wave 3 (src/test/msw/handlers/*).
 * Все *Minor — СТРОКИ minor-единиц (план §10.3). Ссылки на ТП/точку приходят уже
 * резолвленными во вложенные {id,fullName}/{id,name} (P2-конвенция) — отдельный
 * lookup имён НЕ нужен. Типизация толерантная ([k:string]: unknown) — бэкенд может
 * вернуть доп-поля.
 */

/* ─────────────────────────── Общие подтипы ─────────────────────────── */

/** Геокоордината. */
export interface GeoPoint {
  lat: number;
  lng: number;
}

/** Ссылка на ТП {id, fullName}. `fullName` может быть null (не резолвится) — см. lib/ref. */
export interface SalesRepRef {
  id: string;
  fullName: string | null;
}

/** Ссылка на точку {id, name}. `name` может быть null (не резолвится) — см. lib/ref. */
export interface PointRef {
  id: string;
  name: string | null;
}

/* ─────────────────────────── Визиты (A3/A4) ─────────────────────────── */

/** Элемент ленты визитов (GET /visits). */
export interface VisitListItem {
  id: string;
  startedAt: string;
  endedAt: string | null;
  durationSec: number;
  /** Ref может прийти null (вне скоупа / не резолвится). */
  salesRep: SalesRepRef | null;
  point: PointRef | null;
  /** null для незавершённого/неопределённого визита. */
  visitType: VisitType | null;
  photoCount: number;
  docCount: number;
  syncStatus: SyncStatus;
  suspicious: boolean;
  geoWarning: boolean;
  /**
   * Wave 23 (D77): визит принят БЕЗ обязательного чек-листа — ТП продавил приём
   * документов аварийным флагом. Ставит сервер, снять админской ручкой нельзя
   * (в отличие от `suspicious`). Всегда присутствует, дефолт `false`.
   */
  checkupBypassed: boolean;
  [k: string]: unknown;
}

/** Фото в карточке визита (без контекста — он у самого визита). */
export interface VisitPhoto {
  id: string;
  url: string;
  photoType: string | null;
  takenAt: string;
}

/** Ответ чек-листа визита. Значение зависит от типа вопроса. */
export interface ChecklistAnswer {
  fieldId: string;
  label: string | null;
  type: ChecklistFieldType;
  value: boolean | string | number | null;
  required: boolean | null;
}

/** Чек-лист визита: версия шаблона + ответы. Для light-визита приходит `null`. */
export interface VisitChecklist {
  /** Версия шаблона чек-листа; бэкенд может вернуть `null`. */
  version: number | null;
  answers: ChecklistAnswer[];
}

/** Документ, созданный в визите (ссылка на карточку документа A14). */
export interface VisitDocument {
  id: string;
  docType: string;
  amountMinor: string;
  status: string;
  /**
   * Wave 23 (D77): этот документ принят без чек-листа. Из `checkupBypassed` визита НЕ
   * выводится: чекап могли досдать позже (D76), и тогда соседний документ того же визита
   * придёт с `false`.
   */
  acceptedWithoutCheckup: boolean;
  [k: string]: unknown;
}

/** Карточка визита (GET /visits/:id) = элемент ленты + гео/фото/чек-лист/документы. */
export interface VisitDetail extends VisitListItem {
  entryGeo: GeoPoint | null;
  exitGeo: GeoPoint | null;
  photos: VisitPhoto[];
  /** Чек-лист визита; для облегчённого (light) визита — `null` (BACKEND_RESPONSE §1). */
  checklist: VisitChecklist | null;
  documents: VisitDocument[];
}

/** Фильтры ленты визитов (поверх пагинации). */
export interface VisitsListParams extends ListParams {
  date?: string;
  salesRepId?: string;
  pointId?: string;
  visitType?: VisitType;
  /** Строка 'true'|'false' — как ждёт бэкенд/мок. */
  suspicious?: 'true' | 'false';
  /**
   * Wave 23: визиты с обходом чек-листа. Правила те же, что у `suspicious` (D52):
   * `'false'` — это фильтр «только обычные», а НЕ «фильтра нет»; любое иное значение → 422.
   * Не передан = все.
   */
  checkupBypassed?: 'true' | 'false';
}

/** Тело снятия пометки «подозрительный» (reason обязателен — иначе 422 REASON_REQUIRED). */
export interface UnflagDto {
  reason: string;
}

/* ─────────────────────────── Фото-лента (A5) ─────────────────────────── */

/** Плоский элемент фото-ленты (GET /photos): фото + контекст. */
export interface PhotoFeedItem {
  id: string;
  url: string;
  photoType: string | null;
  takenAt: string;
  salesRep: SalesRepRef | null;
  point: PointRef | null;
  visitId: string | null;
  [k: string]: unknown;
}

/** Фильтры фото-ленты. */
export interface PhotosListParams extends ListParams {
  salesRepId?: string;
  pointId?: string;
  date?: string;
}

/* ─────────────────────────── Карта (A6) ─────────────────────────── */

/** Маркер точки на карте. `blockReason` — отдельная ось от `status`. */
export interface MapPoint {
  id: string;
  name: string | null;
  lat: number;
  lng: number;
  status: PointStatus;
  hasDebt: boolean;
  salesRepId: string | null;
  region: string | null;
  blockReason: string | null;
  [k: string]: unknown;
}

/** Маркер координаты визита. */
export interface MapVisitMarker {
  lat: number;
  lng: number;
  label: string;
}

/** Ответ GET /map/points (НЕ пагинирован): слой точек + слой визитов. */
export interface MapData {
  points: MapPoint[];
  visitMarkers: MapVisitMarker[];
}

/** Фильтры карты. */
export interface MapParams {
  date?: string;
  salesRepId?: string;
  region?: string;
  status?: PointStatus;
  [k: string]: unknown;
}

/* ─────────────────────────── Смены и геотрек (A6 — трек) ─────────────────────────── */

/** Последняя гео-отметка смены. */
export interface ShiftLastGeo {
  lat: number;
  lng: number;
  at: string;
}

/** Элемент списка смен (GET /shifts). */
export interface ShiftListItem {
  id: string;
  salesRep: SalesRepRef | null;
  status: 'active' | 'closed';
  startedAt: string;
  endedAt: string | null;
  visitsDone: number;
  lastGeo: ShiftLastGeo | null;
  [k: string]: unknown;
}

/** Краткий визит в детали смены. */
export interface ShiftVisitBrief {
  id: string;
  startedAt: string;
  endedAt: string | null;
  durationSec: number;
  point: PointRef | null;
  visitType: VisitType | null;
  photoCount: number;
  suspicious: boolean;
  /** Wave 23 (D77) — паритет с `suspicious`: обход виден, не открывая карточку визита. */
  checkupBypassed: boolean;
}

/** Деталь смены (GET /shifts/:id) = элемент + длительность + визиты. */
export interface ShiftDetail extends ShiftListItem {
  durationSec: number;
  visits: ShiftVisitBrief[];
}

/** Точка геотрека смены. */
export interface ShiftTrackPoint {
  lat: number;
  lng: number;
  at: string;
  accuracy: number | null;
}

/** Геотрек смены (GET /shifts/:id/track). */
export interface ShiftTrack {
  shiftId: string;
  points: ShiftTrackPoint[];
}

/** Фильтры списка смен. */
export interface ShiftsListParams extends ListParams {
  date?: string;
  salesRepId?: string;
  status?: 'active' | 'closed';
}

/* ─────────────────────────── API-слои ─────────────────────────── */

/** Раздел «Визиты» (A3/A4): лента, карточка, flag/unflag «подозрительный». */
export const visitsApi = {
  list: (params?: VisitsListParams) =>
    http.get<Paginated<VisitListItem>>(VISITS, { params }).then((r) => r.data),
  get: (id: string) => http.get<VisitDetail>(visitById(id)).then((r) => r.data),
  /** Пометить подозрительным (без reason) → обновлённый элемент ленты (suspicious=true). */
  flag: (id: string) => http.post<VisitListItem>(visitFlag(id)).then((r) => r.data),
  /** Снять пометку: reason ОБЯЗАТЕЛЕН (без него 422 REASON_REQUIRED). Возвращает элемент ленты. */
  unflag: (id: string, dto: UnflagDto) =>
    http.post<VisitListItem>(visitUnflag(id), dto).then((r) => r.data),
};

/** Раздел «Фото-лента» (A5): плоская лента фото всех визитов. */
export const photosApi = {
  list: (params?: PhotosListParams) =>
    http.get<Paginated<PhotoFeedItem>>(PHOTOS, { params }).then((r) => r.data),
};

/** Раздел «Карта точек» (A6): точки + координаты визитов (НЕ пагинирован). */
export const mapApi = {
  points: (params?: MapParams) =>
    http.get<MapData>(MAP_POINTS, { params }).then((r) => r.data),
};

/** Раздел «Смены и геотрек» (A6 — трек смены): список, деталь, геотрек. */
export const shiftsApi = {
  list: (params?: ShiftsListParams) =>
    http.get<Paginated<ShiftListItem>>(SHIFTS, { params }).then((r) => r.data),
  get: (id: string) => http.get<ShiftDetail>(shiftById(id)).then((r) => r.data),
  track: (id: string) => http.get<ShiftTrack>(shiftTrack(id)).then((r) => r.data),
};
