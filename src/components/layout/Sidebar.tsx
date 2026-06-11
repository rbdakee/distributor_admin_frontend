import { NavLink } from 'react-router-dom';
import { Boxes } from 'lucide-react';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useScopedNav } from '@/hooks/useScopedNav';
import { useAuthStore } from '@/features/auth/store';
import { displayName } from '@/features/auth/user-display';
import { cn } from '@/lib/cn';

interface SidebarProps {
  /** Вызывается при клике по пункту — закрывает мобильный drawer (на десктопе не передаётся). */
  onNavigate?: () => void;
}

/**
 * Десктопный (≥lg) сайдбар: роле-зависимое сгруппированное меню (план §8.6).
 *
 * Шапка — бренд «Distributor». Тело — группы из `useScopedNav().groups`
 * (заголовок раздела + NavLink-пункты с иконкой и подписью), активный пункт
 * подсвечивается `primary` и левым акцентом. Низ — имя пользователя и компания.
 *
 * Контент переиспользуется и в мобильном drawer (передаётся `onNavigate`).
 */
export function Sidebar({ onNavigate }: SidebarProps) {
  const { groups } = useScopedNav();
  const user = useAuthStore((s) => s.user);

  return (
    <div className="flex h-full flex-col">
      {/* Бренд */}
      <div className="flex h-14 shrink-0 items-center gap-2 border-b px-4">
        <Boxes className="size-5 text-primary" aria-hidden />
        <span className="text-sm font-semibold">Distributor</span>
      </div>

      {/* Сгруппированное меню (скроллится при переполнении) */}
      <ScrollArea className="flex-1">
        <nav className="space-y-4 p-2" aria-label="Основная навигация">
          {groups.map((group) => (
            <div key={group.label} className="space-y-1">
              <p className="px-3 pb-0.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {group.label}
              </p>
              {group.items.map(({ path, label, icon: Icon }) => (
                <NavLink
                  key={path}
                  to={path}
                  end={path === '/dashboard'}
                  onClick={onNavigate}
                  className={({ isActive }) =>
                    cn(
                      'flex items-center gap-3 rounded-md border-l-2 px-3 py-2.5 text-sm font-medium transition-colors',
                      isActive
                        ? 'border-primary bg-secondary text-secondary-foreground'
                        : 'border-transparent text-muted-foreground hover:bg-secondary hover:text-secondary-foreground',
                    )
                  }
                >
                  <Icon className="size-4 shrink-0" aria-hidden />
                  <span className="truncate">{label}</span>
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
      </ScrollArea>

      {/* Пользователь / компания */}
      {user && (
        <div className="shrink-0 border-t px-4 py-3">
          <p className="truncate text-sm font-medium">{displayName(user)}</p>
          {user.company?.name && (
            <p className="truncate text-xs text-muted-foreground">{user.company.name}</p>
          )}
        </div>
      )}
    </div>
  );
}
