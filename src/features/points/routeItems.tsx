import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { AlertTriangle, ChevronDown, ChevronUp, GripVertical, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/cn';

export interface RouteItemData {
  id: string;
  name: string;
  address?: string | null;
  /**
   * Точка больше не закреплена за ТП маршрута (её нет в справочнике территории).
   * Бэк отвергнет такой состав — `422 ROUTE_POINT_OUT_OF_SCOPE` (W17, D65).
   */
  stale?: boolean;
}

interface SortableRouteItemProps {
  item: RouteItemData;
  index: number;
  total: number;
  disabled?: boolean;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onRemove: () => void;
}

/**
 * Перетаскиваемая строка маршрута (@dnd-kit/sortable). Ручка drag слева (с aria),
 * кнопки ↑/↓ как тач-fallback, кнопка удаления справа. Порядковый номер — позиция обхода.
 */
export function SortableRouteItem({
  item,
  index,
  total,
  disabled,
  onMoveUp,
  onMoveDown,
  onRemove,
}: SortableRouteItemProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: item.id,
    disabled,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <li
      ref={setNodeRef}
      style={style}
      className={cn(
        'flex items-center gap-2 rounded-lg border bg-card p-2',
        item.stale && 'border-destructive/40 bg-destructive/5',
        isDragging && 'z-10 shadow-lg ring-2 ring-ring',
      )}
    >
      {/* Ручка перетаскивания (≥44px тач-зона). */}
      <button
        type="button"
        className="flex size-11 shrink-0 cursor-grab touch-none items-center justify-center rounded-md text-muted-foreground hover:bg-secondary active:cursor-grabbing disabled:opacity-50"
        aria-label={`Перетащить «${item.name}»`}
        disabled={disabled}
        {...attributes}
        {...listeners}
      >
        <GripVertical className="size-5" aria-hidden="true" />
      </button>

      <span className="w-6 shrink-0 text-center text-sm font-semibold tabular-nums text-muted-foreground">
        {index + 1}
      </span>

      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-medium">{item.name}</div>
        {item.stale ? (
          <Badge tone="danger" className="mt-0.5">
            <AlertTriangle aria-hidden="true" />
            Не закреплена за ТП
          </Badge>
        ) : (
          item.address && (
            <div className="truncate text-xs text-muted-foreground">{item.address}</div>
          )
        )}
      </div>

      {/* Fallback-стрелки для тача/клавиатуры. */}
      <div className="flex shrink-0 flex-col">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-8"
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
          className="size-8"
          aria-label="Ниже"
          disabled={disabled || index === total - 1}
          onClick={onMoveDown}
        >
          <ChevronDown />
        </Button>
      </div>

      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="size-9 shrink-0 text-muted-foreground hover:text-destructive"
        aria-label={`Убрать «${item.name}» из маршрута`}
        disabled={disabled}
        onClick={onRemove}
      >
        <X />
      </Button>
    </li>
  );
}
