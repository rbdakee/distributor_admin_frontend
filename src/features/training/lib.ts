import type {
  TrainingCourseAudience,
  TrainingCourseStatus,
  TrainingLessonVideo,
} from '@/api/training.api';

/* ─────────────────────────── Курс: статус ─────────────────────────── */

/** Подпись статуса курса для UI (слова владельца: «черновик» / «опубликован»). */
export function courseStatusLabel(status: TrainingCourseStatus): string {
  return status === 'published' ? 'Опубликован' : 'Черновик';
}

/** Тон бейджа статуса: опубликованный курс виден ТП, черновик — нет. */
export function courseStatusTone(status: TrainingCourseStatus): 'success' | 'neutral' {
  return status === 'published' ? 'success' : 'neutral';
}

/* ─────────────────────────── Курс: аудитория ─────────────────────────── */

/**
 * Подпись аудитории курса (Wave 26, D89). `all` подписи в UI не получает: «Всем» —
 * это дефолт, и рисовать его бейджем рядом с каждым курсом только шумит.
 */
export function courseAudienceLabel(audience: TrainingCourseAudience | undefined): string | null {
  if (audience === 'expeditor') return 'Экспедиторам';
  if (audience === 'preseller') return 'Преселлерам';
  return null;
}

/* ─────────────────────────── Лимиты контента (ADR D73) ───────────────────────────
 * Числа продублированы здесь только ради превентивной подсказки в UI: авторитет —
 * бэкенд, он же отвергает превышение (`422 VALIDATION` с точным русским сообщением).
 */

/** Не более 50 курсов на компанию. */
export const MAX_COURSES = 50;
/** Не более 100 уроков в курсе. */
export const MAX_LESSONS = 100;

/* ─────────────────────────── Видео урока ─────────────────────────── */

/** Единственный допустимый MIME видео. */
export const VIDEO_MIME = 'video/mp4';
/** Потолок размера ролика — 200 МБ. */
export const VIDEO_MAX_BYTES = 200 * 1024 * 1024;

/**
 * Проверка файла ДО presign: те же два правила, что и на бэкенде (413 FILE_TOO_LARGE /
 * 422 UNSUPPORTED_CONTENT_TYPE). Возвращает текст ошибки либо `null`, если файл годится.
 * Это удобство, а не защита: на фазе 2 сервер перепроверяет ФАКТИЧЕСКИЕ размер и MIME.
 */
export function validateVideoFile(file: File): string | null {
  if (file.type && file.type !== VIDEO_MIME) return 'Поддерживается только видео в формате MP4';
  if (file.size > VIDEO_MAX_BYTES) return 'Файл больше 200 МБ';
  return null;
}

/**
 * Длительность ролика в секундах — читаем в браузере, чтобы отдать её в `confirm`.
 * Не критично: если метаданные не прочитались, отправим `undefined` и поле останется пустым.
 */
export function readVideoDuration(file: File): Promise<number | undefined> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'metadata';
    const done = (value?: number) => {
      URL.revokeObjectURL(url);
      resolve(value);
    };
    video.onloadedmetadata = () =>
      done(Number.isFinite(video.duration) ? Math.round(video.duration) : undefined);
    video.onerror = () => done(undefined);
    video.src = url;
  });
}

/** Человекочитаемый размер из строки байт (`sizeBytes` приходит строкой — bigint у бэкенда). */
export function formatBytes(sizeBytes: string | null | undefined): string {
  const n = Number(sizeBytes);
  if (!Number.isFinite(n) || n <= 0) return '—';
  const mb = n / (1024 * 1024);
  return mb >= 1 ? `${mb.toFixed(1)} МБ` : `${Math.max(1, Math.round(n / 1024))} КБ`;
}

/** Длительность `95` → `1:35`. */
export function formatDuration(sec: number | null | undefined): string {
  if (!sec || sec <= 0) return '—';
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

/**
 * Истекла ли presigned-ссылка на видео (TTL 15 минут).
 *
 * Ссылка выдаётся на чтение карточки урока, поэтому у долго открытой вкладки она протухает
 * ещё до нажатия play. Запас в 30 секунд — чтобы не начать воспроизведение за миг до смерти
 * ссылки и не получить 403 от хранилища.
 */
export function isVideoUrlExpired(video: TrainingLessonVideo | null | undefined): boolean {
  if (!video?.urlExpiresAt) return false;
  const expires = Date.parse(video.urlExpiresAt);
  if (Number.isNaN(expires)) return false;
  return expires - Date.now() <= 30_000;
}

/* ─────────────────────────── Вопросы теста ─────────────────────────── */

/** Ключи вариантов ответа: `a`, `b`, `c`, … — ключ хранится, текст показывается. */
export function optionKeyAt(index: number): string {
  return String.fromCharCode(97 + index);
}

/** Черновик варианта в форме вопроса. */
export interface OptionDraft {
  key: string;
  text: string;
}

/**
 * Ключ для нового варианта: первая свободная буква. Ключи существующих вариантов не
 * переиздаём — на них ссылается `correct`, и переименование сломало бы верный ответ.
 */
export function nextOptionKey(options: OptionDraft[]): string {
  const used = new Set(options.map((o) => o.key));
  for (let i = 0; i < 26; i += 1) {
    const key = optionKeyAt(i);
    if (!used.has(key)) return key;
  }
  return `o${options.length + 1}`;
}

/** Две пустые строки — минимальный осмысленный тест (один правильный, один неправильный). */
export function emptyOptions(): OptionDraft[] {
  return [
    { key: optionKeyAt(0), text: '' },
    { key: optionKeyAt(1), text: '' },
  ];
}

/**
 * Проверка черновика вопроса перед отправкой. Дублирует доменные правила бэкенда
 * (`correct` обязан входить в ключи `options[]`), чтобы не ловить 422 на очевидном.
 */
export function validateQuestionDraft(
  text: string,
  options: OptionDraft[],
  correct: string,
): string | null {
  if (!text.trim()) return 'Введите формулировку вопроса';
  const filled = options.filter((o) => o.text.trim());
  if (filled.length < 2) return 'Нужно минимум два варианта ответа';
  if (!correct || !filled.some((o) => o.key === correct)) return 'Отметьте верный вариант';
  return null;
}
