import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { arrayMove } from '@dnd-kit/sortable';
import { toast } from 'sonner';
import {
  ArrowLeft,
  Eye,
  EyeOff,
  FileText,
  HelpCircle,
  Pencil,
  Plus,
  Trash2,
  Video,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { TableSkeleton } from '@/components/feedback/TableSkeleton';
import { ErrorState } from '@/components/feedback/ErrorState';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ConfirmDialog } from '@/components/feedback/ConfirmDialog';
import { Fab } from '@/components/adaptive/Fab';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { getRole, isAdmin } from '@/lib/scope';
import { toastApiError, toastServerError } from '@/lib/errors';
import { useAuthStore } from '@/features/auth/store';
import type { TrainingCourseLesson } from '@/api/training.api';
import {
  useCourseAction,
  useDeleteLesson,
  useReorderLessons,
  useTrainingCourse,
  useUpdateLesson,
} from './queries';
import {
  courseAudienceLabel,
  courseStatusLabel,
  courseStatusTone,
  MAX_LESSONS,
} from './lib';
import { useFieldMode } from '@/features/settings/settingsQueries';
import { CourseFormDialog } from './CourseFormDialog';
import { LessonFormDialog } from './LessonFormDialog';
import { SortableList } from './SortableList';
import { SortableCard } from './SortableCard';

/** Открытый диалог на экране курса. */
type CourseDetailDialog =
  | { kind: 'editCourse' }
  | { kind: 'createLesson' }
  | { kind: 'deleteLesson'; lesson: TrainingCourseLesson }
  | null;

/**
 * A31 — карточка курса: шапка курса (статус, публикация, правка, удаление) и список его
 * уроков с порядком, быстрым включением/выключением и переходом в редактор урока (A32).
 *
 * Список несёт ВСЕ уроки курса, включая выключенные (`enabled=false`): выключенный урок ТП
 * не видит, но автор должен видеть — иначе урок пропадает без следа.
 */
export function CourseDetailPage() {
  /* Режим компании (Wave 26): в `unified` аудитория не действует — бейдж не рисуем. */
  const { isUnified } = useFieldMode();
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const role = getRole(useAuthStore((s) => s.user));
  const admin = isAdmin(role);
  const isDesktop = useMediaQuery('(min-width: 768px)');

  const { data, isLoading, isError, error, refetch } = useTrainingCourse(admin ? id : undefined);
  const action = useCourseAction();
  const reorder = useReorderLessons(id ?? '');
  const updateLesson = useUpdateLesson(id);
  const deleteLesson = useDeleteLesson(id ?? '');

  const [dialog, setDialog] = useState<CourseDetailDialog>(null);

  /* Локальный порядок уроков — мгновенный отклик на перетаскивание. */
  const [items, setItems] = useState<TrainingCourseLesson[]>([]);
  useEffect(() => {
    setItems(data?.lessons ?? []);
  }, [data]);

  const reorderBusy = reorder.isPending;
  const atLimit = items.length >= MAX_LESSONS;

  const course = data;
  const courseHeader = useMemo(
    () => (course ? { id: course.id, title: course.title, description: course.description } : null),
    [course],
  );

  function applyReorder(from: number, to: number) {
    const next = arrayMove(items, from, to);
    setItems(next);
    const changed = next
      .map((l, i) => ({ id: l.id, order: i + 1 }))
      .filter((item, i) => next[i].order !== item.order);
    if (changed.length === 0) return;
    reorder.mutate(changed, {
      onError: (err) => {
        setItems(items);
        toastApiError(err);
      },
    });
  }

  async function toggleEnabled(lesson: TrainingCourseLesson, enabled: boolean) {
    try {
      await updateLesson.mutateAsync({ id: lesson.id, dto: { enabled } });
      toast.success(enabled ? 'Урок включён' : 'Урок выключен — ТП его не увидит');
    } catch (err) {
      toastServerError(err);
    }
  }

  if (!admin) {
    return (
      <EmptyState
        icon={FileText}
        title="Недостаточно прав"
        hint="Курсы компании ведёт администратор."
      />
    );
  }

  if (isLoading) return <TableSkeleton rows={6} cols={2} />;
  if (isError || !course || !courseHeader) {
    return <ErrorState error={error} onRetry={() => refetch()} />;
  }

  return (
    <div className="space-y-4">
      {/* Шапка курса */}
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="ghost" size="icon" onClick={() => navigate('/training')} aria-label="Назад">
          <ArrowLeft />
        </Button>
        <h1 className="min-w-0 flex-1 truncate text-xl font-semibold sm:text-2xl">
          {course.title}
        </h1>
        <Badge tone={courseStatusTone(course.status)}>{courseStatusLabel(course.status)}</Badge>
        {!isUnified && courseAudienceLabel(course.audience) && (
          <Badge tone="neutral">{courseAudienceLabel(course.audience)}</Badge>
        )}
      </div>

      {course.description && (
        <p className="text-sm text-muted-foreground">{course.description}</p>
      )}

      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={() => setDialog({ kind: 'editCourse' })}>
          <Pencil />
          Редактировать курс
        </Button>
        {course.status === 'published' ? (
          <Button
            variant="outline"
            size="sm"
            loading={action.isPending}
            onClick={() =>
              void action
                .mutateAsync({ id: course.id, action: 'unpublish' })
                .then(() => toast.success('Курс снят с публикации'))
                .catch(toastServerError)
            }
          >
            <EyeOff />
            Снять с публикации
          </Button>
        ) : (
          <Button
            variant="outline"
            size="sm"
            loading={action.isPending}
            onClick={() =>
              void action
                .mutateAsync({ id: course.id, action: 'publish' })
                .then(() => toast.success('Курс опубликован — ТП увидит его в приложении'))
                .catch(toastServerError)
            }
          >
            <Eye />
            Опубликовать
          </Button>
        )}
        {isDesktop && (
          <Button size="sm" onClick={() => setDialog({ kind: 'createLesson' })} disabled={atLimit}>
            <Plus />
            Добавить урок
          </Button>
        )}
      </div>

      {course.status === 'draft' && (
        <p className="rounded-lg border border-dashed p-3 text-sm text-muted-foreground">
          Курс в черновике — ТП его не видит. Опубликуйте, когда уроки будут готовы.
        </p>
      )}

      {atLimit && (
        <p className="rounded-lg border border-warning/40 bg-warning/10 p-3 text-sm text-warning">
          Достигнут лимит: не более {MAX_LESSONS} уроков в курсе.
        </p>
      )}

      {/* Уроки */}
      <section className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold">Уроки</h2>
          <span className="text-xs tabular-nums text-muted-foreground">{items.length}</span>
        </div>

        {items.length === 0 ? (
          <EmptyState
            icon={FileText}
            title="В курсе пока нет уроков"
            hint="Добавьте первый урок — текст, видео и тест настраиваются внутри."
            action={
              <Button onClick={() => setDialog({ kind: 'createLesson' })}>
                <Plus />
                Добавить урок
              </Button>
            }
          />
        ) : (
          <div aria-busy={reorderBusy}>
            <SortableList ids={items.map((l) => l.id)} onReorder={applyReorder}>
              {items.map((lesson, index) => (
                <SortableCard
                  key={lesson.id}
                  id={lesson.id}
                  index={index}
                  total={items.length}
                  disabled={reorderBusy}
                  itemLabel="урок"
                  onMoveUp={() => applyReorder(index, index - 1)}
                  onMoveDown={() => applyReorder(index, index + 1)}
                  onOpen={() => navigate(`/training/lessons/${lesson.id}`)}
                  actions={
                    <div onClick={(e) => e.stopPropagation()} className="flex items-center gap-1">
                      <Switch
                        checked={lesson.enabled}
                        onCheckedChange={(v) => void toggleEnabled(lesson, Boolean(v))}
                        disabled={updateLesson.isPending}
                        aria-label={lesson.enabled ? 'Выключить урок' : 'Включить урок'}
                      />
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-9 text-muted-foreground hover:text-destructive"
                        aria-label="Удалить урок"
                        onClick={() => setDialog({ kind: 'deleteLesson', lesson })}
                      >
                        <Trash2 />
                      </Button>
                    </div>
                  }
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="min-w-0 truncate font-medium">{lesson.title}</span>
                    {!lesson.enabled && <Badge tone="neutral">Выключен</Badge>}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                    {lesson.hasVideo && (
                      <span className="inline-flex items-center gap-1">
                        <Video className="size-3.5" aria-hidden="true" />
                        Видео
                      </span>
                    )}
                    {lesson.hasText && (
                      <span className="inline-flex items-center gap-1">
                        <FileText className="size-3.5" aria-hidden="true" />
                        Текст
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <HelpCircle className="size-3.5" aria-hidden="true" />
                      Вопросов: {lesson.questionsCount}
                    </span>
                  </div>
                </SortableCard>
              ))}
            </SortableList>
          </div>
        )}
      </section>

      {!atLimit && (
        <Fab label="Добавить урок" onClick={() => setDialog({ kind: 'createLesson' })} />
      )}

      <CourseFormDialog
        open={dialog?.kind === 'editCourse'}
        onOpenChange={(v) => !v && setDialog(null)}
        course={course}
      />

      <LessonFormDialog
        open={dialog?.kind === 'createLesson'}
        onOpenChange={(v) => !v && setDialog(null)}
        courseId={course.id}
        onCreated={(lessonId) => navigate(`/training/lessons/${lessonId}`)}
      />

      <ConfirmDialog
        open={dialog?.kind === 'deleteLesson'}
        onOpenChange={(v) => !v && setDialog(null)}
        title="Удалить урок?"
        description="Вместе с уроком будут удалены его вопросы теста. Действие необратимо; основание попадёт в журнал аудита."
        confirmLabel="Удалить"
        destructive
        withReason
        reasonRequired
        reasonLabel="Основание"
        reasonPlaceholder="Например: урок устарел"
        loading={deleteLesson.isPending}
        onConfirm={(reason) => {
          if (dialog?.kind !== 'deleteLesson') return;
          void deleteLesson
            .mutateAsync({ id: dialog.lesson.id, reason: reason ?? '' })
            .then(() => {
              toast.success('Урок удалён');
              setDialog(null);
            })
            .catch(toastServerError);
        }}
      />
    </div>
  );
}
