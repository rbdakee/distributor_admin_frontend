import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuthStore } from '@/features/auth/store';
import { useMe } from '@/features/auth/useMe';
import { useLogout } from '@/features/auth/useLogout';

/** Центрированный индикатор загрузки на весь экран. */
function FullScreenSpinner() {
  return (
    <div
      className="flex min-h-screen items-center justify-center bg-muted/30"
      role="status"
      aria-live="polite"
    >
      <Loader2 className="size-8 animate-spin text-primary" aria-label="Загрузка" />
    </div>
  );
}

/** Заглушка, когда компания пользователя приостановлена или закрыта. */
function CompanySuspendedScreen() {
  const logoutMutation = useLogout();
  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/30 p-4">
      <div className="w-full max-w-sm rounded-lg border bg-card p-6 text-center shadow-sm">
        <h1 className="text-lg font-semibold">Доступ ограничен</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Компания приостановлена или закрыта. Обратитесь к администратору платформы.
        </p>
        <Button
          type="button"
          className="mt-6 w-full"
          loading={logoutMutation.isPending}
          onClick={() => logoutMutation.mutate()}
        >
          Выйти
        </Button>
      </div>
    </div>
  );
}

/**
 * Защита protected-маршрутов.
 * - Нет токена → редирект на /login.
 * - Есть токен, профиль ещё не загружен → useMe + спиннер.
 * - Компания suspended/closed → экран ограничения доступа.
 * - Провал (после неудачного refresh) → интерсептор сам уведёт на /login.
 */
export function RequireAuth({ children }: { children: ReactNode }) {
  const token = useAuthStore((s) => s.token);
  const user = useAuthStore((s) => s.user);
  const { isLoading } = useMe();

  if (!token) {
    return <Navigate to="/login" replace />;
  }
  if (!user && isLoading) {
    return <FullScreenSpinner />;
  }
  // company {id,name,status} приходит из /auth/login и /auth/me; читаем статус
  // через optional-chaining — на случай частичного/старого ответа без company.
  if (user && (user.company?.status === 'suspended' || user.company?.status === 'closed')) {
    return <CompanySuspendedScreen />;
  }
  return <>{children}</>;
}

/** Для /login и /reset-password: если уже авторизован — увести на /dashboard. */
export function RedirectIfAuthed({ children }: { children: ReactNode }) {
  const token = useAuthStore((s) => s.token);
  if (token) {
    return <Navigate to="/dashboard" replace />;
  }
  return <>{children}</>;
}
