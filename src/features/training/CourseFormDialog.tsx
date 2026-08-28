import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { ResponsiveDialog } from '@/components/adaptive/ResponsiveDialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { FieldError } from '@/components/ui/field-error';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { applyFieldErrors, parseApiError, toastServerError } from '@/lib/errors';
import type { TrainingCourse } from '@/api/training.api';
import { useFieldMode } from '@/features/settings/settingsQueries';
import { useCreateCourse, useUpdateCourse } from './queries';

const schema = z.object({
  title: z.string().trim().min(1, 'Введите название').max(255, 'Не длиннее 255 символов'),
  description: z.string().trim().max(2000, 'Не длиннее 2000 символов'),
  // Аудитория (Wave 26, D89): «сброс к всем» — это значение 'all', а не null.
  audience: z.enum(['all', 'expeditor', 'preseller']),
});

type CourseForm = z.infer<typeof schema>;

interface CourseFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Редактируемый курс; `null`/отсутствует — создание нового. */
  course?: TrainingCourse | null;
  /** Куда перейти после создания (обычно — в карточку курса). */
  onCreated?: (courseId: string) => void;
}

/**
 * A31 — создание и правка курса компании.
 *
 * Статус здесь не редактируется: новый курс всегда создаётся черновиком, а публикация —
 * отдельное действие (`publish`/`unpublish`). Пустое описание при правке шлём как `null` —
 * это легальный сброс поля; у `title` сброса не существует (колонка NOT NULL → 422).
 * Порядок курса задаётся перетаскиванием в списке, не полем формы.
 */
export function CourseFormDialog({
  open,
  onOpenChange,
  course,
  onCreated,
}: CourseFormDialogProps) {
  const isEdit = Boolean(course);
  const createMutation = useCreateCourse();
  const updateMutation = useUpdateCourse();
  const busy = createMutation.isPending || updateMutation.isPending;

  const {
    register,
    handleSubmit,
    control,
    reset,
    setError,
    formState: { errors },
  } = useForm<CourseForm>({
    resolver: zodResolver(schema),
    defaultValues: { title: '', description: '', audience: 'all' },
  });

  /* Режим компании (Wave 26): в `unified` аудитория не фильтрует ничего — поле прячем
   * и ключ не шлём, чтобы возврат в `split` сохранил выбранное значение. */
  const { isUnified } = useFieldMode();

  useEffect(() => {
    if (!open) return;
    reset({
      title: course?.title ?? '',
      description: course?.description ?? '',
      audience: course?.audience ?? 'all',
    });
  }, [open, course, reset]);

  const onSubmit = handleSubmit(async (values) => {
    const title = values.title.trim();
    const description = values.description.trim();
    try {
      if (isEdit && course) {
        await updateMutation.mutateAsync({
          id: course.id,
          // `null` — осознанный сброс описания (в отличие от «ключ не передан»).
          dto: {
            title,
            description: description || null,
            ...(isUnified ? {} : { audience: values.audience }),
          },
        });
        toast.success('Курс обновлён');
        onOpenChange(false);
        return;
      }
      const created = await createMutation.mutateAsync({
        title,
        ...(description ? { description } : {}),
        ...(isUnified ? {} : { audience: values.audience }),
      });
      toast.success('Курс создан — он в черновиках, ТП его пока не видит');
      onOpenChange(false);
      if (created?.id) onCreated?.(created.id);
    } catch (err) {
      const apiError = parseApiError(err);
      const hadFieldErrors = applyFieldErrors(apiError.errors, setError, [
        'title',
        'description',
        'audience',
      ]);
      // Лимит 50 курсов приходит как 422 VALIDATION — показываем ТЕКСТ БЭКЕНДА,
      // словарный «Действие недоступно в текущем статусе» здесь ничего не объясняет.
      // Тост нужен и когда полевая ошибка применилась: у лимита бэкенд кладёт
      // `errors: {title: 'VALIDATION'}`, и точная причина живёт только в `message`.
      if (!hadFieldErrors || apiError.code === 'VALIDATION') toastServerError(err);
    }
  });

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(v) => {
        if (!busy) onOpenChange(v);
      }}
      title={isEdit ? 'Редактировать курс' : 'Новый курс'}
      description={
        isEdit
          ? 'Правки видны ТП сразу; прогресс обучения при этом не сбрасывается.'
          : 'Курс создаётся черновиком — опубликуете, когда наполните уроками.'
      }
      contentClassName="max-h-[85vh] overflow-y-auto sm:max-w-lg"
      footer={
        <>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
            Отмена
          </Button>
          <Button type="submit" form="course-form" loading={busy}>
            {isEdit ? 'Сохранить' : 'Создать'}
          </Button>
        </>
      }
    >
      <form id="course-form" onSubmit={onSubmit} noValidate className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="course-title">Название</Label>
          <Input
            id="course-title"
            placeholder="Например: Работа с клиентом"
            aria-invalid={Boolean(errors.title)}
            disabled={busy}
            {...register('title')}
          />
          <FieldError message={errors.title?.message} />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="course-description">Описание</Label>
          <Textarea
            id="course-description"
            placeholder="Коротко: чему учит курс"
            aria-invalid={Boolean(errors.description)}
            disabled={busy}
            {...register('description')}
          />
          <FieldError message={errors.description?.message} />
        </div>

        {!isUnified && (
          <div className="space-y-1.5">
            <Label htmlFor="course-audience">Аудитория</Label>
            <Controller
              control={control}
              name="audience"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange} disabled={busy}>
                  <SelectTrigger id="course-audience" aria-invalid={Boolean(errors.audience)}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Всем</SelectItem>
                    <SelectItem value="expeditor">Экспедиторам</SelectItem>
                    <SelectItem value="preseller">Преселлерам</SelectItem>
                  </SelectContent>
                </Select>
              )}
            />
            <FieldError message={errors.audience?.message} />
            <p className="text-xs text-muted-foreground">
              Кому курс виден в мобильной ленте. Смена аудитории прогресс обучения не стирает.
            </p>
          </div>
        )}
      </form>
    </ResponsiveDialog>
  );
}
