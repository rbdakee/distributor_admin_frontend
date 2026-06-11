import { lazy, Suspense, type ReactNode } from 'react';
import { Loader2 } from 'lucide-react';
import type { RouteObject } from 'react-router-dom';

/* Ленивые реальные страницы кластера «Контроль» (A24 монитор sync, A25 аудит). */
const SyncMonitorPage = lazy(() =>
  import('./SyncMonitorPage').then((m) => ({ default: m.SyncMonitorPage })),
);
const AuditPage = lazy(() => import('./AuditPage').then((m) => ({ default: m.AuditPage })));

/** Локальный фолбэк ленивой загрузки страницы раздела. */
function Fallback() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center" role="status" aria-live="polite">
      <Loader2 className="size-6 animate-spin text-muted-foreground" />
      <span className="sr-only">Загрузка…</span>
    </div>
  );
}

function lazyEl(node: ReactNode): ReactNode {
  return <Suspense fallback={<Fallback />}>{node}</Suspense>;
}

/** Роуты раздела «Контроль: синхронизация и аудит» (A24 монитор, A25 аудит). */
export const controlRoutes: RouteObject[] = [
  { path: 'sync', element: lazyEl(<SyncMonitorPage />) },
  { path: 'audit', element: lazyEl(<AuditPage />) },
];
