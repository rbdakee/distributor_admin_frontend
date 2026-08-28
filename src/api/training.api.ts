import axios from 'axios';
import { http } from './http';
import {
  TRAINING_COURSES,
  trainingCourseById,
  trainingCourseDelete,
  trainingCourseLessons,
  trainingCoursePublish,
  trainingCourseUnpublish,
  trainingLessonById,
  trainingLessonDelete,
  trainingLessonQuestions,
  trainingLessonVideo,
  trainingLessonVideoConfirm,
  trainingLessonVideoPresign,
  trainingQuestionById,
  trainingQuestionDelete,
} from './endpoints';
import type { ListParams, Paginated } from './types';

/* ───────────────── Обучение компании: авторинг (A31/A32, Wave 21 S2, ADR D73) ─────────────────
 * Источник: endpoints_admin.md §11 (E1–E18) + живой стенд /docs/admin-json.
 *
 * ТЕРМИНОЛОГИЯ. Владелец говорит «блок» — в коде это КУРС (`training_course`); владелец
 * говорит «урок» — в схеме `training_block`. В UI пользуемся словами владельца:
 * «курс» здесь = верхний уровень, «урок» = его содержимое.
 *
 * Роль — ТОЛЬКО `admin` (supervisor/warehouse → 403 на каждой из 18 ручек).
 * Платформенный курс «Обучение приложению» на этой поверхности не существует: по прямому
 * id приходит 404, в списке он не появляется никогда.
 *
 * ⚠ Удаление — POST …/delete с телом `{reason}`, а НЕ HTTP DELETE (сознательный выбор
 * проекта: тело у DELETE ненадёжно проходит часть прокси). Единственный настоящий DELETE
 * в разделе — снятие видео урока (E14, без тела).
 */

/* ─────────────────────────── Курсы ─────────────────────────── */

/** Статус курса: `draft` — ТП не видит; `published` — виден ТП. */
export type TrainingCourseStatus = 'draft' | 'published';

/**
 * Аудитория курса компании (Wave 26, ADR D89): кому курс виден в мобильной ленте и в
 * блоке обучения карточки сотрудника. Фильтрует ТОЛЬКО в режиме `split`; в `unified`
 * поле хранится, но не действует — курсы видны всем.
 *
 * ⚠ Обязательность обучения аудиторией НЕ затрагивается: гейт `TRAINING_REQUIRED`
 * считается по ПЛАТФОРМЕННОМУ курсу, курсы компании в него не входят.
 */
export type TrainingCourseAudience = 'all' | 'expeditor' | 'preseller';

/** Элемент списка курсов (E1) и форма ответа create/patch/publish (без `lessons`). */
export interface TrainingCourse {
  id: string;
  title: string;
  description: string | null;
  status: TrainingCourseStatus;
  order: number;
  /** Аудитория (Wave 26); колонка NOT NULL, дефолт `all`. */
  audience: TrainingCourseAudience;
  lessonsCount: number;
  createdAt?: string;
  updatedAt?: string;
  [k: string]: unknown;
}

/** Строка урока внутри карточки курса (E3) — компактная, без контента. */
export interface TrainingCourseLesson {
  id: string;
  title: string;
  enabled: boolean;
  order: number;
  hasVideo: boolean;
  hasText: boolean;
  questionsCount: number;
  [k: string]: unknown;
}

/** Карточка курса (E3): сам курс + ВСЕ его уроки, включая выключенные. */
export interface TrainingCourseCard extends TrainingCourse {
  lessons: TrainingCourseLesson[];
}

/** Query-параметры списка курсов (пагинация + фильтр статуса). */
export interface TrainingCoursesParams extends ListParams {
  status?: TrainingCourseStatus;
}

/**
 * Тело создания курса (E2). `status`/`enabled` не принимаются — новый курс ВСЕГДА `draft`.
 * Превышение лимита 50 курсов на компанию → 422 VALIDATION с русским сообщением.
 */
export interface CreateTrainingCourseDto {
  title: string;
  description?: string;
  order?: number;
  /** Аудитория (Wave 26); опционально, дефолт `all`. Значение вне списка → 422. */
  audience?: TrainingCourseAudience;
}

/**
 * Тело правки курса (E4). Все поля опциональны; отличать «не передано» от «сбросить»
 * нужно НАЛИЧИЕМ ключа: `description: null` сбрасывает описание, а `title: null` /
 * `order: null` — это 422 VALIDATION (колонки NOT NULL). `status` этой ручкой не меняется.
 */
export interface UpdateTrainingCourseDto {
  title?: string;
  description?: string | null;
  order?: number;
  /**
   * Аудитория (Wave 26): настоящая частичность — без ключа не трогается.
   * ⚠ `audience: null` → 422 (колонка NOT NULL): «сброс к всем» выражается значением
   * `"all"`, как у `title`/`order`, а не `null` (в отличие от `description`).
   */
  audience?: TrainingCourseAudience;
}

/* ─────────────────────────── Уроки ─────────────────────────── */

/** Видео урока. `url` — presigned-GET с TTL 15 минут, стабильной публичной ссылки НЕТ. */
export interface TrainingLessonVideo {
  url: string;
  /**
   * ISO-дата истечения `url`. В Swagger объявлена nullable (общий тип поля), но на этой
   * поверхности заполнена всегда: ссылка компанейского медиа — только presigned-GET.
   */
  urlExpiresAt: string | null;
  mimeType: string | null;
  durationSec: number | null;
  /** Размер в байтах — СТРОКА (bigint у бэкенда). */
  sizeBytes: string | null;
  version?: string | null;
  [k: string]: unknown;
}

/** Карточка урока (E9): контент + видео + счётчик вопросов. */
export interface TrainingLesson {
  id: string;
  courseId: string;
  title: string;
  enabled: boolean;
  order: number;
  contentText: string | null;
  questionsCount: number;
  /** `null`, если ролик не залит. */
  video: TrainingLessonVideo | null;
  createdAt?: string;
  updatedAt?: string;
  [k: string]: unknown;
}

/**
 * Тело создания урока (E8). Поле `code` не принимается никогда (тур по экранам есть
 * только у платформенных уроков). Лимит 100 уроков в курсе → 422 VALIDATION.
 */
export interface CreateTrainingLessonDto {
  title: string;
  contentText?: string;
  enabled?: boolean;
  order?: number;
}

/** Тело правки урока (E10): `contentText: null` сбрасывает текст; остальные `null` → 422. */
export interface UpdateTrainingLessonDto {
  title?: string;
  contentText?: string | null;
  enabled?: boolean;
  order?: number;
}

/* ─────────────────────────── Видео: двухфазная заливка ─────────────────────────── */

/** Тело фазы 1 (E12). `sizeBytes` — число; > 200 МБ → 413 FILE_TOO_LARGE. */
export interface VideoPresignDto {
  fileName: string;
  contentType: string;
  sizeBytes: number;
}

/** Ответ фазы 1: куда лить файл (`putUrl`) и каким ключом его потом подтверждать. */
export interface VideoPresignResult {
  putUrl: string;
  /** Ключ строит СЕРВЕР — на клиенте не собирать, только вернуть как есть в confirm. */
  key: string;
  expiresAt: string;
}

/** Тело фазы 2 (E13): тот же `key` + длительность ролика. */
export interface VideoConfirmDto {
  key: string;
  videoDurationSec?: number;
}

/**
 * Фаза 1.5 — сам файл уходит ПРЯМО в бакет по presigned `putUrl`, минуя наш бэкенд.
 *
 * Поэтому здесь голый axios, а не инстанс `http`: у presigned-ссылки абсолютный адрес
 * чужого хоста, а лишний заголовок `Authorization` ломает подпись запроса. `Content-Type`
 * обязан совпасть с тем, что подписывали на presign (`video/mp4`).
 */
export function uploadVideoToBucket(
  putUrl: string,
  file: File,
  onProgress?: (percent: number) => void,
  signal?: AbortSignal,
): Promise<void> {
  return axios
    .put(putUrl, file, {
      headers: { 'Content-Type': file.type || 'video/mp4' },
      signal,
      onUploadProgress: (e) => {
        if (!onProgress) return;
        const total = e.total ?? file.size;
        if (total > 0) onProgress(Math.min(100, Math.round((e.loaded / total) * 100)));
      },
    })
    .then(() => undefined);
}

/* ─────────────────────────── Вопросы теста ─────────────────────────── */

/** Вариант ответа: короткий ключ + текст. */
export interface TrainingQuestionOption {
  key: string;
  text: string;
}

/** Вопрос урока. На админской поверхности `correctAnswer` приходит (в отличие от мобильной). */
export interface TrainingQuestion {
  id: string;
  blockId: string;
  text: string;
  options: TrainingQuestionOption[];
  correctAnswer: string;
  createdAt?: string;
  updatedAt?: string;
  [k: string]: unknown;
}

/**
 * Тело создания/полной замены вопроса (E16/E17). ⚠ Асимметрия контракта: на ЗАПИСЬ поле
 * называется `correct`, на ЧТЕНИИ возвращается `correctAnswer`. `correct` обязан входить
 * в ключи `options[]`, иначе 422 VALIDATION.
 */
export interface TrainingQuestionDto {
  text: string;
  options: TrainingQuestionOption[];
  correct: string;
}

/** Ответ списка вопросов урока (E15) — конверт `{questions}`, не пагинация. */
export interface TrainingQuestionsResult {
  questions: TrainingQuestion[];
}

/** Тело опасного удаления: непустой `reason` (иначе 422 REASON_REQUIRED, объект жив). */
export interface TrainingReasonDto {
  reason: string;
}

/* ─────────────────────────── API-слой ─────────────────────────── */

export const trainingApi = {
  /* Курсы (E1–E7) */
  courses: (params?: TrainingCoursesParams) =>
    http.get<Paginated<TrainingCourse>>(TRAINING_COURSES, { params }).then((r) => r.data),
  course: (id: string) =>
    http.get<TrainingCourseCard>(trainingCourseById(id)).then((r) => r.data),
  createCourse: (dto: CreateTrainingCourseDto) =>
    http.post<TrainingCourseCard>(TRAINING_COURSES, dto).then((r) => r.data),
  updateCourse: (id: string, dto: UpdateTrainingCourseDto) =>
    http.patch<TrainingCourseCard>(trainingCourseById(id), dto).then((r) => r.data),
  /** Идемпотентна: повторная публикация опубликованного курса — тоже 200. */
  publishCourse: (id: string) =>
    http.post<TrainingCourseCard>(trainingCoursePublish(id)).then((r) => r.data),
  unpublishCourse: (id: string) =>
    http.post<TrainingCourseCard>(trainingCourseUnpublish(id)).then((r) => r.data),
  /** ОПАСНОЕ: CASCADE уносит уроки курса и их вопросы. Разрешено для любого статуса. */
  deleteCourse: (id: string, dto: TrainingReasonDto) =>
    http.post<void>(trainingCourseDelete(id), dto).then((r) => r.data),

  /* Уроки (E8–E14) */
  createLesson: (courseId: string, dto: CreateTrainingLessonDto) =>
    http.post<TrainingLesson>(trainingCourseLessons(courseId), dto).then((r) => r.data),
  lesson: (id: string) => http.get<TrainingLesson>(trainingLessonById(id)).then((r) => r.data),
  updateLesson: (id: string, dto: UpdateTrainingLessonDto) =>
    http.patch<TrainingLesson>(trainingLessonById(id), dto).then((r) => r.data),
  /** ОПАСНОЕ: CASCADE уносит вопросы урока. */
  deleteLesson: (id: string, dto: TrainingReasonDto) =>
    http.post<void>(trainingLessonDelete(id), dto).then((r) => r.data),
  presignVideo: (lessonId: string, dto: VideoPresignDto) =>
    http.post<VideoPresignResult>(trainingLessonVideoPresign(lessonId), dto).then((r) => r.data),
  confirmVideo: (lessonId: string, dto: VideoConfirmDto) =>
    http.post<TrainingLesson>(trainingLessonVideoConfirm(lessonId), dto).then((r) => r.data),
  /** Единственный настоящий DELETE раздела: снять видео (объект в бакете остаётся). */
  clearVideo: (lessonId: string) =>
    http.delete<void>(trainingLessonVideo(lessonId)).then((r) => r.data),

  /* Вопросы (E15–E18) */
  questions: (lessonId: string) =>
    http.get<TrainingQuestionsResult>(trainingLessonQuestions(lessonId)).then((r) => r.data),
  createQuestion: (lessonId: string, dto: TrainingQuestionDto) =>
    http.post<TrainingQuestion>(trainingLessonQuestions(lessonId), dto).then((r) => r.data),
  /** Полная ЗАМЕНА вопроса (PUT), а не частичная правка. */
  replaceQuestion: (questionId: string, dto: TrainingQuestionDto) =>
    http.put<TrainingQuestion>(trainingQuestionById(questionId), dto).then((r) => r.data),
  deleteQuestion: (questionId: string, dto: TrainingReasonDto) =>
    http.post<void>(trainingQuestionDelete(questionId), dto).then((r) => r.data),
};
