import { NavLink } from 'react-router-dom';
import { Menu } from 'lucide-react';
import { useScopedNav } from '@/hooks/useScopedNav';
import { cn } from '@/lib/cn';

interface BottomNavProps {
  /** Открывает MoreMenuSheet (полное меню) по нажатию на «Ещё». */
  onMore: () => void;
}

/**
 * Мобильная (<lg) нижняя навигация (план §8.4): 4 роле-зависимые вкладки
 * (`useScopedNav().bottomItems`) + пятая кнопка «Ещё» (открывает MoreMenuSheet).
 *
 * Активная вкладка подсвечивается `primary` с верхним индикатором. Учитывает
 * `env(safe-area-inset-bottom)` (iPhone). Тач-зоны ≥44px, высота панели 56–64px.
 */
export function BottomNav({ onMore }: BottomNavProps) {
  const { bottomItems } = useScopedNav();

  const itemClass = 'relative flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 py-1.5 text-[11px] font-medium';

  return (
    <nav
      aria-label="Нижняя навигация"
      className="fixed inset-x-0 bottom-0 z-30 border-t bg-background lg:hidden"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <div className="mx-auto flex min-h-[56px] max-w-screen-sm items-stretch">
        {bottomItems.map(({ path, label, icon: Icon }) => (
          <NavLink
            key={path}
            to={path}
            end={path === '/dashboard'}
            className={({ isActive }) =>
              cn(
                itemClass,
                'min-h-[44px] transition-colors',
                isActive ? 'text-primary' : 'text-muted-foreground hover:text-foreground',
              )
            }
          >
            {({ isActive }) => (
              <>
                {/* Верхний индикатор активной вкладки. */}
                <span
                  aria-hidden
                  className={cn(
                    'absolute inset-x-3 top-0 h-0.5 rounded-full',
                    isActive ? 'bg-primary' : 'bg-transparent',
                  )}
                />
                <Icon className="size-5 shrink-0" aria-hidden />
                <span className="max-w-full truncate">{label}</span>
              </>
            )}
          </NavLink>
        ))}

        {/* Пятая кнопка — «Ещё» (полное меню листом). */}
        <button
          type="button"
          onClick={onMore}
          aria-label="Ещё"
          className={cn(itemClass, 'min-h-[44px] text-muted-foreground transition-colors hover:text-foreground')}
        >
          <Menu className="size-5 shrink-0" aria-hidden />
          <span>Ещё</span>
        </button>
      </div>
    </nav>
  );
}
