import { lazy, Suspense, type ReactNode } from 'react';
import { Loader2 } from 'lucide-react';
import type { RouteObject } from 'react-router-dom';

/* Ленивые реальные страницы раздела. A17 сводка / A18 должники / A19 сверка — живые
 * (бэкенд :3100 Wave 7). A20 «Лимиты» — живой GET /admin/limits (Wave 9, ADR D44). */
const ReceivablesSummaryPage = lazy(() =>
  import('./ReceivablesSummaryPage').then((m) => ({ default: m.ReceivablesSummaryPage })),
);
const DebtorsPage = lazy(() => import('./DebtorsPage').then((m) => ({ default: m.DebtorsPage })));
const PointReceivablesPage = lazy(() =>
  import('./PointReceivablesPage').then((m) => ({ default: m.PointReceivablesPage })),
);
const LimitsPage = lazy(() => import('./LimitsPage').then((m) => ({ default: m.LimitsPage })));

/** Локальный фолбэк ленивой загрузки страницы раздела. */
function RouteFallback() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center" role="status" aria-live="polite">
      <Loader2 className="size-6 animate-spin text-muted-foreground" />
      <span className="sr-only">Загрузка…</span>
    </div>
  );
}

function lazyEl(node: ReactNode): ReactNode {
  return <Suspense fallback={<RouteFallback />}>{node}</Suspense>;
}

/** Роуты раздела «Дебиторка и лимиты» (A17/A18/A19/A20) — все реальные страницы. */
export const receivablesRoutes: RouteObject[] = [
  { path: 'receivables', element: lazyEl(<ReceivablesSummaryPage />) },
  { path: 'receivables/debtors', element: lazyEl(<DebtorsPage />) },
  { path: 'receivables/points/:id', element: lazyEl(<PointReceivablesPage />) },
  { path: 'limits', element: lazyEl(<LimitsPage />) },
];
