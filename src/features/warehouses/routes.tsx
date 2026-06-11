import type { RouteObject } from 'react-router-dom';
import { ComingSoon } from '@/components/feedback/ComingSoon';

/** Роуты раздела «Склады и остатки». Заглушки до подключения фич-сессией. */
export const warehousesRoutes: RouteObject[] = [
  { path: 'warehouses', element: <ComingSoon title="A21 · Склады и остатки" /> },
  { path: 'warehouses/:id', element: <ComingSoon title="A21 · Карточка склада" /> },
];
