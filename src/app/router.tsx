import { lazy, Suspense, type ReactNode } from 'react';
import { createBrowserRouter, Navigate, type RouteObject } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { NotFound } from '@/components/feedback/NotFound';
import { RedirectIfAuthed, RequireAuth } from './guards';

/* ─────────────────────────── Реестр фич-роутов ───────────────────────────
 * Каждый раздел владеет своим routes.tsx (заглушки ComingSoon → реальные lazy-
 * страницы по мере подключения фич-сессиями). Здесь они только агрегируются.
 */
import { dashboardRoutes } from '@/features/dashboard/routes';
import { visitsRoutes } from '@/features/visits/routes';
import { pointsRoutes } from '@/features/points/routes';
import { employeesRoutes } from '@/features/employees/routes';
import { usersRoutes } from '@/features/users/routes';
import { documentsRoutes } from '@/features/documents/routes';
import { receivablesRoutes } from '@/features/receivables/routes';
import { warehousesRoutes } from '@/features/warehouses/routes';
import { inventoryRoutes } from '@/features/inventory/routes';
import { cashRoutes } from '@/features/cash/routes';
import { cashDeskRoutes } from '@/features/cash-desk/routes';
import { controlRoutes } from '@/features/control/routes';
import { checklistsRoutes } from '@/features/checklists/routes';
import { trainingRoutes } from '@/features/training/routes';
import { settingsRoutes } from '@/features/settings/routes';

/**
 * Auth-страницы загружаются лениво (code-splitting) — уменьшает initial-бандл.
 * Именованные экспорты оборачиваются в `{ default }` для React.lazy.
 */
const LoginPage = lazy(() =>
  import('@/features/auth/LoginPage').then((m) => ({ default: m.LoginPage })),
);
const ResetPasswordPage = lazy(() =>
  import('@/features/auth/ResetPasswordPage').then((m) => ({ default: m.ResetPasswordPage })),
);

/** Фолбэк ленивой загрузки страницы. */
function RouteFallback() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center" role="status" aria-live="polite">
      <Loader2 className="size-6 animate-spin text-muted-foreground" />
      <span className="sr-only">Загрузка…</span>
    </div>
  );
}

/** Обёртка ленивого роут-элемента в Suspense. */
function lazyRoute(node: ReactNode): ReactNode {
  return <Suspense fallback={<RouteFallback />}>{node}</Suspense>;
}

/**
 * Сводный реестр protected-роутов (29 экранов). Порядок задаёт навигацию,
 * не приоритет матчинга — конкретные пути и :params разрешает react-router.
 */
const featureRoutes: RouteObject[] = [
  ...dashboardRoutes,
  ...visitsRoutes,
  ...pointsRoutes,
  ...employeesRoutes,
  ...usersRoutes,
  ...documentsRoutes,
  ...receivablesRoutes,
  ...warehousesRoutes,
  ...inventoryRoutes,
  ...cashRoutes,
  ...cashDeskRoutes,
  ...controlRoutes,
  ...checklistsRoutes,
  ...trainingRoutes,
  ...settingsRoutes,
];

export const router = createBrowserRouter([
  {
    path: '/login',
    element: <RedirectIfAuthed>{lazyRoute(<LoginPage />)}</RedirectIfAuthed>,
  },
  {
    // Публичный сброс пароля по hash из письма (без RedirectIfAuthed).
    path: '/reset-password',
    element: lazyRoute(<ResetPasswordPage />),
  },
  {
    path: '/',
    element: (
      <RequireAuth>
        <AppShell />
      </RequireAuth>
    ),
    children: [
      { index: true, element: <Navigate to="/dashboard" replace /> },
      ...featureRoutes,
      // Внутренний 404 в рамках оболочки (неизвестный путь под '/').
      { path: '*', element: <NotFound /> },
    ],
  },
  { path: '*', element: <NotFound /> },
]);
