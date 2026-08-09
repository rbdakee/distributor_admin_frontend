import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';
import { cn } from '@/lib/cn';

interface WidgetCardProps {
  /** Заголовок виджета. */
  title: string;
  icon: LucideIcon;
  /** Главное число/сумма (крупно). */
  value: ReactNode;
  /** Подпись под значением (детали виджета). */
  hint?: ReactNode;
  /**
   * Куда ведёт клик (обработчик навигации задаёт страница). Без него карточка
   * НЕ интерактивна: обычный блок без стрелки и без hover — так виджет вне скоупа
   * роли показывает своё значение, но никуда не ведёт.
   */
  onClick?: () => void;
  /** Акцент «требует внимания» — рамка/иконка/значение в destructive-тоне. */
  alert?: boolean;
  /** Дополнительный контент (например, бейдж-счётчик или график). */
  children?: ReactNode;
  className?: string;
}

/**
 * Карточка-виджет дашборда: заголовок + иконка, крупное значение, подсказка,
 * опц. контент. Клик ведёт в раздел. Тач-цель ≥44px (min-h-[7.5rem] + p-4).
 * Акцент `alert` — только токены (destructive), без хардкода цветов.
 */
export function WidgetCard({
  title,
  icon: Icon,
  value,
  hint,
  onClick,
  alert = false,
  children,
  className,
}: WidgetCardProps) {
  const interactive = typeof onClick === 'function';
  const Root = interactive ? 'button' : 'div';

  return (
    <Root
      {...(interactive ? { type: 'button' as const, onClick } : {})}
      className={cn(
        'group flex min-h-[7.5rem] w-full flex-col gap-2 rounded-lg border bg-card p-4 text-left',
        interactive &&
          'transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        alert && 'border-destructive/60',
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
          <Icon
            className={cn('size-4 shrink-0', alert ? 'text-destructive' : 'text-muted-foreground')}
            aria-hidden="true"
          />
          {title}
        </span>
        {interactive && (
          <ChevronRight
            className="size-4 shrink-0 text-muted-foreground/60 transition-transform group-hover:translate-x-0.5"
            aria-hidden="true"
          />
        )}
      </div>

      <div
        className={cn(
          'text-2xl font-semibold tabular-nums',
          alert && 'text-destructive',
        )}
      >
        {value}
      </div>

      {hint && <div className="text-sm text-muted-foreground">{hint}</div>}
      {children}
    </Root>
  );
}
