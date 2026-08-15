import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { ResponsiveDialog } from '@/components/adaptive/ResponsiveDialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { FieldError } from '@/components/ui/field-error';
import { applyFieldErrors, parseApiError, toastServerError } from '@/lib/errors';
import { useCreateLesson } from './queries';

const schema = z.object({
  title: z.string().trim().min(1, 'Введите название').max(255, 'Не длиннее 255 символов'),
});

type LessonForm = z.infer<typeof schema>;

interface LessonFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  courseId: string;
  /** Куда уйти после создания — обычно сразу в редактор нового урока. */
  onCreated?: (lessonId: string) => void;
}

/**
 * Создание урока внутри курса (A31 → A32). Здесь спрашиваем только название: текст,
 * видео и тест наполняются в редакторе урока, куда пользователь и попадает сразу после
 * создания. Урок создаётся включённым и уходит в конец списка (порядок — перетаскиванием).
 */
export function LessonFormDialog({
  open,
  onOpenChange,
  courseId,
  onCreated,
}: LessonFormDialogProps) {
  const createMutation = useCreateLesson(courseId);
  const busy = createMutation.isPending;

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<LessonForm>({ resolver: zodResolver(schema), defaultValues: { title: '' } });

  useEffect(() => {
    if (open) reset({ title: '' });
  }, [open, reset]);

  const onSubmit = handleSubmit(async (values) => {
    try {
      const created = await createMutation.mutateAsync({ title: values.title.trim() });
      toast.success('Урок создан');
      onOpenChange(false);
      if (created?.id) onCreated?.(created.id);
    } catch (err) {
      const apiError = parseApiError(err);
      const hadFieldErrors = applyFieldErrors(apiError.errors, setError, ['title']);
      // Лимит 100 уроков в курсе приходит как 422 VALIDATION с `errors: {title: …}` —
      // точная причина живёт только в `message`, поэтому тост нужен и тут.
      if (!hadFieldErrors || apiError.code === 'VALIDATION') toastServerError(err);
    }
  });

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(v) => {
        if (!busy) onOpenChange(v);
      }}
      title="Новый урок"
      description="Содержимое — текст, видео и тест — добавите в редакторе урока."
      contentClassName="sm:max-w-lg"
      footer={
        <>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
            Отмена
          </Button>
          <Button type="submit" form="lesson-form" loading={busy}>
            Создать
          </Button>
        </>
      }
    >
      <form id="lesson-form" onSubmit={onSubmit} noValidate className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="lesson-title">Название урока</Label>
          <Input
            id="lesson-title"
            placeholder="Например: Как зайти в точку"
            aria-invalid={Boolean(errors.title)}
            disabled={busy}
            {...register('title')}
          />
          <FieldError message={errors.title?.message} />
        </div>
      </form>
    </ResponsiveDialog>
  );
}
