import type { ReactNode } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { ChevronDown, ChevronUp, GripVertical } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/cn';

interface SortableCardProps {
  id: string;
  index: number;
  total: number;
  /** Перетаскивание и стрелки отключены (идёт сохранение порядка / нет прав / фильтр). */
  disabled?: boolean;
  /** Что перетаскиваем — для доступной подписи ручки («урок», «курс»). */
  itemLabel: string;
  onMoveUp: () => void;
  onMoveDown: () => void;
  /** Действия справа в шапке (меню, переключатели). */
  actions?: ReactNode;
  /** Открыть элемент по клику на теле карточки. */
  onOpen?: () => void;
  children: ReactNode;
}

/**
 * Карточка сортируемого списка авторинга обучения (курсы A31, уроки A32).
 *
 * Ручка drag (@dnd-kit) + стрелки ↑/↓ как тач- и клавиатурный fallback — тот же приём,
 * что в конструкторе чек-листов. Тело карточки кликабельно (переход внутрь), а ручка,
 * стрелки и меню действий клик не пробрасывают.
 */
export function SortableCard({
  id,
  index,
  total,
  disabled,
  itemLabel,
  onMoveUp,
  onMoveDown,
  actions,
  onOpen,
  children,
}: SortableCardProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id,
    disabled,
  });

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        'flex items-start gap-2 rounded-lg border bg-card p-3',
        isDragging && 'z-10 shadow-lg ring-2 ring-ring',
      )}
    >
      <button
        type="button"
        className="flex size-11 shrink-0 cursor-grab touch-none items-center justify-center rounded-md text-muted-foreground hover:bg-secondary active:cursor-grabbing disabled:opacity-50"
        aria-label={`Перетащить ${itemLabel} ${index + 1}`}
        disabled={disabled}
        {...attributes}
        {...listeners}
      >
        <GripVertical className="size-5" aria-hidden="true" />
      </button>

      <div
        className={cn('min-w-0 flex-1 py-1', onOpen && 'cursor-pointer')}
        onClick={onOpen}
        role={onOpen ? 'button' : undefined}
        tabIndex={onOpen ? 0 : undefined}
        onKeyDown={(e) => {
          if (!onOpen) return;
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onOpen();
          }
        }}
      >
        {children}
      </div>

      <div className="flex shrink-0 items-center gap-1">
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
        {actions}
      </div>
    </li>
  );
}
