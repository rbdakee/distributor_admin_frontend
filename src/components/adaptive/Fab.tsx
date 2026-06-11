import { Plus, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/cn';

export interface FabProps {
  /** Обработчик основного действия. */
  onClick: () => void;
  /** Доступная подпись (`aria-label` + tooltip), напр. «Создать точку». */
  label: string;
  /** Иконка действия. По умолчанию — `Plus`. */
  icon?: LucideIcon;
  /** Доп. класс (позиция/отступы можно переопределить). */
  className?: string;
}

/**
 * Плавающая кнопка основного действия списка (mobile). Прижата к нижнему-правому
 * углу над BottomNav, с учётом safe-area (iPhone). По умолчанию видна только <lg
 * (`lg:hidden`) — на десктопе основное действие живёт в шапке/тулбаре (план §8.5).
 */
export function Fab({ onClick, label, icon: Icon = Plus, className }: FabProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className={cn(
        'fixed right-4 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-40',
        'lg:hidden',
        'flex size-14 items-center justify-center rounded-full',
        'bg-primary text-primary-foreground shadow-lg',
        'transition-colors hover:bg-primary/90',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
        'active:scale-95',
        '[&_svg]:size-6 [&_svg]:shrink-0',
        className,
      )}
    >
      <Icon aria-hidden="true" />
    </button>
  );
}
