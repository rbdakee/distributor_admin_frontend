import type { RouteObject } from 'react-router-dom';
import { ComingSoon } from '@/components/feedback/ComingSoon';

/** Роуты раздела «Точки и маршруты». Заглушки до подключения фич-сессией. */
export const pointsRoutes: RouteObject[] = [
  { path: 'points', element: <ComingSoon title="A7 · Список точек" /> },
  { path: 'points/new', element: <ComingSoon title="A9 · Создание точки" /> },
  { path: 'points/:id', element: <ComingSoon title="A8 · Карточка точки" /> },
  { path: 'points/:id/edit', element: <ComingSoon title="A9 · Редактирование точки" /> },
  { path: 'routes', element: <ComingSoon title="A10 · Маршруты" /> },
];
