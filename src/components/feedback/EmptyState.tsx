import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

interface EmptyStateProps {
  icon?: LucideIcon;
  title: string;
  hint?: string;
  /** Опциональная кнопка действия (например, «Создать точку»). */
  action?: ReactNode;
  className?: string;
}

/** Пустое состояние списка: иконка + заголовок + подсказка + опц. действие. */
export function EmptyState({ icon: Icon, title, hint, action, className }: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center gap-3 rounded-lg border bg-card px-6 py-12 text-center',
        className,
      )}
    >
      {Icon && <Icon className="size-10 text-muted-foreground" aria-hidden="true" />}
      <div className="space-y-1">
        <p className="text-base font-medium">{title}</p>
        {hint && <p className="text-sm text-muted-foreground">{hint}</p>}
      </div>
      {action}
    </div>
  );
}
