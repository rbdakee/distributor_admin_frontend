import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { ChevronDown, ChevronUp, GripVertical, Plus, Trash2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/cn';
import type { ChecklistFieldType } from '@/api/checklists.api';
import { FIELD_TYPES, fieldTypeLabel, type FieldDraft } from './lib';

interface SortableFieldItemProps {
  field: FieldDraft;
  index: number;
  total: number;
  disabled?: boolean;
  onChange: (patch: Partial<FieldDraft>) => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onRemove: () => void;
}

/**
 * Перетаскиваемая карточка вопроса конструктора (@dnd-kit/sortable).
 * Ручка drag слева, кнопки ↑/↓ как тач/клавиатурный fallback, удаление справа.
 * Для type==='select' — встроенный редактор вариантов ответа (≥1).
 * Mobile-first: одна колонка, тач-зоны ≥44px.
 */
export function SortableFieldItem({
  field,
  index,
  total,
  disabled,
  onChange,
  onMoveUp,
  onMoveDown,
  onRemove,
}: SortableFieldItemProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: field.key,
    disabled,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const labelId = `field-${field.key}-label`;
  const typeId = `field-${field.key}-type`;

  function setOption(optIndex: number, value: string) {
    const options = field.options.slice();
    options[optIndex] = value;
    onChange({ options });
  }

  function addOption() {
    onChange({ options: [...field.options, ''] });
  }

  function removeOption(optIndex: number) {
    onChange({ options: field.options.filter((_, i) => i !== optIndex) });
  }

  return (
    <li
      ref={setNodeRef}
      style={style}
      className={cn(
        'rounded-lg border bg-card p-3',
        isDragging && 'z-10 shadow-lg ring-2 ring-ring',
      )}
    >
      {/* Шапка карточки: ручка + номер + стрелки + удаление. */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          className="flex size-11 shrink-0 cursor-grab touch-none items-center justify-center rounded-md text-muted-foreground hover:bg-secondary active:cursor-grabbing disabled:opacity-50"
          aria-label={`Перетащить вопрос ${index + 1}`}
          disabled={disabled}
          {...attributes}
          {...listeners}
        >
          <GripVertical className="size-5" aria-hidden="true" />
        </button>

        <span className="w-6 shrink-0 text-center text-sm font-semibold tabular-nums text-muted-foreground">
          {index + 1}
        </span>

        <div className="ml-auto flex shrink-0 items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-9"
            aria-label="Выше"
            disabled={disabled || index === 0}
            onClick={onMoveUp}
          >
            <ChevronUp />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-9"
            aria-label="Ниже"
            disabled={disabled || index === total - 1}
            onClick={onMoveDown}
          >
            <ChevronDown />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-9 text-muted-foreground hover:text-destructive"
            aria-label={`Удалить вопрос ${index + 1}`}
            disabled={disabled}
            onClick={onRemove}
          >
            <Trash2 />
          </Button>
        </div>
      </div>

      {/* Тело карточки. */}
      <div className="mt-3 space-y-3">
        <div className="space-y-1.5">
          <Label htmlFor={labelId}>Формулировка</Label>
          <Input
            id={labelId}
            value={field.label}
            onChange={(e) => onChange({ label: e.target.value })}
            placeholder="Например: Промо-материалы размещены?"
            disabled={disabled}
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor={typeId}>Тип ответа</Label>
            <Select
              value={field.type}
              onValueChange={(v) => onChange({ type: v as ChecklistFieldType })}
              disabled={disabled}
            >
              <SelectTrigger id={typeId}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {FIELD_TYPES.map((t) => (
                  <SelectItem key={t} value={t}>
                    {fieldTypeLabel(t)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <label
            className="flex h-11 items-center gap-2 self-end text-sm"
            htmlFor={`field-${field.key}-req`}
          >
            <Switch
              id={`field-${field.key}-req`}
              checked={field.required}
              onCheckedChange={(v) => onChange({ required: Boolean(v) })}
              disabled={disabled}
            />
            Обязательный
          </label>
        </div>

        {/* Редактор вариантов для select. */}
        {field.type === 'select' && (
          <div className="space-y-2 rounded-md border border-dashed p-3">
            <p className="text-xs font-medium text-muted-foreground">Варианты ответа</p>
            {field.options.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                Добавьте хотя бы один вариант.
              </p>
            ) : (
              <ul className="space-y-2">
                {field.options.map((opt, oi) => (
                  <li key={oi} className="flex items-center gap-2">
                    <Input
                      value={opt}
                      onChange={(e) => setOption(oi, e.target.value)}
                      placeholder={`Вариант ${oi + 1}`}
                      disabled={disabled}
                      aria-label={`Вариант ${oi + 1}`}
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-9 shrink-0 text-muted-foreground hover:text-destructive"
                      aria-label={`Удалить вариант ${oi + 1}`}
                      disabled={disabled}
                      onClick={() => removeOption(oi)}
                    >
                      <X />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={addOption}
              disabled={disabled}
            >
              <Plus />
              Добавить вариант
            </Button>
          </div>
        )}
      </div>
    </li>
  );
}
