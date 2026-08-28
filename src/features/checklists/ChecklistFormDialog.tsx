import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { FieldError } from '@/components/ui/field-error';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ResponsiveDialog } from '@/components/adaptive/ResponsiveDialog';
import { applyFieldErrors, parseApiError, toastApiError } from '@/lib/errors';
import type {
  AssignmentScope,
  Checklist,
  CreateChecklistDto,
  UpdateChecklistDto,
} from '@/api/checklists.api';
import { useCreateChecklist, useUpdateChecklist } from './queries';
import {
  ASSIGNMENT_SCOPES,
  assignmentScopeLabel,
  draftToField,
  emptyFieldDraft,
  isUuid,
  photoTypesErrorText,
  scopeNeedsRef,
  validateDrafts,
  type FieldDraft,
} from './lib';
import { ChecklistEditor } from './ChecklistEditor';

/* ─────────────────────────── Схема заголовка ─────────────────────────── */

const SCOPE_VALUES = ASSIGNMENT_SCOPES as readonly [AssignmentScope, ...AssignmentScope[]];

/** Каждый визит (0/1) vs раз в N дней. */
const headerSchema = z
  .object({
    title: z.string().trim().min(1, 'Введите название'),
    scope: z.enum(SCOPE_VALUES),
    refId: z.string().trim(),
  })
  .superRefine((v, ctx) => {
    if (scopeNeedsRef(v.scope)) {
      if (!v.refId) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['refId'], message: 'Укажите идентификатор' });
      } else if (!isUuid(v.refId)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['refId'], message: 'Некорректный UUID' });
      }
    }
  });

type HeaderForm = z.infer<typeof headerSchema>;

/** Поля формы, на которые допустимо сажать серверные полевые ошибки (см. applyFieldErrors). */
const HEADER_FIELDS = ['title', 'refId'] as const;

function toFormValues(checklist?: Checklist | null): HeaderForm {
  return {
    title: checklist?.title ?? '',
    scope: checklist?.assignmentScope ?? 'all',
    refId: checklist?.assignmentRefId ?? '',
  };
}

interface ChecklistFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /**
   * Режим:
   * - `create` (по умолчанию): создаёт чек-лист целиком (заголовок + версия 1).
   * - `edit`: правит ТОЛЬКО заголовок (title/assignment/archived), без вопросов.
   */
  mode?: 'create' | 'edit';
  /** Редактируемый чек-лист (для `mode==='edit'`). */
  checklist?: Checklist | null;
}

/**
 * A27 — создание чек-листа (полное) или правка заголовка (slim).
 * В create-режиме внутри есть ChecklistEditor (вопросы + типы фото);
 * в edit-режиме правится только заголовок — содержимое версии меняется отдельно
 * (NewVersionDialog), чтобы прежние версии оставались иммутабельными.
 */
export function ChecklistFormDialog({
  open,
  onOpenChange,
  mode = 'create',
  checklist,
}: ChecklistFormDialogProps) {
  const isEdit = mode === 'edit';
  const navigate = useNavigate();
  const createMutation = useCreateChecklist();
  const updateMutation = useUpdateChecklist();

  const {
    control,
    register,
    handleSubmit,
    reset,
    watch,
    setError,
    formState: { errors },
  } = useForm<HeaderForm>({
    resolver: zodResolver(headerSchema),
    defaultValues: toFormValues(checklist),
  });

  // Содержимое версии 1 (только create-режим).
  const [drafts, setDrafts] = useState<FieldDraft[]>(() => [emptyFieldDraft()]);
  const [photoTypes, setPhotoTypes] = useState<string[]>([]);

  useEffect(() => {
    if (!open) return;
    reset(toFormValues(checklist));
    if (!isEdit) {
      setDrafts([emptyFieldDraft()]);
      setPhotoTypes([]);
    }
  }, [open, checklist, isEdit, reset]);

  const scope = watch('scope');
  const needsRef = scopeNeedsRef(scope);

  const busy = createMutation.isPending || updateMutation.isPending;

  const draftErrors = useMemo(() => (isEdit ? [] : validateDrafts(drafts)), [isEdit, drafts]);

  const onSubmit = handleSubmit(async (values) => {
    const refId = needsRef ? values.refId.trim() : null;

    try {
      if (isEdit && checklist) {
        // Назначение шлём вложенным объектом — плоские поля бэкенд срезает (BACKEND_RESPONSE §3).
        const dto: UpdateChecklistDto = {
          title: values.title.trim(),
          assignment: { scope: values.scope, refId },
        };
        await updateMutation.mutateAsync({ id: checklist.id, dto });
        toast.success('Чек-лист обновлён');
        onOpenChange(false);
        return;
      }

      // Create: сначала валидируем содержимое версии.
      if (draftErrors.length > 0) {
        toast.error(draftErrors[0]);
        return;
      }
      const dto: CreateChecklistDto = {
        title: values.title.trim(),
        fields: drafts.map(draftToField),
        photoTypes,
        // TODO(P2): подменить ручной ввод refId на пикер сущности (группа/точка/тип визита).
        assignment: { scope: values.scope, refId },
      };
      const created = await createMutation.mutateAsync(dto);
      toast.success('Чек-лист создан');
      onOpenChange(false);
      if (created?.id) navigate(`/checklists/${created.id}`);
    } catch (err) {
      const apiError = parseApiError(err);
      // Отказ по типам фото (W25, D80) — полевая 422 с `code: null`: причина лежит ТОЛЬКО
      // в `errors.photoTypes`, поля формы под неё нет (типы живут в ChecklistEditor).
      const photoTypesMessage = photoTypesErrorText(apiError.errors);
      if (photoTypesMessage) {
        toast.error(photoTypesMessage);
        return;
      }
      // Список полей обязателен: без него ключи не из формы (`fields`, `photoTypes`)
      // садятся в никуда, а тост не показывается — кнопка молча не делает ничего.
      const hadFieldErrors = applyFieldErrors(apiError.errors, setError, HEADER_FIELDS);
      if (!hadFieldErrors) toastApiError(err);
    }
  });

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(v) => {
        if (!busy) onOpenChange(v);
      }}
      title={isEdit ? 'Редактировать чек-лист' : 'Новый чек-лист'}
      description={
        isEdit
          ? 'Меняются только заголовок и назначение. Вопросы правятся через «Новую версию».'
          : 'Заголовок, назначение и первая версия вопросов.'
      }
      contentClassName="max-h-[85vh] overflow-y-auto sm:max-w-2xl"
      footer={
        <>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
            Отмена
          </Button>
          <Button type="submit" form="checklist-form" loading={busy}>
            {isEdit ? 'Сохранить' : 'Создать'}
          </Button>
        </>
      }
    >
      <form id="checklist-form" onSubmit={onSubmit} noValidate className="space-y-4">
        {/* Название */}
        <div className="space-y-1.5">
          <Label htmlFor="checklist-title">Название</Label>
          <Input
            id="checklist-title"
            placeholder="Например: Чекап торговой точки"
            aria-invalid={Boolean(errors.title)}
            disabled={busy}
            {...register('title')}
          />
          <FieldError message={errors.title?.message} />
        </div>

        {/* Назначение */}
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="checklist-scope">Назначение</Label>
            <Controller
              control={control}
              name="scope"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange} disabled={busy}>
                  <SelectTrigger id="checklist-scope">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ASSIGNMENT_SCOPES.map((s) => (
                      <SelectItem key={s} value={s}>
                        {assignmentScopeLabel(s)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </div>

          {needsRef && (
            <div className="space-y-1.5">
              <Label htmlFor="checklist-refId">Идентификатор (UUID)</Label>
              {/* TODO(P2): заменить на пикер сущности, когда появится lookup P2. */}
              <Input
                id="checklist-refId"
                placeholder="00000000-0000-0000-0000-000000000000"
                aria-invalid={Boolean(errors.refId)}
                disabled={busy}
                {...register('refId')}
              />
              <FieldError message={errors.refId?.message} />
            </div>
          )}
        </div>

        {/* Содержимое версии — только при создании. */}
        {!isEdit && (
          <div className="space-y-3 border-t pt-4">
            <ChecklistEditor
              drafts={drafts}
              onDraftsChange={setDrafts}
              photoTypes={photoTypes}
              onPhotoTypesChange={setPhotoTypes}
              disabled={busy}
            />
          </div>
        )}
      </form>
    </ResponsiveDialog>
  );
}
