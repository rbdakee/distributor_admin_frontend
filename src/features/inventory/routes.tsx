import type { RouteObject } from 'react-router-dom';
import { ComingSoon } from '@/components/feedback/ComingSoon';

/** Роуты раздела «Товар у ТП». Заглушки до подключения фич-сессией. */
export const inventoryRoutes: RouteObject[] = [
  { path: 'van-inventory', element: <ComingSoon title="A22 · Товар у ТП" /> },
  { path: 'van-inventory/:repId', element: <ComingSoon title="A22 · Товар у ТП — сверка" /> },
];
