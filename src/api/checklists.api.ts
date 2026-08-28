import { http } from './http';
import { CHECKLISTS, checklistById, checklistVersion } from './endpoints';
import type { ListParams, Paginated } from './types';

/* ─────────────────────────── Перечисления домена ─────────────────────────── */

/**
 * Тип вопроса чек-листа — РЕАЛЬНЫЙ контракт живого бэкенда. Канон — `select`
 * (опечатка `single_choice` исправлена в `@/api/types` и в доке, BACKEND_RESPONSE §1).
 * Локальный union оставлен как явный источник правды раздела A27.
 */
export type ChecklistFieldType = 'yes_no' | 'select' | 'number' | 'comment';

/** Область назначения чек-листа (кому он применяется). */
export type AssignmentScope = 'all' | 'group' | 'point' | 'visitType';

/* ─────────────────────────── Сущности ─────────────────────────── */

/**
 * Вопрос версии чек-листа. Для `type === 'select'` поле `options` — непустой
 * массив строк; для остальных типов оно отсутствует.
 */
export interface ChecklistField {
  /** Стабильный слаг поля (`f1`..`fN`) — приходит на чтении; в create-теле отсутствует. */
  id?: string;
  type: ChecklistFieldType;
  label: string;
  required: boolean;
  options?: string[];
}

/** Иммутабельная версия чек-листа (контент: вопросы + типы фото). */
export interface ChecklistVersion {
  id: string;
  companyId?: string;
  checklistId?: string;
  versionNumber: number;
  fields: ChecklistField[];
  photoTypes: string[];
  createdAt?: string;
}

/**
 * Карточка чек-листа (список и ответ create/version/patch).
 * Заголовок (title/assignment) живёт в самой карточке; контент — в версии.
 *
 * Wave 26 (ADR D85): `frequencyDays` УДАЛЁН из контракта и дропнут из БД. Поле было
 * мёртвым с рождения — гейт `visit_start` читал только частоту точки и частоту
 * чек-листа не читал никогда. Обязательный чекап теперь «раз в календарный день».
 */
export interface Checklist {
  id: string;
  companyId?: string;
  title: string;
  assignmentScope: AssignmentScope;
  assignmentRefId: string | null;
  /** Id текущей версии; `null`, если версия ещё не зафиксирована. */
  currentVersionId: string | null;
  archived: boolean;
  createdAt?: string;
  updatedAt?: string;
  /** Развёрнутая текущая версия (приходит в списке и детали). */
  currentVersion?: ChecklistVersion;
  /** Полный список версий (приходит только в детали GET /checklists/:id). */
  versions?: ChecklistVersion[];
  [k: string]: unknown;
}

/* ─────────────────────────── DTO мутаций ─────────────────────────── */

/** Назначение в теле create: scope + refId (null для `all`, UUID для остальных). */
export interface Assignment {
  scope: AssignmentScope;
  refId: string | null;
}

/** Тело создания чек-листа (создаёт версию 1 атомарно). */
export interface CreateChecklistDto {
  title: string;
  fields: ChecklistField[];
  photoTypes: string[];
  assignment: Assignment;
}

/** Тело создания НОВОЙ версии (title/assignment не трогаются). */
export interface NewVersionDto {
  fields: ChecklistField[];
  photoTypes: string[];
}

/**
 * Тело правки ЗАГОЛОВКА чек-листа (контент версии не меняется).
 * Также archive/restore через `{ archived: true | false }`.
 *
 * Назначение обновляется ВЛОЖЕННЫМ объектом `assignment: { scope, refId }`
 * (как в `POST /checklists`). Плоские `assignmentScope`/`assignmentRefId`
 * срезались whitelist-валидацией бэкенда (исправлено: BACKEND_RESPONSE §3).
 */
export interface UpdateChecklistDto {
  title?: string;
  assignment?: Assignment;
  archived?: boolean;
}

/** Параметры списка чек-листов (+ фильтр архива). */
export interface ChecklistsListParams extends ListParams {
  archived?: boolean;
}

/* ─────────────────────────── API-слой ─────────────────────────── */

/** Типизированный API-слой раздела «Чек-листы» (A27). */
export const checklistsApi = {
  list: (params?: ChecklistsListParams) =>
    http.get<Paginated<Checklist>>(CHECKLISTS, { params }).then((r) => r.data),
  get: (id: string) => http.get<Checklist>(checklistById(id)).then((r) => r.data),
  create: (dto: CreateChecklistDto) =>
    http.post<Checklist>(CHECKLISTS, dto).then((r) => r.data),
  update: (id: string, dto: UpdateChecklistDto) =>
    http.patch<Checklist>(checklistById(id), dto).then((r) => r.data),
  version: (id: string, dto: NewVersionDto) =>
    http.post<Checklist>(checklistVersion(id), dto).then((r) => r.data),
};
