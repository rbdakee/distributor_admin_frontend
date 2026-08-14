import { NavLink, useLocation } from 'react-router-dom';
import { useScopedNav } from '@/hooks/useScopedNav';
import { findActiveGroup } from '@/lib/nav';
import { cn } from '@/lib/cn';

interface SubNavProps {
  className?: string;
}

/**
 * Второй уровень навигации: название активного раздела + его пункты.
 *
 * Сайдбар оставляет только группы («Поле»), а её пункты («Визиты», «Фото-лента»,
 * «Карта») живут здесь — на месте, где раньше был глобальный поиск.
 *
 * Заголовок раздела рисуется ВСЕГДА, даже когда пункт в разделе один: иначе на
 * «Обзоре» блок пропадал целиком и шапка при переключении разделов прыгала.
 * Не рендерится только там, где путь не принадлежит ни одной группе.
 */
export function SubNav({ className }: SubNavProps) {
  const { groups } = useScopedNav();
  const { pathname } = useLocation();

  const group = findActiveGroup(groups, pathname);
  if (!group) return null;

  // Один пункт переключать нечем — остаётся только заголовок раздела.
  const tabs = group.items.length > 1 ? group.items : [];

  const title = (
    <span className="shrink-0 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
      {group.label}
    </span>
  );

  const tabList = tabs.length > 0 && (
    <nav
      aria-label={`Раздел «${group.label}»`}
      className={cn(
        // Узкие экраны: подменю прокручивается горизонтально, а не ломает шапку.
        'flex min-w-0 items-center gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
      )}
    >
      {tabs.map(({ path, label, icon: Icon }) => (
        <NavLink
          key={path}
          to={path}
          // Точное совпадение нужно там, где путь пункта — префикс другого пункта
          // раздела (`/receivables` vs `/receivables/debtors`), иначе подсветятся оба.
          end={tabs.some((other) => other.path.startsWith(`${path}/`))}
          className={({ isActive }) =>
            cn(
              'flex shrink-0 items-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
              isActive
                ? 'bg-secondary text-secondary-foreground'
                : 'text-muted-foreground hover:bg-secondary/60 hover:text-secondary-foreground',
            )
          }
        >
          <Icon className="size-4 shrink-0" aria-hidden />
          <span className="whitespace-nowrap">{label}</span>
        </NavLink>
      ))}
    </nav>
  );

  return (
    <div className={cn('flex min-w-0 items-center gap-3', className)}>
      {title}
      {tabs.length > 0 && <span className="h-4 w-px shrink-0 bg-border" aria-hidden />}
      {tabList}
    </div>
  );
}
