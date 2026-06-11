import type { RouteObject } from 'react-router-dom';
import { ComingSoon } from '@/components/feedback/ComingSoon';

/** Роуты раздела «Наличные у ТП». Заглушки до подключения фич-сессией. */
export const cashRoutes: RouteObject[] = [
  { path: 'cash', element: <ComingSoon title="A23 · Наличные у ТП" /> },
  { path: 'cash/:repId', element: <ComingSoon title="A23 · Наличные — сверка" /> },
];
