import type { RouteObject } from 'react-router-dom';
import { ComingSoon } from '@/components/feedback/ComingSoon';

/** Роуты раздела «Документы и заказы». Заглушки до подключения фич-сессией. */
export const documentsRoutes: RouteObject[] = [
  { path: 'documents', element: <ComingSoon title="A13 · Документы" /> },
  { path: 'documents/:id', element: <ComingSoon title="A14 · Карточка документа" /> },
  { path: 'cash-refund-requests', element: <ComingSoon title="A16 · Денежные возвраты" /> },
];
