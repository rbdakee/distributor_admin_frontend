import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  trainingApi,
  uploadVideoToBucket,
  type CreateTrainingCourseDto,
  type CreateTrainingLessonDto,
  type TrainingCourse,
  type TrainingCourseCard,
  type TrainingCoursesParams,
  type TrainingLesson,
  type TrainingQuestion,
  type TrainingQuestionDto,
  type TrainingQuestionsResult,
  type UpdateTrainingCourseDto,
  type UpdateTrainingLessonDto,
} from '@/api/training.api';
import type { Paginated } from '@/api/types';

/* ─────────────────────────── Ключи запросов ─────────────────────────── */

export const trainingKeys = {
  all: ['training'] as const,
  courses: (params?: TrainingCoursesParams) => [...trainingKeys.all, 'courses', params ?? {}] as const,
  course: (id: string) => [...trainingKeys.all, 'course', id] as const,
  lesson: (id: string) => [...trainingKeys.all, 'lesson', id] as const,
  questions: (lessonId: string) => [...trainingKeys.all, 'questions', lessonId] as const,
};

/* ─────────────────────────── Чтение ─────────────────────────── */

/**
 * A31 — список курсов компании (пагинация {data,hasNextPage}; фильтр статуса в params).
 * `enabled` — чтобы не бить в admin-only ручку из-под роли, которая гарантированно получит 403.
 */
export function useTrainingCourses(params?: TrainingCoursesParams, enabled = true) {
  return useQuery<Paginated<TrainingCourse>>({
    queryKey: trainingKeys.courses(params),
    queryFn: () => trainingApi.courses(params),
    enabled,
    placeholderData: (prev) => prev,
  });
}

/** A31 — карточка курса со всеми уроками (включая выключенные). */
export function useTrainingCourse(id: string | undefined) {
  return useQuery<TrainingCourseCard>({
    queryKey: trainingKeys.course(id ?? ''),
    queryFn: () => trainingApi.course(id as string),
    enabled: Boolean(id),
  });
}

/**
 * A32 — карточка урока. `staleTime: 0`: `video.url` — presigned-ссылка с TTL 15 минут,
 * держать её в кэше дольше, чем живёт сама ссылка, нельзя (плеер получит 403).
 */
export function useTrainingLesson(id: string | undefined) {
  return useQuery<TrainingLesson>({
    queryKey: trainingKeys.lesson(id ?? ''),
    queryFn: () => trainingApi.lesson(id as string),
    enabled: Boolean(id),
    staleTime: 0,
  });
}

/** A32 — вопросы теста урока (с `correctAnswer` — поверхность админская). */
export function useTrainingQuestions(lessonId: string | undefined) {
  return useQuery<TrainingQuestionsResult>({
    queryKey: trainingKeys.questions(lessonId ?? ''),
    queryFn: () => trainingApi.questions(lessonId as string),
    enabled: Boolean(lessonId),
  });
}

/* ─────────────────────────── Инвалидация ─────────────────────────── */

/**
 * Списки курсов + конкретный курс. Инвалидируем и список, и карточку: `lessonsCount`
 * и `order` в списке меняются от действий над уроками внутри курса.
 */
function useInvalidateCourses() {
  const qc = useQueryClient();
  return (courseId?: string) => {
    void qc.invalidateQueries({ queryKey: [...trainingKeys.all, 'courses'] });
    if (courseId) void qc.invalidateQueries({ queryKey: trainingKeys.course(courseId) });
  };
}

/* ─────────────────────────── Курсы: мутации ─────────────────────────── */

export function useCreateCourse() {
  const invalidate = useInvalidateCourses();
  return useMutation<TrainingCourseCard, unknown, CreateTrainingCourseDto>({
    mutationFn: (dto) => trainingApi.createCourse(dto),
    onSuccess: () => invalidate(),
  });
}

export function useUpdateCourse() {
  const invalidate = useInvalidateCourses();
  return useMutation<TrainingCourseCard, unknown, { id: string; dto: UpdateTrainingCourseDto }>({
    mutationFn: ({ id, dto }) => trainingApi.updateCourse(id, dto),
    onSuccess: (_data, { id }) => invalidate(id),
  });
}

/**
 * Публикация / снятие с публикации / удаление курса.
 * `delete` — опасное: `reason` обязателен (иначе 422 REASON_REQUIRED, курс жив),
 * CASCADE уносит уроки и их вопросы, статус курса значения не имеет.
 */
type CourseActionVars =
  | { id: string; action: 'publish' | 'unpublish' }
  | { id: string; action: 'delete'; reason: string };

export function useCourseAction() {
  const invalidate = useInvalidateCourses();
  return useMutation<unknown, unknown, CourseActionVars>({
    mutationFn: (vars) => {
      switch (vars.action) {
        case 'publish':
          return trainingApi.publishCourse(vars.id);
        case 'unpublish':
          return trainingApi.unpublishCourse(vars.id);
        case 'delete':
          return trainingApi.deleteCourse(vars.id, { reason: vars.reason });
      }
    },
    onSuccess: (_data, vars) => invalidate(vars.action === 'delete' ? undefined : vars.id),
  });
}

/**
 * Пересохранение порядка после перетаскивания (курсы и уроки — одинаково).
 *
 * Отдельной batch-ручки у бэкенда нет, `order` живёт в обычном PATCH — поэтому шлём по
 * запросу на КАЖДЫЙ реально сдвинувшийся элемент, последовательно (порядок применения
 * важен, параллельные PATCH дали бы гонку за одни и те же номера).
 */
type ReorderItem = { id: string; order: number };

export function useReorderCourses() {
  const invalidate = useInvalidateCourses();
  return useMutation<void, unknown, ReorderItem[]>({
    mutationFn: async (items) => {
      for (const item of items) {
        await trainingApi.updateCourse(item.id, { order: item.order });
      }
    },
    onSuccess: () => invalidate(),
    // Падение на середине цепочки оставляет ЧАСТЬ номеров уже переписанной. Локального
    // отката экрана мало — он покажет исходный порядок, которого на сервере уже нет;
    // перечитываем и показываем фактическое состояние.
    onError: () => invalidate(),
  });
}

export function useReorderLessons(courseId: string) {
  const invalidate = useInvalidateCourses();
  return useMutation<void, unknown, ReorderItem[]>({
    mutationFn: async (items) => {
      for (const item of items) {
        await trainingApi.updateLesson(item.id, { order: item.order });
      }
    },
    onSuccess: () => invalidate(courseId),
    // См. useReorderCourses: после частичного применения экран обязан показать сервер.
    onError: () => invalidate(courseId),
  });
}

/* ─────────────────────────── Уроки: мутации ─────────────────────────── */

export function useCreateLesson(courseId: string) {
  const invalidate = useInvalidateCourses();
  return useMutation<TrainingLesson, unknown, CreateTrainingLessonDto>({
    mutationFn: (dto) => trainingApi.createLesson(courseId, dto),
    onSuccess: () => invalidate(courseId),
  });
}

export function useUpdateLesson(courseId?: string) {
  const qc = useQueryClient();
  const invalidate = useInvalidateCourses();
  return useMutation<TrainingLesson, unknown, { id: string; dto: UpdateTrainingLessonDto }>({
    mutationFn: ({ id, dto }) => trainingApi.updateLesson(id, dto),
    onSuccess: (data) => {
      qc.setQueryData(trainingKeys.lesson(data.id), data);
      invalidate(courseId ?? data.courseId);
    },
  });
}

export function useDeleteLesson(courseId: string) {
  const qc = useQueryClient();
  const invalidate = useInvalidateCourses();
  return useMutation<void, unknown, { id: string; reason: string }>({
    mutationFn: ({ id, reason }) => trainingApi.deleteLesson(id, { reason }),
    onSuccess: (_data, { id }) => {
      // Кэш удалённого урока выбрасываем: иначе «назад» на /training/lessons/:id
      // отрисует несуществующий урок из кэша и только потом сменится на 404.
      qc.removeQueries({ queryKey: trainingKeys.lesson(id) });
      qc.removeQueries({ queryKey: trainingKeys.questions(id) });
      invalidate(courseId);
    },
  });
}

/* ─────────────────────────── Видео урока ─────────────────────────── */

/**
 * Заливка видео в три шага: presign → PUT прямо в бакет → confirm.
 *
 * Прогресс отдаём колбэком: `PUT` идёт мимо нашего бэкенда, и только у него есть
 * реальные проценты. На фазе 2 сервер перепроверяет ФАКТИЧЕСКИЕ размер и MIME — заявленные
 * на presign значения могут не совпасть с реальностью, и тогда побеждает факт (413/422).
 */
export function useUploadLessonVideo(courseId?: string) {
  const qc = useQueryClient();
  const invalidate = useInvalidateCourses();
  return useMutation<
    TrainingLesson,
    unknown,
    { lessonId: string; file: File; durationSec?: number; onProgress?: (p: number) => void }
  >({
    mutationFn: async ({ lessonId, file, durationSec, onProgress }) => {
      const presigned = await trainingApi.presignVideo(lessonId, {
        fileName: file.name,
        contentType: file.type || 'video/mp4',
        sizeBytes: file.size,
      });
      await uploadVideoToBucket(presigned.putUrl, file, onProgress);
      return trainingApi.confirmVideo(lessonId, {
        key: presigned.key,
        videoDurationSec: durationSec,
      });
    },
    onSuccess: (data) => {
      qc.setQueryData(trainingKeys.lesson(data.id), data);
      invalidate(courseId ?? data.courseId);
    },
  });
}

export function useClearLessonVideo(courseId?: string) {
  const qc = useQueryClient();
  const invalidate = useInvalidateCourses();
  return useMutation<void, unknown, { lessonId: string }>({
    mutationFn: ({ lessonId }) => trainingApi.clearVideo(lessonId),
    onSuccess: (_data, { lessonId }) => {
      void qc.invalidateQueries({ queryKey: trainingKeys.lesson(lessonId) });
      if (courseId) invalidate(courseId);
    },
  });
}

/* ─────────────────────────── Вопросы теста ─────────────────────────── */

/**
 * Создание / полная замена / удаление вопроса. `replace` — это PUT: тело несёт вопрос
 * целиком, частичной правки у ручки нет. Удаление опасное — с обязательным `reason`.
 */
type QuestionVars =
  | { action: 'create'; lessonId: string; dto: TrainingQuestionDto }
  | { action: 'replace'; questionId: string; dto: TrainingQuestionDto }
  | { action: 'delete'; questionId: string; reason: string };

export function useQuestionAction(lessonId: string) {
  const qc = useQueryClient();
  return useMutation<TrainingQuestion | void, unknown, QuestionVars>({
    mutationFn: (vars) => {
      switch (vars.action) {
        case 'create':
          return trainingApi.createQuestion(vars.lessonId, vars.dto);
        case 'replace':
          return trainingApi.replaceQuestion(vars.questionId, vars.dto);
        case 'delete':
          return trainingApi.deleteQuestion(vars.questionId, { reason: vars.reason });
      }
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: trainingKeys.questions(lessonId) });
      // `questionsCount` живёт в карточке урока и в строке урока внутри курса.
      void qc.invalidateQueries({ queryKey: trainingKeys.lesson(lessonId) });
      void qc.invalidateQueries({ queryKey: [...trainingKeys.all, 'course'] });
    },
  });
}
