import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { arrayMove } from '@dnd-kit/sortable';
import { toast } from 'sonner';
import {
  BookOpen,
  Eye,
  EyeOff,
  MoreVertical,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { FilterBar } from '@/components/data-table/FilterBar';
import { TableSkeleton } from '@/components/feedback/TableSkeleton';
import { ErrorState } from '@/components/feedback/ErrorState';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ConfirmDialog } from '@/components/feedback/ConfirmDialog';
import { Fab } from '@/components/adaptive/Fab';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { getRole, isAdmin } from '@/lib/scope';
import { toastApiError, toastServerError } from '@/lib/errors';
import { useAuthStore } from '@/features/auth/store';
import type { TrainingCourse, TrainingCourseStatus } from '@/api/training.api';
import { useCourseAction, useReorderCourses, useTrainingCourses } from './queries';
import {
  courseAudienceLabel,
  courseStatusLabel,
  courseStatusTone,
  MAX_COURSES,
} from './lib';
import { useFieldMode } from '@/features/settings/settingsQueries';
import { CourseFormDialog } from './CourseFormDialog';
import { SortableList } from './SortableList';
import { SortableCard } from './SortableCard';

/** Курсов на компанию максимум 50 — одна страница покрывает весь список (бэк капает limit на 100). */
const LIMIT = 100;

/* Sentinel «Все» в фильтре статуса (пустое значение Select не поддерживает). */
const STATUS_ALL = '__all__';

/** Открытый диалог над курсом. */
type CourseDialog =
  | { kind: 'create' }
  | { kind: 'edit'; course: TrainingCourse }
  | { kind: 'delete'; course: TrainingCourse }
  | null;

/**
 * A31 — «Обучение: курсы компании». Авторинг собственного обучения бизнес-процессам:
 * список курсов, порядок, публикация и удаление с основанием.
 *
 * Раздел admin-only (бэкенд отдаёт 403 supervisor/warehouse на всех 18 ручках авторинга).
 * Платформенного курса «Обучение приложению» здесь нет и быть не может — его ведёт
 * суперадмин, для компании он невидим.
 */
export function CoursesPage() {
  /* Режим компании (Wave 26): в `unified` аудитория не действует — бейдж не рисуем. */
  const { isUnified } = useFieldMode();
  const navigate = useNavigate();
  const role = getRole(useAuthStore((s) => s.user));
  const admin = isAdmin(role);
  const isDesktop = useMediaQuery('(min-width: 768px)');

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<TrainingCourseStatus | undefined>(undefined);
  const [dialog, setDialog] = useState<CourseDialog>(null);

  const params = useMemo(
    () => ({ page: 1, limit: LIMIT, ...(status ? { status } : {}) }),
    [status],
  );

  const { data, isLoading, isError, error, refetch, isFetching } = useTrainingCourses(
    params,
    admin,
  );
  const action = useCourseAction();
  const reorder = useReorderCourses();

  /* Локальный порядок — чтобы перетаскивание отзывалось мгновенно, до ответа PATCH'ей. */
  const [items, setItems] = useState<TrainingCourse[]>([]);
  useEffect(() => {
    setItems(data?.data ?? []);
  }, [data]);

  // Поиск по названию — клиентский: весь список компании (≤50) и так на одной странице.
  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter((c) => c.title.toLowerCase().includes(q));
  }, [items, search]);

  /* Порядок правим только на полном неотфильтрованном списке: иначе номера скрытых
     курсов перемешались бы с видимыми и результат оказался бы не тем, что видит глаз. */
  const sortable = !search.trim() && !status;
  const reorderBusy = reorder.isPending;

  function applyReorder(from: number, to: number) {
    const next = arrayMove(items, from, to);
    setItems(next);
    // PATCH'им только реально сдвинувшиеся курсы: у остальных `order` не изменился.
    const changed = next
      .map((c, i) => ({ id: c.id, order: i + 1 }))
      .filter((item, i) => next[i].order !== item.order);
    if (changed.length === 0) return;
    reorder.mutate(changed, {
      onError: (err) => {
        setItems(items);
        toastApiError(err);
      },
    });
  }

  async function runAction(vars: Parameters<typeof action.mutateAsync>[0], successMsg: string) {
    try {
      await action.mutateAsync(vars);
      toast.success(successMsg);
      setDialog(null);
    } catch (err) {
      toastServerError(err);
    }
  }

  if (!admin) {
    return (
      <div className="space-y-4">
        <h1 className="text-xl font-semibold sm:text-2xl">Обучение</h1>
        <EmptyState
          icon={BookOpen}
          title="Недостаточно прав"
          hint="Курсы компании ведёт администратор."
        />
      </div>
    );
  }

  // Фильтр статуса — серверный, поэтому `items` под ним держит лишь часть курсов компании
  // и считать по нему лимит нельзя: под «Черновиками» предупреждение исчезало бы при 50
  // курсах, а под «Опубликованными» появлялось бы раньше времени. Под фильтром молчим —
  // потолок всё равно стережёт бэкенд, и его текст теперь доходит до экрана.
  const atLimit = !status && items.length >= MAX_COURSES;

  function CourseActions({ course }: { course: TrainingCourse }) {
    return (
      <div onClick={(e) => e.stopPropagation()}>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="size-9" aria-label="Действия">
              <MoreVertical />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={() => navigate(`/training/courses/${course.id}`)}>
              <BookOpen aria-hidden="true" />
              Открыть уроки
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setDialog({ kind: 'edit', course })}>
              <Pencil aria-hidden="true" />
              Редактировать
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            {course.status === 'published' ? (
              <DropdownMenuItem
                onSelect={() =>
                  void runAction({ id: course.id, action: 'unpublish' }, 'Курс снят с публикации')
                }
              >
                <EyeOff aria-hidden="true" />
                Снять с публикации
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem
                onSelect={() =>
                  void runAction({ id: course.id, action: 'publish' }, 'Курс опубликован')
                }
              >
                <Eye aria-hidden="true" />
                Опубликовать
              </DropdownMenuItem>
            )}
            <DropdownMenuItem
              className="text-destructive focus:text-destructive"
              onSelect={() => setDialog({ kind: 'delete', course })}
            >
              <Trash2 aria-hidden="true" />
              Удалить
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="min-w-0 flex-1 text-xl font-semibold sm:text-2xl">Курсы компании</h1>
        {isDesktop && (
          <Button onClick={() => setDialog({ kind: 'create' })} disabled={atLimit}>
            <Plus />
            Создать курс
          </Button>
        )}
      </div>

      <p className="text-sm text-muted-foreground">
        Обучение бизнес-процессам вашей компании. ТП видит только опубликованные курсы;
        обязательное обучение приложению живёт отдельно и ведётся платформой.
      </p>

      <FilterBar
        search={search}
        onSearch={setSearch}
        searchPlaceholder="Поиск по названию курса"
        onReset={() => {
          setSearch('');
          setStatus(undefined);
        }}
      >
        <div className="space-y-1.5 md:w-52">
          <Label htmlFor="flt-course-status" className="md:sr-only">
            Статус
          </Label>
          <Select
            value={status ?? STATUS_ALL}
            onValueChange={(v) => setStatus(v === STATUS_ALL ? undefined : (v as TrainingCourseStatus))}
          >
            <SelectTrigger id="flt-course-status">
              <SelectValue placeholder="Статус" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={STATUS_ALL}>Все</SelectItem>
              <SelectItem value="published">Опубликованные</SelectItem>
              <SelectItem value="draft">Черновики</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </FilterBar>

      {atLimit && (
        <p className="rounded-lg border border-warning/40 bg-warning/10 p-3 text-sm text-warning">
          Достигнут лимит: не более {MAX_COURSES} курсов на компанию. Удалите ненужный курс,
          чтобы создать новый.
        </p>
      )}

      {isLoading ? (
        <TableSkeleton rows={6} cols={2} />
      ) : isError ? (
        <ErrorState error={error} onRetry={() => refetch()} />
      ) : visible.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title={items.length === 0 ? 'Курсов пока нет' : 'Ничего не найдено'}
          hint={
            items.length === 0
              ? 'Создайте первый курс — например «Работа с клиентом».'
              : 'Измените запрос или сбросьте фильтры.'
          }
          action={
            items.length === 0 ? (
              <Button onClick={() => setDialog({ kind: 'create' })}>
                <Plus />
                Создать курс
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div aria-busy={isFetching || reorderBusy} className="space-y-2">
          {!sortable && (
            <p className="text-xs text-muted-foreground">
              Порядок курсов меняется на полном списке — сбросьте поиск и фильтр статуса.
            </p>
          )}
          <SortableList ids={visible.map((c) => c.id)} onReorder={applyReorder}>
            {visible.map((course, index) => (
              <SortableCard
                key={course.id}
                id={course.id}
                index={index}
                total={visible.length}
                // `isFetching` тоже блокирует: после сброса фильтра список секунду держит
                // прошлые (отфильтрованные) данные, и перетаскивание в этом окне проставило
                // бы номера по подмножеству курсов, перемешав ленту.
                disabled={!sortable || reorderBusy || isFetching}
                itemLabel="курс"
                onMoveUp={() => applyReorder(index, index - 1)}
                onMoveDown={() => applyReorder(index, index + 1)}
                onOpen={() => navigate(`/training/courses/${course.id}`)}
                actions={<CourseActions course={course} />}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="min-w-0 truncate font-medium">{course.title}</span>
                  <Badge tone={courseStatusTone(course.status)}>
                    {courseStatusLabel(course.status)}
                  </Badge>
                  {!isUnified && courseAudienceLabel(course.audience) && (
                    <Badge tone="neutral">{courseAudienceLabel(course.audience)}</Badge>
                  )}
                </div>
                {course.description && (
                  <p className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">
                    {course.description}
                  </p>
                )}
                <p className="mt-1 text-xs tabular-nums text-muted-foreground">
                  Уроков: {course.lessonsCount}
                </p>
              </SortableCard>
            ))}
          </SortableList>
        </div>
      )}

      {!atLimit && <Fab label="Создать курс" onClick={() => setDialog({ kind: 'create' })} />}

      <CourseFormDialog
        open={dialog?.kind === 'create' || dialog?.kind === 'edit'}
        onOpenChange={(v) => !v && setDialog(null)}
        course={dialog?.kind === 'edit' ? dialog.course : null}
        onCreated={(id) => navigate(`/training/courses/${id}`)}
      />

      <ConfirmDialog
        open={dialog?.kind === 'delete'}
        onOpenChange={(v) => !v && setDialog(null)}
        title="Удалить курс?"
        // Удалять разрешено курс любого статуса, включая опубликованный, — предупреждаем
        // о каскаде: вместе с курсом уходят все его уроки и вопросы, отменить нельзя.
        description="Вместе с курсом будут удалены все его уроки и вопросы теста. Действие необратимо; основание попадёт в журнал аудита."
        confirmLabel="Удалить"
        destructive
        withReason
        reasonRequired
        reasonLabel="Основание"
        reasonPlaceholder="Например: курс устарел, заменён новым"
        loading={action.isPending}
        onConfirm={(reason) => {
          if (dialog?.kind !== 'delete') return;
          void runAction(
            { id: dialog.course.id, action: 'delete', reason: reason ?? '' },
            'Курс удалён',
          );
        }}
      />
    </div>
  );
}
