import type { RouteObject } from 'react-router-dom';
import { ComingSoon } from '@/components/feedback/ComingSoon';

/** Роуты раздела «Визиты, фото, карта». Заглушки до подключения фич-сессией. */
export const visitsRoutes: RouteObject[] = [
  { path: 'visits', element: <ComingSoon title="A3 · Лента визитов" /> },
  { path: 'visits/:id', element: <ComingSoon title="A4 · Карточка визита" /> },
  { path: 'photos', element: <ComingSoon title="A5 · Фото-лента" /> },
  { path: 'map', element: <ComingSoon title="A6 · Карта точек" /> },
];
