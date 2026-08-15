import { Fragment, useMemo } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ChevronRight, Home } from 'lucide-react';
import { NAV_GROUPS } from '@/lib/nav';
import { cn } from '@/lib/cn';

/** Один элемент крошек: подпись + (для не-последних) ссылка. */
interface Crumb {
  label: string;
  to: string;
}

/** Карта `path → label` из единого меню (план §8.6) для подписи известных разделов. */
const PATH_LABELS: Record<string, string> = Object.fromEntries(
  NAV_GROUPS.flatMap((group) => group.items.map((item) => [item.path, item.label])),
);

/**
 * Промежуточные сегменты, которых нет в меню (в него попадают только корни разделов).
 * Без них крошка печатала бы сегмент URL как есть — в русском интерфейсе появлялись
 * «Courses» и «Lessons» (`/training/courses/:id`, `/training/lessons/:id`).
 */
const SEGMENT_LABELS: Record<string, string> = {
  courses: 'Курсы',
  lessons: 'Уроки',
  points: 'Точки',
};

/** Запасная подпись для сегмента, которого нет в меню (например, `:id`). */
function fallbackLabel(segment: string): string {
  // Числовой/uuid-сегмент — это идентификатор объекта.
  if (/^\d+$/.test(segment) || /^[0-9a-f-]{8,}$/i.test(segment)) return 'Детали';
  if (SEGMENT_LABELS[segment]) return SEGMENT_LABELS[segment];
  // Иначе — сегмент с заглавной буквы.
  return segment.charAt(0).toUpperCase() + segment.slice(1);
}

/**
 * Хлебные крошки из текущего пути (план §8.3, каркас).
 *
 * Накапливает сегменты пути, подписывает их по `NAV_GROUPS` (а где нет —
 * по эвристике сегмента). Первый элемент всегда — «Обзор» (дашборд).
 * Последний сегмент — текущая страница (без ссылки).
 */
export function Breadcrumbs({ className }: { className?: string }) {
  const { pathname } = useLocation();

  const crumbs = useMemo<Crumb[]>(() => {
    const segments = pathname.split('/').filter(Boolean);
    const acc: Crumb[] = [];
    let prefix = '';
    for (const segment of segments) {
      prefix += `/${segment}`;
      acc.push({ label: PATH_LABELS[prefix] ?? fallbackLabel(segment), to: prefix });
    }
    return acc;
  }, [pathname]);

  // На дашборде крошки не нужны — там и так корень.
  if (pathname === '/dashboard' || crumbs.length === 0) return null;

  return (
    <nav aria-label="Хлебные крошки" className={className}>
      <ol className="flex flex-wrap items-center gap-1 text-sm text-muted-foreground">
        <li className="flex items-center">
          <Link
            to="/dashboard"
            className="flex items-center gap-1 rounded-sm transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            <Home className="size-4 shrink-0" aria-hidden />
            <span className="sr-only">Обзор</span>
          </Link>
        </li>
        {crumbs.map((crumb, i) => {
          const isLast = i === crumbs.length - 1;
          return (
            <Fragment key={crumb.to}>
              <li aria-hidden="true" className="flex items-center">
                <ChevronRight className="size-4 shrink-0" />
              </li>
              <li className="flex items-center">
                {isLast ? (
                  <span
                    className="max-w-[16rem] truncate font-medium text-foreground"
                    aria-current="page"
                  >
                    {crumb.label}
                  </span>
                ) : (
                  <Link
                    to={crumb.to}
                    className={cn(
                      'max-w-[12rem] truncate rounded-sm transition-colors hover:text-foreground',
                      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
                    )}
                  >
                    {crumb.label}
                  </Link>
                )}
              </li>
            </Fragment>
          );
        })}
      </ol>
    </nav>
  );
}
