import { lazy, Suspense, type ReactNode } from 'react';
import { Loader2 } from 'lucide-react';
import type { RouteObject } from 'react-router-dom';

/* Ленивые реальные страницы раздела «Документы и заказы»
 * (A13 лента, A14 карточка, A16 денежные возвраты; A15 — диалог внутри A14). */
const DocumentsPage = lazy(() =>
  import('./DocumentsPage').then((m) => ({ default: m.DocumentsPage })),
);
const DocumentDetailPage = lazy(() =>
  import('./DocumentDetailPage').then((m) => ({ default: m.DocumentDetailPage })),
);
const CashRefundsPage = lazy(() =>
  import('./CashRefundsPage').then((m) => ({ default: m.CashRefundsPage })),
);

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

/** Роуты раздела «Документы и заказы» (A13 лента, A14 карточка, A16 денежные возвраты). */
export const documentsRoutes: RouteObject[] = [
  { path: 'documents', element: lazyEl(<DocumentsPage />) },
  { path: 'documents/:id', element: lazyEl(<DocumentDetailPage />) },
  { path: 'cash-refund-requests', element: lazyEl(<CashRefundsPage />) },
];
