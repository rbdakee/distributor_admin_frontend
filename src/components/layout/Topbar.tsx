import { useEffect, useState } from 'react';
import { Boxes, Check, LogOut, Menu, Moon, Palette, Search, User } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuGroup,
} from '@/components/ui/dropdown-menu';
import { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider } from '@/components/ui/tooltip';
import { useAuthStore } from '@/features/auth/store';
import { useLogout } from '@/features/auth/useLogout';
import { displayName } from '@/features/auth/user-display';
import { useTheme } from '@/lib/theme';
import { cn } from '@/lib/cn';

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
 * Верхняя панель приложения (план §8.3): бренд «Distributor» + компания,
 * глобальный поиск-заглушка, индикатор соединения, меню профиля
 * (темы, тёмный режим, выход). На <lg слева — гамбургер (`onMenu`).
 */
export function Topbar({ onMenu }: TopbarProps) {
  const user = useAuthStore((s) => s.user);
  const logoutMutation = useLogout();
  const { theme, setTheme, dark, toggleDark, themes } = useTheme();
  const online = useOnlineStatus();

  return (
    <header className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b bg-background/95 px-3 backdrop-blur sm:px-4">
      {/* Гамбургер — только на <lg */}
      <Button
        variant="ghost"
        size="icon"
        className="lg:hidden"
        aria-label="Открыть меню"
        onClick={onMenu}
      >
        <Menu />
      </Button>

      {/* Бренд + компания (компания — на ≥sm) */}
      <div className="flex min-w-0 items-center gap-2">
        <Boxes className="size-5 shrink-0 text-primary lg:hidden" aria-hidden />
        <span className="text-sm font-semibold lg:hidden">Distributor</span>
        {user?.company?.name && (
          <span className="hidden min-w-0 truncate text-sm text-muted-foreground sm:inline">
            <span className="lg:hidden"> · </span>
            {user.company.name}
          </span>
        )}
      </div>

      {/* Глобальный поиск — заглушка, прячется на узких */}
      <div className="mx-2 hidden max-w-sm flex-1 md:block">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            disabled
            placeholder="Поиск… (скоро)"
            aria-label="Глобальный поиск (скоро)"
            className="h-9 pl-9"
          />
        </div>
      </div>

      <div className="flex flex-1 items-center justify-end gap-1 md:flex-none">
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
                  className={cn(
                    'size-2.5 rounded-full',
                    online ? 'bg-success' : 'bg-destructive',
                  )}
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
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
              </>
            )}

            {/* Выбор палитры */}
            <DropdownMenuLabel className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
              <Palette className="size-4" aria-hidden />
              Тема
            </DropdownMenuLabel>
            <DropdownMenuGroup>
              {themes.map((t) => (
                <DropdownMenuItem
                  key={t.id}
                  onSelect={() => setTheme(t.id)}
                  aria-current={theme === t.id ? 'true' : undefined}
                >
                  <Check className={cn('size-4', theme === t.id ? 'opacity-100' : 'opacity-0')} aria-hidden />
                  <span>{t.label}</span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuGroup>

            <DropdownMenuSeparator />

            {/* Тёмный режим — переключатель внутри пункта (не закрываем меню) */}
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
