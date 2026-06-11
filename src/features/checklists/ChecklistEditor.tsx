import { useState } from 'react';
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { AlertCircle, ListPlus, Plus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { emptyFieldDraft, validateDrafts, type FieldDraft } from './lib';
import { SortableFieldItem } from './fieldItems';

interface ChecklistEditorProps {
  /** Черновики вопросов (контролируемое состояние). */
  drafts: FieldDraft[];
  onDraftsChange: (drafts: FieldDraft[]) => void;
  /** Типы фото-вложений версии (свободные строки-теги). */
  photoTypes: string[];
  onPhotoTypesChange: (photoTypes: string[]) => void;
  disabled?: boolean;
}

/**
 * Переиспользуемый редактор содержимого версии чек-листа: drag-сортируемый список
 * вопросов (@dnd-kit) + редактор типов фото (теги). Сурфейсит ошибки `validateDrafts`.
 * Используется и в создании чек-листа, и в создании новой версии. Mobile-first.
 */
export function ChecklistEditor({
  drafts,
  onDraftsChange,
  photoTypes,
  onPhotoTypesChange,
  disabled,
}: ChecklistEditorProps) {
  const [photoInput, setPhotoInput] = useState('');

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const errors = validateDrafts(drafts);

  /* ─── Вопросы ─── */
  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = drafts.findIndex((d) => d.key === String(active.id));
    const newIndex = drafts.findIndex((d) => d.key === String(over.id));
    if (oldIndex < 0 || newIndex < 0) return;
    onDraftsChange(arrayMove(drafts, oldIndex, newIndex));
  }

  function move(index: number, dir: -1 | 1) {
    const target = index + dir;
    if (target < 0 || target >= drafts.length) return;
    onDraftsChange(arrayMove(drafts, index, target));
  }

  function patchDraft(index: number, patch: Partial<FieldDraft>) {
    onDraftsChange(drafts.map((d, i) => (i === index ? { ...d, ...patch } : d)));
  }

  function removeDraft(index: number) {
    onDraftsChange(drafts.filter((_, i) => i !== index));
  }

  function addDraft() {
    onDraftsChange([...drafts, emptyFieldDraft()]);
  }

  /* ─── Типы фото ─── */
  function addPhotoType() {
    const value = photoInput.trim();
    if (!value) return;
    if (photoTypes.some((p) => p.toLowerCase() === value.toLowerCase())) {
      setPhotoInput('');
      return;
    }
    onPhotoTypesChange([...photoTypes, value]);
    setPhotoInput('');
  }

  function removePhotoType(index: number) {
    onPhotoTypesChange(photoTypes.filter((_, i) => i !== index));
  }

  return (
    <div className="space-y-5">
      {/* ─── Вопросы ─── */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold">Вопросы</h3>
          <span className="text-xs tabular-nums text-muted-foreground">{drafts.length}</span>
        </div>

        {drafts.length === 0 ? (
          <p className="rounded-lg border border-dashed bg-card p-4 text-center text-sm text-muted-foreground">
            Пока нет вопросов. Добавьте первый.
          </p>
        ) : (
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext
              items={drafts.map((d) => d.key)}
              strategy={verticalListSortingStrategy}
            >
              <ul className="space-y-2">
                {drafts.map((field, index) => (
                  <SortableFieldItem
                    key={field.key}
                    field={field}
                    index={index}
                    total={drafts.length}
                    disabled={disabled}
                    onChange={(patch) => patchDraft(index, patch)}
                    onMoveUp={() => move(index, -1)}
                    onMoveDown={() => move(index, 1)}
                    onRemove={() => removeDraft(index)}
                  />
                ))}
              </ul>
            </SortableContext>
          </DndContext>
        )}

        <Button type="button" variant="outline" onClick={addDraft} disabled={disabled}>
          <Plus />
          Добавить вопрос
        </Button>
      </section>

      {/* ─── Типы фото ─── */}
      <section className="space-y-2">
        <Label htmlFor="checklist-photo-type">Типы фото</Label>
        <p className="text-xs text-muted-foreground">
          Какие снимки ТП обязан приложить (например: «Витрина», «Ценник»).
        </p>
        <div className="flex items-center gap-2">
          <Input
            id="checklist-photo-type"
            value={photoInput}
            onChange={(e) => setPhotoInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addPhotoType();
              }
            }}
            placeholder="Например: Витрина"
            disabled={disabled}
          />
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="shrink-0"
            aria-label="Добавить тип фото"
            onClick={addPhotoType}
            disabled={disabled || !photoInput.trim()}
          >
            <ListPlus />
          </Button>
        </div>

        {photoTypes.length > 0 && (
          <ul className="flex flex-wrap gap-2 pt-1">
            {photoTypes.map((pt, i) => (
              <li
                key={`${pt}-${i}`}
                className="inline-flex items-center gap-1 rounded-full border bg-secondary px-2.5 py-1 text-xs"
              >
                <span className="max-w-[12rem] truncate">{pt}</span>
                <button
                  type="button"
                  className="text-muted-foreground hover:text-destructive disabled:opacity-50"
                  aria-label={`Удалить тип фото «${pt}»`}
                  onClick={() => removePhotoType(i)}
                  disabled={disabled}
                >
                  <X className="size-3.5" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* ─── Ошибки валидации ─── */}
      {errors.length > 0 && (
        <div
          className="space-y-1 rounded-lg border border-destructive/40 bg-destructive/10 p-3"
          role="alert"
        >
          {errors.map((msg, i) => (
            <p key={i} className="flex items-start gap-1.5 text-xs text-destructive">
              <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
              {msg}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}
