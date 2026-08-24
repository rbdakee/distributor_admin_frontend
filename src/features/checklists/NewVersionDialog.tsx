import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { History } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ResponsiveDialog } from '@/components/adaptive/ResponsiveDialog';
import { parseApiError, toastApiError } from '@/lib/errors';
import type { Checklist, NewVersionDto } from '@/api/checklists.api';
import { useCreateVersion } from './queries';
import {
  draftToField,
  fieldToDraft,
  photoTypesErrorText,
  validateDrafts,
  type FieldDraft,
} from './lib';
import { ChecklistEditor } from './ChecklistEditor';

interface NewVersionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Чек-лист, для которого создаётся новая версия (нужны id + текущая версия для сидинга). */
  checklist: Checklist;
}

/**
 * A27 — создание НОВОЙ версии чек-листа. Содержит только редактор содержимого
 * (вопросы + типы фото), предзаполненный текущей версией. Любая правка содержимого
 * порождает новую версию — прежние версии сохраняются неизменными (иммутабельны).
 */
export function NewVersionDialog({ open, onOpenChange, checklist }: NewVersionDialogProps) {
  const versionMutation = useCreateVersion();

  const [drafts, setDrafts] = useState<FieldDraft[]>([]);
  const [photoTypes, setPhotoTypes] = useState<string[]>([]);

  // При открытии — засеять текущей версией.
  useEffect(() => {
    if (!open) return;
    const current = checklist.currentVersion;
    setDrafts((current?.fields ?? []).map(fieldToDraft));
    setPhotoTypes([...(current?.photoTypes ?? [])]);
  }, [open, checklist]);

  const busy = versionMutation.isPending;

  async function handleSubmit() {
    const errors = validateDrafts(drafts);
    if (errors.length > 0) {
      toast.error(errors[0]);
      return;
    }
    const dto: NewVersionDto = {
      fields: drafts.map(draftToField),
      photoTypes,
    };
    try {
      await versionMutation.mutateAsync({ id: checklist.id, dto });
      toast.success('Создана новая версия');
      onOpenChange(false);
    } catch (err) {
      // Отказ по типам фото (W25, D80) — полевая 422 с `code: null` и техническим `message`:
      // человекочитаемая причина есть только в `errors.photoTypes`, словарь кодов её не знает.
      const photoTypesMessage = photoTypesErrorText(parseApiError(err).errors);
      if (photoTypesMessage) {
        toast.error(photoTypesMessage);
        return;
      }
      toastApiError(err);
    }
  }

  const nextVersion = (checklist.currentVersion?.versionNumber ?? 0) + 1;

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(v) => {
        if (!busy) onOpenChange(v);
      }}
      title="Новая версия чек-листа"
      description="Правка содержимого создаёт новую версию; прежние версии сохраняются неизменными."
      contentClassName="max-h-[85vh] overflow-y-auto sm:max-w-2xl"
      footer={
        <>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
            Отмена
          </Button>
          <Button type="button" onClick={handleSubmit} loading={busy}>
            Создать версию
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <p className="flex items-start gap-1.5 rounded-lg border bg-secondary/50 p-3 text-xs text-muted-foreground">
          <History className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          Будет создана версия №{nextVersion}. Уже собранные ответы остаются привязаны к своим
          версиям — история не теряется.
        </p>

        <ChecklistEditor
          drafts={drafts}
          onDraftsChange={setDrafts}
          photoTypes={photoTypes}
          onPhotoTypesChange={setPhotoTypes}
          disabled={busy}
        />
      </div>
    </ResponsiveDialog>
  );
}
