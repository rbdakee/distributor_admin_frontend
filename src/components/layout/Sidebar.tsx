import { NavLink, useLocation } from 'react-router-dom';
import { useScopedNav } from '@/hooks/useScopedNav';
import { useAuthStore } from '@/features/auth/store';
import { displayName } from '@/features/auth/user-display';
import { findActiveGroup, groupHref } from '@/lib/nav';
import { cn } from '@/lib/cn';

/** Подписи не размонтируются, а проявляются: ширина рейла анимируется, текст не «прыгает». */
const LABEL_FADE = 'whitespace-nowrap transition-opacity duration-200';

interface SidebarProps {
  /** Раскрыт ли рейл: показывать подписи или только иконки. Состоянием владеет `AppShell`. */
  expanded: boolean;
}

/**
 * Десктопный (≥lg) сайдбар-рейл: только верхний уровень меню — группы (план §8.6).
 *
 * По умолчанию свёрнут в узкую полосу с иконками; раскрывается по наведению/фокусу
 * поверх контента — страница при этом не сдвигается. Ширину анимирует родительский
 * `<aside>` в `AppShell`, он же передаёт сюда `expanded` для подписей.
 * Бренд здесь не дублируется: он стоит в `Topbar` ровно над рейлом.
 *
 * Пункты группы (подменю) в сайдбаре не показываются — их выводит `SubNav` в хедере
 * для активной группы. Клик по группе ведёт на её первый доступный пункт.
 *
 * На <lg сайдбара нет: там полное меню открывает `MoreMenuSheet`.
 */
export function Sidebar({ expanded }: SidebarProps) {
  const { groups } = useScopedNav();
  const user = useAuthStore((s) => s.user);
  const { pathname } = useLocation();
  const activeGroup = findActiveGroup(groups, pathname);

  return (
    <div className="flex h-full flex-col">
      {/*
        Группы меню. Здесь намеренно обычный overflow, а не ScrollArea: её viewport
        растягивается под ширину содержимого, и в свёрнутом рейле (64px) появлялся бы
        горизонтальный скролл, уводящий иконки вбок.
      */}
      <nav
        className="flex-1 space-y-1 overflow-y-auto overflow-x-hidden p-2"
        aria-label="Основная навигация"
      >
        {groups.map((group) => {
          const Icon = group.icon;
          const isActive = activeGroup?.label === group.label;

          return (
            <NavLink
              key={group.label}
              to={groupHref(group)}
              aria-current={isActive ? 'page' : undefined}
              className={cn(
                'flex items-center gap-3 overflow-hidden rounded-md border-l-2 px-3 py-2.5 text-sm font-medium transition-colors',
                isActive
                  ? 'border-primary bg-secondary text-secondary-foreground'
                  : 'border-transparent text-muted-foreground hover:bg-secondary hover:text-secondary-foreground',
              )}
            >
              <Icon className="size-5 shrink-0" aria-hidden />
              <span className={cn(LABEL_FADE, expanded ? 'opacity-100' : 'opacity-0')}>
                {group.label}
              </span>
            </NavLink>
          );
        })}
      </nav>

      {/* Пользователь / компания — видны только в раскрытом состоянии */}
      {user && (
        <div
          className={cn(
            'shrink-0 overflow-hidden border-t px-4 py-3 transition-opacity duration-200',
            expanded ? 'opacity-100' : 'opacity-0',
          )}
        >
          <p className="truncate whitespace-nowrap text-sm font-medium">{displayName(user)}</p>
          {user.company?.name && (
            <p className="truncate whitespace-nowrap text-xs text-muted-foreground">
              {user.company.name}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
