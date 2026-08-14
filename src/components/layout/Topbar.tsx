import { useEffect, useState } from 'react';
import { Boxes, Building2, LogOut, Menu, Moon, User } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider } from '@/components/ui/tooltip';
import { useAuthStore } from '@/features/auth/store';
import { useLogout } from '@/features/auth/useLogout';
import { displayName } from '@/features/auth/user-display';
import { useTheme } from '@/lib/theme';
import { cn } from '@/lib/cn';
import { SubNav } from './SubNav';

/** Реактивный признак онлайна по `navigator.onLine` + событиям `online`/`offline`. */
function useOnlineStatus(): boolean {
  const [online, setOnline] = useState<boolean>(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine,
  );

  useEffect(() => {
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    return () => {
      window.removeEventListener('online', up);
      window.removeEventListener('offline', down);
    };
  }, []);

  return online;
}

interface TopbarProps {
  /** На <lg — обработчик кнопки-гамбургера (открывает мобильное меню). */
  onMenu: () => void;
}

/**
 * Верхняя панель приложения (план §8.3), идёт во всю ширину над сайдбаром.
 *
 * Слева — зона бренда шириной ровно со свёрнутый рейл (4rem), чтобы левые края
 * шапки и сайдбара совпадали, а второй уровень начинался точно от границы рейла.
 * Дальше `SubNav` (раздел + его пункты, на месте бывшего глобального поиска),
 * справа — индикатор соединения и меню профиля (компания, тёмный режим, выход).
 * На <lg слева добавляется гамбургер (`onMenu`), и там же бренд идёт с подписью.
 */
export function Topbar({ onMenu }: TopbarProps) {
  const user = useAuthStore((s) => s.user);
  const logoutMutation = useLogout();
  const { dark, toggleDark } = useTheme();
  const online = useOnlineStatus();

  return (
    <header className="sticky top-0 z-40 flex h-14 items-center gap-2 border-b bg-background/95 pr-3 backdrop-blur sm:pr-4">
      {/* Зона бренда: на ≥lg сжата до ширины свёрнутого рейла — остаётся только знак,
          подпись «Trivo Admin» там даёт заголовок вкладки. Компанию показывает
          меню профиля. */}
      <div className="flex shrink-0 items-center gap-3 pl-3 sm:pl-4 lg:w-16 lg:justify-center lg:pl-0">
        {/* Гамбургер — только на <lg */}
        <Button
          variant="ghost"
          size="icon"
          className="-ml-1 lg:hidden"
          aria-label="Открыть меню"
          onClick={onMenu}
        >
          <Menu />
        </Button>

        <Boxes className="size-5 shrink-0 text-primary" aria-hidden />
        <span className="truncate text-sm font-semibold lg:hidden">Trivo Admin</span>
      </div>

      {/* Раздел и его пункты — на месте бывшего поиска. На <md шапка для них
          слишком узкая: там второй уровень даёт MoreMenuSheet. */}
      <SubNav className="ml-2 hidden flex-1 md:flex lg:ml-0" />

      {/* ml-auto держит блок справа и когда подменю не отрисовалось */}
      <div className="ml-auto flex shrink-0 items-center justify-end gap-1">
        {/* Индикатор соединения */}
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <span
                className="flex items-center"
                role="status"
                aria-label={online ? 'Соединение есть' : 'Нет соединения'}
              >
                <span
                  aria-hidden
                  className={cn('size-2.5 rounded-full', online ? 'bg-success' : 'bg-destructive')}
                />
              </span>
            </TooltipTrigger>
            <TooltipContent>{online ? 'Соединение есть' : 'Нет соединения'}</TooltipContent>
          </Tooltip>
        </TooltipProvider>

        {/* Меню профиля */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" aria-label="Меню профиля">
              <User />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-64">
            {user && (
              <>
                <DropdownMenuLabel className="flex flex-col gap-0.5">
                  <span className="truncate">{displayName(user)}</span>
                  <span className="truncate text-xs font-normal text-muted-foreground">
                    {user.email}
                  </span>
                  {/* Компания переехала сюда из хедера — тенант виден по клику на профиль */}
                  {user.company?.name && (
                    <span className="mt-1 flex items-center gap-1.5 text-xs font-normal text-muted-foreground">
                      <Building2 className="size-3.5 shrink-0" aria-hidden />
                      <span className="truncate">{user.company.name}</span>
                    </span>
                  )}
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
              </>
            )}

            {/* Тёмный режим — переключатель внутри пункта (не закрываем меню).
                Выбора палитры здесь нет: она зафиксирована (`ACTIVE_THEME`). */}
            <DropdownMenuItem
              onSelect={(e) => {
                e.preventDefault();
                toggleDark();
              }}
            >
              <Moon className="size-4" aria-hidden />
              <span className="flex-1">Тёмная тема</span>
              <Switch
                checked={dark}
                onCheckedChange={toggleDark}
                aria-label="Тёмная тема"
                // Клик по самому свитчу не должен дублировать переключение из onSelect.
                onClick={(e) => e.stopPropagation()}
              />
            </DropdownMenuItem>

            <DropdownMenuSeparator />

            <DropdownMenuItem
              destructive
              disabled={logoutMutation.isPending}
              onSelect={() => logoutMutation.mutate()}
            >
              <LogOut className="size-4" aria-hidden />
              <span>Выход</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
